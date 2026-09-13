import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { countFoodLibraryItems, getFoodLibraryItems } from "@/lib/server/repository";
import { toNumber } from "@/lib/shared/number";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireCurrentUser(request);
    const params = request.nextUrl.searchParams;
    const filters = {
      q: params.get("q") ?? "",
      category: params.get("category") ?? "全部",
      calibration: params.get("calibration") ?? "all",
      quality: params.get("quality") ?? "all",
      limit: toNumber(params.get("limit"), 120)
    };
    const foods = getFoodLibraryItems(filters);
    const total = countFoodLibraryItems(filters);

    return NextResponse.json({ foods, total });
  } catch (error) {
    return jsonFromError(error, "食物库加载失败");
  }
}
