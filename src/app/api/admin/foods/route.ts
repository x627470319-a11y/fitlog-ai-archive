import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { normalizeFoodLibraryPayload } from "@/lib/server/foodLibraryAdmin";
import { createFoodLibraryItem, getFoodLibraryItems } from "@/lib/server/repository";
import { toNumber } from "@/lib/shared/number";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireAdminUser(request);
    const params = request.nextUrl.searchParams;
    const foods = getFoodLibraryItems({
      q: params.get("q") ?? "",
      category: params.get("category") ?? "全部",
      calibration: params.get("calibration") ?? "all",
      quality: params.get("quality") ?? "all",
      limit: toNumber(params.get("limit"), 80)
    });

    return NextResponse.json({ foods });
  } catch (error) {
    return jsonFromError(error, "管理员食物库加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    requireAdminUser(request);
    const body = await request.json();
    const food = createFoodLibraryItem(normalizeFoodLibraryPayload(body));

    return NextResponse.json({ food }, { status: 201 });
  } catch (error) {
    return jsonFromError(error, "新增食物失败");
  }
}
