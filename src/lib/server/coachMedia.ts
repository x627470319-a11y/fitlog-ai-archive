import fs from "node:fs";
import path from "node:path";

/** Coach real-person clips live outside public/ and are only served by /api/coach-media/<file>. */
export const COACH_MEDIA_URL_PREFIX = "/api/coach-media/";
export const LEGACY_COACH_MEDIA_URL_PREFIX = "/exercise-media/coach-a/";

export function coachMediaDir() {
  return process.env.FITLOG_COACH_MEDIA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "private-media", "coach-a");
}

const FILE_RE = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9-]+)*\.(mp4|gif|webp)$/;

/** Only a bare file name (no directories, no "..", no encoded separators) is accepted. */
export function safeCoachMediaFile(parts: readonly string[] | undefined): string | null {
  if (!parts || parts.length !== 1) return null;
  const name = parts[0];
  if (!name || name.includes("..") || name.includes("/") || name.includes("\\") || name.includes("\0") || name.includes("%")) return null;
  return FILE_RE.test(name) ? name : null;
}

export function coachMediaFilePath(name: string): string | null {
  const dir = path.resolve(/*turbopackIgnore: true*/ coachMediaDir());
  const full = path.resolve(dir, name);
  if (path.dirname(full) !== dir) return null;
  return full;
}

export function coachMediaFileExists(name: string): boolean {
  const full = coachMediaFilePath(name);
  try { return Boolean(full && fs.statSync(full).isFile()); } catch { return false; }
}

export function isCoachRealMediaUrl(url?: string | null): boolean {
  return Boolean(url && (url.includes(LEGACY_COACH_MEDIA_URL_PREFIX) || url.includes(COACH_MEDIA_URL_PREFIX)));
}

/** File name of a coach clip URL (legacy static or gated route), or null. */
export function coachMediaFileFromUrl(url?: string | null): string | null {
  if (!url) return null;
  for (const prefix of [LEGACY_COACH_MEDIA_URL_PREFIX, COACH_MEDIA_URL_PREFIX]) {
    const i = url.indexOf(prefix);
    if (i >= 0) return url.slice(i + prefix.length).split(/[?#]/)[0] || null;
  }
  return null;
}

/** Legacy "/exercise-media/coach-a/x.gif" → gated "/api/coach-media/x.gif". Other URLs unchanged. */
export function toGatedCoachMediaUrl(url: string): string {
  return url.includes(LEGACY_COACH_MEDIA_URL_PREFIX) ? url.replace(LEGACY_COACH_MEDIA_URL_PREFIX, COACH_MEDIA_URL_PREFIX) : url;
}

export type ByteRange = { start: number; end: number } | "unsatisfiable" | null;

/** Single-range "bytes=" parser. Multi-range requests are served as the full file (allowed by RFC 9110). */
export function parseByteRange(header: string | null, size: number): ByteRange {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  if (m[1] === "") {
    const suffix = Number(m[2]);
    if (!Number.isFinite(suffix) || suffix <= 0 || size === 0) return "unsatisfiable";
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(m[1]);
  const end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (!Number.isFinite(start) || start >= size || start > end) return "unsatisfiable";
  return { start, end };
}

export function contentTypeForCoachMedia(name: string): string {
  if (name.endsWith(".mp4")) return "video/mp4";
  if (name.endsWith(".gif")) return "image/gif";
  return "image/webp";
}
