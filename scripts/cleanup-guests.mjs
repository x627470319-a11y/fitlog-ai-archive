#!/usr/bin/env node
// QA2 #25: find (and optionally delete) stale guest accounts.
// Dry run by default — prints what would be removed. Deleting requires --apply and always writes a
// consistent SQLite backup first. Do NOT run with --apply on production without the owner's OK.
//
//   node scripts/cleanup-guests.mjs [--days=30] [--apply] [--backup-dir=/opt/fitlog-backups]
//
// A guest is stale when it is still role='guest', has NO training records at all, and its newest
// activity (session seen, any food / weight log, account update) is older than --days.
// Child rows go via ON DELETE CASCADE. Safe to schedule (cron/systemd timer) with --apply once approved;
// --json prints the candidate list machine-readably. Without --apply the DB is opened read-only.
import path from "node:path";
import fs from "node:fs";
import process from "node:process";
import Database from "better-sqlite3";

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, "").split("=");
  return [k, v ?? true];
}));
if (args.h || args.help) {
  console.log("用法：node scripts/cleanup-guests.mjs [--days=30] [--apply] [--backup-dir=DIR]");
  process.exit(0);
}
const days = Number(args.days ?? 30);
if (!Number.isFinite(days) || days < 7) {
  console.error("--days 至少 7 天。");
  process.exit(1);
}
const dataDir = process.env.FITLOG_DATA_DIR || path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "fitlog.sqlite");
const db = new Database(dbPath, args.apply ? {} : { readonly: true, fileMustExist: true });
if (args.apply) db.pragma("foreign_keys = ON");

const cutoff = new Date(Date.now() - days * 86400000).toISOString();
const stale = db.prepare(`
  SELECT u.id, u.name, u.email, u.created_at,
    MAX(
      u.updated_at,
      COALESCE((SELECT MAX(last_seen_at) FROM user_sessions WHERE user_id = u.id), ''),
      COALESCE((SELECT MAX(created_at) FROM food_logs WHERE user_id = u.id), ''),
      COALESCE((SELECT MAX(created_at) FROM training_logs WHERE user_id = u.id), ''),
      COALESCE((SELECT MAX(created_at) FROM weight_logs WHERE user_id = u.id), '')
    ) AS last_active,
    (SELECT COUNT(*) FROM food_logs WHERE user_id = u.id) AS food_logs,
    (SELECT COUNT(*) FROM training_logs WHERE user_id = u.id) AS training_logs
  FROM users u
  WHERE u.role = 'guest'
  GROUP BY u.id
  HAVING last_active < ? AND training_logs = 0
  ORDER BY last_active
`).all(cutoff);

const guests = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'guest'").get().n;
const qa = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role != 'guest' AND (email LIKE 'qa%' OR email LIKE '%+qa%' OR email LIKE '%test%' OR name LIKE 'QA%')").get().n;
if (args.json) { console.log(JSON.stringify({ dbPath, days, cutoff, guests, qa, stale }, null, 1)); if (!args.apply) process.exit(0); }
console.log(`疑似 QA/测试正式账号：${qa} 个（脚本从不删除正式账号）`);
console.log(`数据库：${dbPath}`);
console.log(`游客共 ${guests} 个；超过 ${days} 天未活动：${stale.length} 个（截止 ${cutoff}）`);
for (const g of stale) console.log(`  #${g.id}  最近活动 ${g.last_active}  饮食 ${g.food_logs} 条  训练 ${g.training_logs} 条`);

if (!args.apply) {
  console.log("\n这是预览，没有删除任何数据。确认后加 --apply 执行（会先自动备份数据库）。");
  process.exit(0);
}
if (!stale.length) process.exit(0);

const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const backupDir = path.join(String(args["backup-dir"] || path.join(dataDir, "backups")), `pre-guest-cleanup-${stamp}`);
fs.mkdirSync(backupDir, { recursive: true });
await db.backup(path.join(backupDir, "fitlog.sqlite"));
console.log(`已备份：${backupDir}/fitlog.sqlite`);

const remove = db.prepare("DELETE FROM users WHERE id = ? AND role = 'guest'");
const removed = db.transaction((ids) => ids.reduce((n, id) => n + remove.run(id).changes, 0))(stale.map((g) => g.id));
console.log(`已删除 ${removed} 个过期游客。`);
