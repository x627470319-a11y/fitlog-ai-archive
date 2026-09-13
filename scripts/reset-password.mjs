#!/usr/bin/env node
import { createHash, randomBytes, scryptSync } from "node:crypto";
import path from "node:path";
import process from "node:process";
import Database from "better-sqlite3";

const [, , emailArg, passwordArg] = process.argv;

if (!emailArg || ["-h", "--help"].includes(emailArg)) {
  printUsage();
  process.exit(emailArg ? 0 : 1);
}

const email = emailArg.trim().toLowerCase();
const password = passwordArg || generatePassword();

if (!email.includes("@")) {
  fail("邮箱格式不正确。");
}

if (password.length < 8) {
  fail("新密码至少需要 8 位。");
}

const dataDir = process.env.FITLOG_DATA_DIR || path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "fitlog.sqlite");
const db = new Database(dbPath);
db.pragma("foreign_keys = ON");

const user = db.prepare("SELECT id, email, role, status FROM users WHERE email = ?").get(email);
if (!user) {
  fail(`没有找到用户：${email}`);
}

const now = new Date().toISOString();
const passwordHash = hashPassword(password);
const tokenHashes = db.prepare("SELECT token_hash FROM user_sessions WHERE user_id = ?").all(user.id);

const transaction = db.transaction(() => {
  db.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").run(passwordHash, now, user.id);
  db.prepare("DELETE FROM user_sessions WHERE user_id = ?").run(user.id);
});

transaction();

console.log("密码已重置。");
console.log(`账号：${user.email}`);
console.log(`角色：${user.role}`);
console.log(`状态：${user.status}`);
console.log(`已清理登录会话：${tokenHashes.length}`);
if (!passwordArg) {
  console.log(`新密码：${password}`);
  console.log("请立即登录后保存到密码管理器。");
}

function hashPassword(nextPassword) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(nextPassword, salt, 64);
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

function generatePassword() {
  return `FitLog-${randomBytes(9).toString("base64url")}`;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function printUsage() {
  console.log(`
用法：
  npm run reset-password -- <邮箱> [新密码]

示例：
  npm run reset-password -- admin@fitlog.local
  npm run reset-password -- admin@fitlog.local FitLog2026Admin

不传新密码时会自动生成一个随机密码。脚本会清理该用户的现有登录会话。
`);
}
