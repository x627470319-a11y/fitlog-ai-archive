import { NextResponse, type NextRequest } from "next/server";
import { jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { normalizeFoodLibraryPayload } from "@/lib/server/foodLibraryAdmin";
import { deleteFoodLibraryItem, updateFoodLibraryItem } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    requireAdminUser(request);
    const params = await context.params;
    const id = Number(params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "食物不存在。" }, { status: 400 });
    }

    const body = await request.json();
    const food = normalizeFoodLibraryPayload(body);
    const updated = updateFoodLibraryItem(id, food);
    if (!updated) {
      return NextResponse.json({ error: "食物不存在。" }, { status: 404 });
    }

    return NextResponse.json({ food: updated });
  } catch (error) {
    return jsonFromError(error, "食物数据保存失败");
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    requireAdminUser(request);
    const params = await context.params;
    const id = Number(params.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: "食物不存在。" }, { status: 400 });
    }

    const deleted = deleteFoodLibraryItem(id);
    if (!deleted) {
      return NextResponse.json({ error: "食物不存在。" }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonFromError(error, "删除食物失败");
  }
}
