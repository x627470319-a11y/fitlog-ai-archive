const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim().replace(/\/$/, "") || "";

export const appBasePath = rawBasePath === "/" ? "" : rawBasePath;

export function appPath(path: string) {
  if (!path) return appBasePath || "/";
  if (/^(https?:|mailto:|tel:|blob:|data:)/i.test(path)) return path;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (!appBasePath) return normalizedPath;
  if (normalizedPath === appBasePath || normalizedPath.startsWith(`${appBasePath}/`)) return normalizedPath;
  if (normalizedPath === "/") return appBasePath;

  return `${appBasePath}${normalizedPath}`;
}

export function apiPath(path: string) {
  const normalizedPath = path.startsWith("/api") ? path : `/api${path.startsWith("/") ? path : `/${path}`}`;
  return appPath(normalizedPath);
}

export function assetPath(path: string | null | undefined) {
  if (!path) return "";
  return appPath(path);
}
