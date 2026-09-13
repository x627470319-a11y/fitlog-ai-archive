import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { analyzeMealImage } from "@/lib/server/foodAiService";
import { ensureStorageDirs, UPLOADS_DIR } from "@/lib/server/paths";
import { getQuotaSummary, recordAiUsage } from "@/lib/server/repository";
import { todayLocalDate } from "@/lib/shared/date";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"]);

export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const quota = getQuotaSummary(user.id);

    if (quota.remaining_today <= 0) {
      const message = quota.plan === "guest" ? "游客今日 AI 试用次数已用完。注册账号后可继续使用。" : "今日 AI 饮食识别额度已用完。";
      recordAiUsage({
        user_id: user.id,
        image_path: null,
        mode: "mock",
        model: "",
        status: "quota_denied",
        quota_charged: false,
        error_message: message
      });
      return NextResponse.json({ error: message, quota }, { status: 429 });
    }

    const formData = await request.formData();
    const file = formData.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "请上传一张饮食照片。" }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: "图片为空，请重新选择。" }, { status: 400 });
    }

    if (file.type && !allowedTypes.has(file.type)) {
      return NextResponse.json({ error: "仅支持 JPG、PNG、WEBP、HEIC 图片。" }, { status: 400 });
    }

    ensureStorageDirs();
    const dateDir = todayLocalDate();
    const uploadDir = path.join(UPLOADS_DIR, "users", String(user.id), dateDir);
    await fs.mkdir(uploadDir, { recursive: true });

    const extension = extensionFromFile(file);
    const filename = `${randomUUID()}${extension}`;
    const filePath = path.join(uploadDir, filename);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(filePath, buffer);

    const result = await analyzeMealImage({
      filePath,
      mimeType: file.type || mimeFromExtension(extension)
    });
    const imagePath = `/api/uploads/users/${user.id}/${dateDir}/${filename}`;
    const quotaCharged = !result.usedFallback;

    recordAiUsage({
      user_id: user.id,
      image_path: imagePath,
      mode: result.mode,
      model: result.model,
      status: result.usedFallback ? "fallback" : "success",
      quota_charged: quotaCharged,
      error_message: result.errorMessage
    });

    return NextResponse.json({
      imagePath,
      analysis: result.analysis,
      quota: getQuotaSummary(user.id),
      ai_status: result.usedFallback ? "fallback" : "success",
      ai: {
        status: result.usedFallback ? "fallback" : "success",
        mode: result.mode,
        model: result.model,
        used_fallback: result.usedFallback,
        error_message: result.errorMessage ?? ""
      }
    });
  } catch (error) {
    return jsonFromError(error, "图片分析失败");
  }
}

function extensionFromFile(file: File) {
  const fromName = path.extname(file.name || "").toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"].includes(fromName)) {
    return fromName === ".jpeg" ? ".jpg" : fromName;
  }

  if (file.type === "image/png") return ".png";
  if (file.type === "image/webp") return ".webp";
  if (file.type === "image/heic") return ".heic";
  if (file.type === "image/heif") return ".heif";
  return ".jpg";
}

function mimeFromExtension(extension: string) {
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  if (extension === ".heic") return "image/heic";
  if (extension === ".heif") return "image/heif";
  return "image/jpeg";
}
