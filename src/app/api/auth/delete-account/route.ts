import { NextResponse, type NextRequest } from "next/server";
import { authErrorResponse, clearSessionCookie, requireCurrentUser, verifyPassword } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONFIRM_PHRASE = "注销账号";

/**
 * Store requirement: users can delete their own account in-app. Two confirmations: the UI asks
 * twice, and the request must carry the typed phrase (plus the password for e-mail accounts).
 * All personal rows go with ON DELETE CASCADE; shared library rows they authored are SET NULL.
 */
export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = (await request.json().catch(() => ({}))) as { confirm?: string; password?: string };
    if ((body.confirm ?? "").trim() !== CONFIRM_PHRASE) {
      return NextResponse.json({ error: `请输入「${CONFIRM_PHRASE}」确认。` }, { status: 400 });
    }
    const db = getDb();
    if (user.role === "admin") {
      const admins = (db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND status = 'active'").get() as { n: number }).n;
      if (admins <= 1) return NextResponse.json({ error: "这是唯一的管理员账号，不能在应用内注销。" }, { status: 400 });
    }
    if (user.role !== "guest") {
      const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(user.id) as { password_hash?: string } | undefined;
      if (row?.password_hash && !(await verifyPassword(String(body.password ?? ""), row.password_hash))) {
        return NextResponse.json({ error: "密码不正确。" }, { status: 403 });
      }
    }
    db.pragma("foreign_keys = ON");
    db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    const r = authErrorResponse(error);
    return NextResponse.json({ error: r.error }, { status: r.status });
  }
}
