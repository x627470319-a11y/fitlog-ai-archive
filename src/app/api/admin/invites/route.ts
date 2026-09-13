import { NextResponse, type NextRequest } from "next/server";
import { buildRegisterUrl, getPublicBaseUrl, isConfiguredPublicBaseUrl, isLocalBaseUrl, jsonFromError } from "@/lib/server/api";
import { requireAdminUser } from "@/lib/server/auth";
import { createInviteCode, listInviteCodes } from "@/lib/server/repository";
import { toNumber } from "@/lib/shared/number";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  try {
    requireAdminUser(request);
    return NextResponse.json({ invites: listInviteCodes() });
  } catch (error) {
    return jsonFromError(error, "邀请码加载失败");
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = requireAdminUser(request);
    const body = await request.json();
    const result = createInviteCode({
      label: typeof body.label === "string" ? body.label : "",
      intended_email: typeof body.intended_email === "string" ? body.intended_email : "",
      max_redemptions: Math.max(1, Math.round(toNumber(body.max_redemptions, 1))),
      pro_days: Math.max(0, Math.round(toNumber(body.pro_days, 365))),
      expires_days: Math.max(1, Math.round(toNumber(body.expires_days, 7))),
      created_by_user_id: admin.id
    });

    const publicBaseUrl = getPublicBaseUrl(request);
    return NextResponse.json(
      {
        ...result,
        register_url: buildRegisterUrl(request, result.code),
        public_base_url: publicBaseUrl,
        public_base_url_configured: isConfiguredPublicBaseUrl(),
        public_base_url_is_local: isLocalBaseUrl(publicBaseUrl)
      },
      { status: 201 }
    );
  } catch (error) {
    return jsonFromError(error, "邀请码生成失败");
  }
}
