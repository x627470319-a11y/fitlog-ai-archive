import fs from "node:fs";
import path from "node:path";

export const DATA_DIR = process.env.FITLOG_DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "data");
export const UPLOADS_DIR = process.env.FITLOG_UPLOADS_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "uploads");
export const DB_PATH = path.join(DATA_DIR, "fitlog.sqlite");

export function ensureStorageDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
