import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { UPLOADS_DIR } from "@/lib/server/paths";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ path?: string[] }>;
};

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = requireCurrentUser(request);
    const params = await context.params;
    const parts = params.path ?? [];

    if (parts[0] === "users") {
      const ownerId = Number(parts[1]);
      if (!Number.isFinite(ownerId) || (ownerId !== user.id && user.role !== "admin")) {
        return NextResponse.json({ error: "无权访问该图片。" }, { status: 403 });
      }
    }

    const requestedPath = path.normalize(path.join(UPLOADS_DIR, ...parts));

    if (!requestedPath.startsWith(UPLOADS_DIR)) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    const file = await fs.readFile(requestedPath);
    return new NextResponse(file, {
      headers: {
        "Content-Type": contentTypeFor(requestedPath),
        "Cache-Control": "private, max-age=31536000, immutable"
      }
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    return jsonFromError(error, "图片读取失败");
  }
}

function contentTypeFor(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  if (extension === ".heic") return "image/heic";
  if (extension === ".heif") return "image/heif";
  return "image/jpeg";
}
