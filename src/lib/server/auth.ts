import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/server/db";
import type { PublicUser, UserRole } from "@/lib/shared/types";

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = "fitlog_session";
const GUEST_DEVICE_COOKIE = "fitlog_guest_device";
const SESSION_DAYS = 30;
const PASSWORD_KEYLEN = 64;

type UserRow = PublicUser & {
  password_hash: string;
  updated_at: string;
};

export class AuthError extends Error {
  status: number;

  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function validatePassword(password: string) {
  if (password.length < 8) {
    throw new AuthError("密码至少需要 8 位。", 400);
  }
}

export async function hashPassword(password: string) {
  validatePassword(password);
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(password, salt, PASSWORD_KEYLEN)) as Buffer;
  return `scrypt:${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [scheme, salt, hash] = storedHash.split(":");
  if (scheme !== "scrypt" || !salt || !hash) {
    return false;
  }

  const expected = Buffer.from(hash, "hex");
  const actual = (await scrypt(password, salt, expected.length)) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function sessionCookieName() {
  return SESSION_COOKIE;
}

export function guestDeviceCookieName() {
  return GUEST_DEVICE_COOKIE;
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function createSession(userId: number, userAgent = "") {
  const db = getDb();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO user_sessions (user_id, token_hash, expires_at, created_at, last_seen_at, user_agent)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, tokenHash, expiresAt, now.toISOString(), now.toISOString(), userAgent.slice(0, 300));

  return { token, expiresAt };
}

export function setSessionCookie(response: NextResponse, token: string, expiresAt: string) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.FITLOG_COOKIE_SECURE === "true",
    path: "/",
    expires: new Date(expiresAt)
  });
}

export function setGuestDeviceCookie(response: NextResponse, token: string) {
  response.cookies.set(GUEST_DEVICE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.FITLOG_COOKIE_SECURE === "true",
    path: "/",
    maxAge: 365 * 24 * 60 * 60
  });
}

export function clearGuestDeviceCookie(response: NextResponse) {
  response.cookies.set(GUEST_DEVICE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.FITLOG_COOKIE_SECURE === "true",
    path: "/",
    maxAge: 0
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.FITLOG_COOKIE_SECURE === "true",
    path: "/",
    maxAge: 0
  });
}

export function destroySession(token: string | undefined) {
  if (!token) return;
  const db = getDb();
  db.prepare("DELETE FROM user_sessions WHERE token_hash = ?").run(hashSessionToken(token));
}

export function getCurrentUser(request: NextRequest): PublicUser | null {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  const db = getDb();
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  const tokenHash = hashSessionToken(token);
  const row = db.prepare(`
    SELECT users.id, users.email, users.name, users.role, users.status, users.created_at,
           user_sessions.last_seen_at as session_last_seen_at
    FROM user_sessions
    JOIN users ON users.id = user_sessions.user_id
    WHERE user_sessions.token_hash = ?
      AND user_sessions.expires_at > ?
      AND users.status = 'active'
  `).get(tokenHash, now) as (PublicUser & { session_last_seen_at?: string }) | undefined;

  if (!row) {
    return null;
  }

  const lastSeenMs = row.session_last_seen_at ? Date.parse(row.session_last_seen_at) : 0;
  if (!Number.isFinite(lastSeenMs) || nowMs - lastSeenMs > 5 * 60 * 1000) {
    db.prepare("UPDATE user_sessions SET last_seen_at = ? WHERE token_hash = ?").run(now, tokenHash);
  }

  const { session_last_seen_at: _unused, ...user } = row;
  return user;
}

export function requireCurrentUser(request: NextRequest) {
  const user = getCurrentUser(request);
  if (!user) {
    throw new AuthError("请先登录。", 401);
  }
  return user;
}

export function requireAdminUser(request: NextRequest) {
  const user = requireCurrentUser(request);
  if (user.role !== "admin") {
    throw new AuthError("需要管理员权限。", 403);
  }
  return user;
}

export function getUserByEmail(email: string) {
  const db = getDb();
  return db.prepare("SELECT * FROM users WHERE email = ?").get(normalizeEmail(email)) as UserRow | undefined;
}

export function userExists() {
  const db = getDb();
  const row = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number };
  return row.count > 0;
}

export function publicUserFromRow(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role as UserRole,
    status: row.status,
    created_at: row.created_at
  };
}

export function authErrorResponse(error: unknown) {
  if (error instanceof AuthError) {
    return { error: error.message, status: error.status };
  }

  throw error;
}
