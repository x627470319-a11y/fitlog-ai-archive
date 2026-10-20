"use client";

import { apiPath } from "@/lib/shared/basePath";
import {
  applyThemeToDocument,
  normalizeTheme,
  storeThemeLocally,
  THEME_STORAGE_KEY,
  type ThemePreference
} from "@/lib/shared/theme";

export function readLocalTheme(): ThemePreference | null {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw ? normalizeTheme(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function readActiveTheme(): ThemePreference {
  return readLocalTheme() ?? normalizeTheme(null);
}

export function applyTheme(theme: ThemePreference) {
  applyThemeToDocument(theme);
  storeThemeLocally(theme);
  window.dispatchEvent(new CustomEvent("fitlog:theme", { detail: theme }));
}

export async function saveThemeToServer(theme: ThemePreference) {
  const response = await fetch(apiPath("/settings/theme"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(theme)
  });
  if (!response.ok) throw new Error("主题保存失败");
  const data = await response.json();
  return normalizeTheme(data.theme);
}

/** 登录后与服务器同步：服务器有记录用服务器；没有则把本机选择上传 */
export async function syncThemeWithServer() {
  const response = await fetch(apiPath("/settings/theme"));
  if (!response.ok) return null;
  const data = await response.json();
  if (data.theme?.saved) {
    const theme = normalizeTheme(data.theme);
    applyTheme(theme);
    return theme;
  }
  const local = readLocalTheme();
  if (local) await saveThemeToServer(local).catch(() => null);
  return local;
}
