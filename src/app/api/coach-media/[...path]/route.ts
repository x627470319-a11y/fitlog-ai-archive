import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { canViewCoachRealVideo } from "@/lib/server/programRepository";
import {
  coachMediaFilePath, contentTypeForCoachMedia, parseByteRange, safeCoachMediaFile
} from "@/lib/server/coachMedia";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ path?: string[] }> };

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "Vary": "Cookie",
  "X-Content-Type-Options": "nosniff"
};

function deny(status: number) {
  return new NextResponse(null, { status, headers: PRIVATE_HEADERS });
}

async function serve(request: NextRequest, context: RouteContext, headOnly: boolean) {
  const user = getCurrentUser(request);
  if (!user) return deny(403);
  if (!canViewCoachRealVideo(user)) return deny(403);

  const name = safeCoachMediaFile((await context.params).path);
  if (!name) return deny(404);
  const filePath = coachMediaFilePath(name);
  if (!filePath) return deny(404);
  let size: number;
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile()) return deny(404);
    size = st.size;
  } catch {
    return deny(404);
  }

  const base = {
    ...PRIVATE_HEADERS,
    "Content-Type": contentTypeForCoachMedia(name),
    "Accept-Ranges": "bytes"
  };
  const range = parseByteRange(request.headers.get("range"), size);
  if (range === "unsatisfiable") {
    return new NextResponse(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${size}` } });
  }
  const start = range ? range.start : 0;
  const end = range ? range.end : size - 1;
  const headers: Record<string, string> = { ...base, "Content-Length": String(Math.max(0, end - start + 1)) };
  if (range) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  const status = range ? 206 : 200;
  if (headOnly || size === 0) return new NextResponse(null, { status, headers });
  const stream = Readable.toWeb(fs.createReadStream(filePath, { start, end })) as ReadableStream;
  return new NextResponse(stream, { status, headers });
}

export function GET(request: NextRequest, context: RouteContext) {
  return serve(request, context, false);
}

export function HEAD(request: NextRequest, context: RouteContext) {
  return serve(request, context, true);
}
