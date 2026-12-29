import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { getWeightLogs, saveWeightLog } from "@/lib/server/repository";
import { formatLocalDate, validatedTimeZone } from "@/lib/shared/date";
import { toNumber } from "@/lib/shared/number";
import { recordDateError } from "@/lib/shared/limits";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const limit = toNumber(request.nextUrl.searchParams.get("limit") ?? 30, 30);
    return NextResponse.json({ logs: getWeightLogs(user.id, limit) });
  } catch (error) {
    return jsonFromError(error, "体重记录加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = requireCurrentUser(request);
    const body = await request.json();
    const timeZone = validatedTimeZone(body.timeZone);
    const date = typeof body.date === "string" ? body.date : formatLocalDate(new Date(), timeZone);
    const invalidDate = recordDateError(date);
    if (invalidDate) return NextResponse.json({ error: invalidDate }, { status: 400 });
    const weight = toNumber(body.weight_kg, 0);

    if (!Number.isFinite(weight) || weight < 30 || weight > 250) {
      return NextResponse.json({ error: "体重需要在 30kg 到 250kg 之间。" }, { status: 400 });
    }

    const log = saveWeightLog(user.id, { date, weight_kg: weight, timeZone });
    return NextResponse.json({ log, logs: getWeightLogs(user.id, 30) });
  } catch (error) {
    return jsonFromError(error, "保存体重记录失败");
  }
}
