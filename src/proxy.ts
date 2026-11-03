import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie, getCurrentUser, sessionCookieName } from "@/lib/server/auth";
import { hasAnyUsers } from "@/lib/server/repository";

const authPages = new Set(["/login", "/register", "/setup", "/forgot-password", "/reset-password", "/welcome"]);
const pageCacheControl = "no-store, max-age=0, must-revalidate";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || "";

function pathnameWithoutBasePath(pathname: string) {
  if (!basePath) return pathname;
  if (pathname === basePath) return "/";
  if (pathname.startsWith(`${basePath}/`)) return pathname.slice(basePath.length);
  return pathname;
}

function urlWithBasePath(path: string, requestUrl: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const targetPath = basePath && !normalizedPath.startsWith(`${basePath}/`)
    ? `${basePath}${normalizedPath === "/" ? "" : normalizedPath}`
    : normalizedPath;
  return new URL(targetPath || "/", requestUrl);
}

function withPageCacheControl(response: NextResponse) {
  response.headers.set("Cache-Control", pageCacheControl);
  return response;
}

function finishPageResponse(response: NextResponse, clearStaleSession: boolean) {
  if (clearStaleSession) {
    clearSessionCookie(response);
  }

  return withPageCacheControl(response);
}

export function proxy(request: NextRequest) {
  const pathname = pathnameWithoutBasePath(request.nextUrl.pathname);

  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  const hasUsers = hasAnyUsers();
  const sessionToken = request.cookies.get(sessionCookieName())?.value;
  const currentUser = hasUsers && sessionToken ? getCurrentUser(request) : null;
  const hasSession = Boolean(currentUser);
  const hasStaleSession = Boolean(sessionToken && !currentUser);

  if (!hasUsers) {
    if (pathname === "/setup") {
      return finishPageResponse(NextResponse.next(), hasStaleSession);
    }
    return finishPageResponse(NextResponse.redirect(urlWithBasePath("/setup", request.url)), hasStaleSession);
  }

  if (pathname === "/setup") {
    return finishPageResponse(
      NextResponse.redirect(urlWithBasePath(hasSession ? "/" : "/login", request.url)),
      hasStaleSession
    );
  }

  if (!hasSession && pathname === "/") {
    return finishPageResponse(NextResponse.redirect(urlWithBasePath("/welcome", request.url)), hasStaleSession);
  }

  if (!hasSession && !authPages.has(pathname)) {
    const loginUrl = urlWithBasePath("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return finishPageResponse(NextResponse.redirect(loginUrl), hasStaleSession);
  }

  if (hasSession && (pathname === "/login" || pathname === "/register" || pathname === "/welcome")) {
    return finishPageResponse(NextResponse.redirect(urlWithBasePath("/", request.url)), false);
  }

  // QA #25: the admin UI is only for admins (its APIs already return 403).
  if (hasSession && (pathname === "/admin" || pathname.startsWith("/admin/")) && currentUser?.role !== "admin") {
    // Redirect (not rewrite): behind nginx request.url is https://localhost:3001, and an internal https rewrite fails (EPROTO → 500).
    return finishPageResponse(NextResponse.redirect(urlWithBasePath("/forbidden", request.url)), false);
  }

  return finishPageResponse(NextResponse.next(), hasStaleSession);
}

export const config = {
  // QA2 #20: with basePath the catch-all pattern does not match the bare /fitlog root, so list "/" explicitly
  // (otherwise anonymous visitors got the home page, a 401 from /api/dashboard, then a client redirect).
  matcher: ["/", "/((?!_next/static|_next/image|favicon.ico|exercise-demos|exercise-media|food-media|gym-assets|brand|icon|apple-icon|manifest.webmanifest|sw.js|offline.html).*)"]
};
