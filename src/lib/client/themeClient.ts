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

let choiceRevision = 0;
let unsavedChoice: ThemePreference | null = null;
let saveQueue: Promise<void> = Promise.resolve();

export function applyTheme(theme: ThemePreference, syncToAccount = true) {
  choiceRevision++;
  unsavedChoice = syncToAccount ? theme : null;
  applyLocally(theme);
}

function applyLocally(theme: ThemePreference) {
  applyThemeToDocument(theme);
  storeThemeLocally(theme);
  window.dispatchEvent(new CustomEvent("fitlog:theme", { detail: theme }));
}

export function saveThemeToServer(theme: ThemePreference) {
  // Keep fast successive selections in order even when the first request is slow.
  const saved = saveQueue.then(() => putTheme(theme));
  saveQueue = saved.then(() => undefined, () => undefined);
  return saved;
}

async function putTheme(theme: ThemePreference) {
  const response = await fetch(apiPath("/settings/theme"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(theme)
  });
  if (!response.ok) {
    if (response.status === 401 && unsavedChoice === theme) unsavedChoice = null;
    throw new Error("主题保存失败");
  }
  const data = await response.json();
  if (unsavedChoice === theme) unsavedChoice = null;
  return normalizeTheme(data.theme);
}

/** 登录后与服务器同步：服务器有记录用服务器；没有则把本机选择上传 */
export async function syncThemeWithServer() {
  const revision = choiceRevision;
  const response = await fetch(apiPath("/settings/theme"));
  if (!response.ok) return null;
  const data = await response.json();
  if (revision !== choiceRevision || unsavedChoice) return readLocalTheme();
  if (data.theme?.saved) {
    const theme = normalizeTheme(data.theme);
    applyLocally(theme);
    return theme;
  }
  const local = readLocalTheme();
  if (local) await saveThemeToServer(local).catch(() => null);
  return local;
}
