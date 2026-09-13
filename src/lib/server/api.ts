import { NextResponse } from "next/server";
import { AuthError } from "@/lib/server/auth";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function jsonFromError(error: unknown, fallback = "请求失败") {
  if (error instanceof AuthError) {
    return jsonError(error.message, error.status);
  }

  if (error instanceof Error) {
    return jsonError(error.message || fallback, 400);
  }

  return jsonError(fallback, 400);
}

export function getClientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() ?? "";
  }

  return request.headers.get("x-real-ip") ?? "";
}

export function getPublicBaseUrl(request: Request) {
  const configured = process.env.FITLOG_PUBLIC_BASE_URL?.trim();
  if (configured) {
    return stripTrailingSlash(configured);
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host") || "";
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const proto = forwardedProto || (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");

  return host ? `${proto}://${host}` : "";
}

export function isConfiguredPublicBaseUrl() {
  return Boolean(process.env.FITLOG_PUBLIC_BASE_URL?.trim());
}

export function isLocalBaseUrl(baseUrl: string) {
  try {
    const url = new URL(baseUrl);
    return url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1";
  } catch {
    return false;
  }
}

export function buildRegisterUrl(request: Request, code: string) {
  const baseUrl = getPublicBaseUrl(request);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || "";
  const path = `/register?invite=${encodeURIComponent(code)}`;
  const baseUrlAlreadyIncludesBasePath = Boolean(basePath && baseUrl.endsWith(basePath));
  const pathPrefix = baseUrlAlreadyIncludesBasePath ? "" : basePath;
  return baseUrl ? `${baseUrl}${pathPrefix}${path}` : `${basePath}${path}`;
}

export function buildPasswordResetUrl(request: Request, token: string) {
  const baseUrl = getPublicBaseUrl(request);
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || "";
  const path = `/reset-password?token=${encodeURIComponent(token)}`;
  const baseUrlAlreadyIncludesBasePath = Boolean(basePath && baseUrl.endsWith(basePath));
  const pathPrefix = baseUrlAlreadyIncludesBasePath ? "" : basePath;
  return baseUrl ? `${baseUrl}${pathPrefix}${path}` : `${basePath}${path}`;
}

function stripTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}
