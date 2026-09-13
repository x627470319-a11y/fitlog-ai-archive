import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { createDatabaseBackup } from "@/lib/server/backup";
import { listSystemBackups } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireAdminUser(request);
    return NextResponse.json({ backups: listSystemBackups(20) });
  } catch (error) {
    return jsonFromError(error, "备份记录加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireAdminUser(request);
    const backup = await createDatabaseBackup(user.id);
    return NextResponse.json({ backup }, { status: backup.status === "success" ? 201 : 500 });
  } catch (error) {
    return jsonFromError(error, "数据库备份失败");
  }
}
