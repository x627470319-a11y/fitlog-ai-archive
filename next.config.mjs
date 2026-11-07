/** @type {import('next').NextConfig} */
const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || "";

const nextConfig = {
  // Offline: the service worker is registered as sw.js?v=<stamp>, so every build installs a fresh worker.
  env: { NEXT_PUBLIC_BUILD_STAMP: process.env.NEXT_PUBLIC_BUILD_STAMP || String(Date.now()) },
  basePath: rawBasePath || undefined,
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  serverExternalPackages: ["better-sqlite3"],
  // QA2 #21: don't advertise the framework.
  poweredByHeader: false,
  // QA2 #22: enables forbidden() → app/forbidden.tsx with HTTP 403.
  experimental: { authInterrupts: true },
  async headers() {
    // QA #3: static gym art is public, versioned via ?v= (see src/features/gym/assets.ts) and
    // safe to cache for a year. Food/exercise media are not versioned, so a shorter window.
    // QA2 #21: baseline security headers. CSP is limited to directives that can't break Next's inline
    // bootstrap scripts / three.js workers (no script-src); the APK WebView loads pages top-level, not framed.
    // HSTS is deliberately left to nginx: the shared host also serves plain HTTP on :3000 for other apps.
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" }
    ];
    return [
      { source: "/:path*", headers: security },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0" }, { key: "Service-Worker-Allowed", value: "/" }] },
      { source: "/offline.html", headers: [{ key: "Cache-Control", value: "no-cache, max-age=0" }] },
      { source: "/gym-assets/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/food-media/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      // QA 1107 #1: every in-app reference carries ?v=EXERCISE_MEDIA_VERSION, so a month is safe; SWR keeps repeat visits instant.
      { source: "/exercise-media/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }] },
      { source: "/exercise-demos/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=604800" }] },
      { source: "/brand/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] }
    ];
  }
};

export default nextConfig;
