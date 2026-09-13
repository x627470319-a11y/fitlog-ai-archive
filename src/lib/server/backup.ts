import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, ensureStorageDirs } from "@/lib/server/paths";
import { getDb } from "@/lib/server/db";
import { recordSystemBackup } from "@/lib/server/repository";

export async function createDatabaseBackup(createdByUserId: number) {
  ensureStorageDirs();
  const backupDir = path.join(DATA_DIR, "backups");
  fs.mkdirSync(backupDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+$/, "").replace("T", "-");
  const fileName = `fitlog-admin-backup-${stamp}.sqlite`;
  const filePath = path.join(backupDir, fileName);

  try {
    await getDb().backup(filePath);
    const stat = fs.statSync(filePath);
    return recordSystemBackup({
      file_name: fileName,
      file_path: filePath,
      file_size: stat.size,
      status: "success",
      created_by_user_id: createdByUserId
    });
  } catch (error) {
    return recordSystemBackup({
      file_name: fileName,
      file_path: filePath,
      file_size: 0,
      status: "failed",
      error_message: error instanceof Error ? error.message : "备份失败",
      created_by_user_id: createdByUserId
    });
  }
}
