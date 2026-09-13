import { NextResponse, type NextRequest } from "next/server";
import { getPublicBaseUrl, isConfiguredPublicBaseUrl, isLocalBaseUrl, jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { getAdminOverview } from "@/lib/server/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireAdminUser(request);
    const publicBaseUrl = getPublicBaseUrl(request);
    return NextResponse.json({
      overview: getAdminOverview(),
      public_base_url: publicBaseUrl,
      public_base_url_configured: isConfiguredPublicBaseUrl(),
      public_base_url_is_local: isLocalBaseUrl(publicBaseUrl)
    });
  } catch (error) {
    return jsonFromError(error, "运营概览加载失败");
  }
}
