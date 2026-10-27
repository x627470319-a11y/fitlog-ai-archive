import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireCurrentUser } from "@/lib/server/auth";
import { FOOD_LIBRARY_MAX_LIMIT, countFoodLibraryItems, getFoodLibraryItems } from "@/lib/server/repository";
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
      limit: toNumber(params.get("limit"), 120),
      offset: toNumber(params.get("offset"), 0)
    };
    const health = params.get("health");
    if (health && health !== "全部" && health !== "all") {
      // health_level is derived per row, so filter in JS and page the result.
      const all = getFoodLibraryItems({ ...filters, limit: FOOD_LIBRARY_MAX_LIMIT, offset: 0 }).filter((food) => food.health_level === health);
      const start = Math.max(0, Math.round(filters.offset));
      const size = Math.max(1, Math.min(500, Math.round(filters.limit)));
      return NextResponse.json(
        { foods: all.slice(start, start + size), total: all.length },
        { headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=300" } }
      );
    }
    const foods = getFoodLibraryItems(filters);
    const total = countFoodLibraryItems(filters);

    return NextResponse.json(
      { foods, total },
      { headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=300" } }
    );
  } catch (error) {
    return jsonFromError(error, "食物库加载失败");
  }
}
