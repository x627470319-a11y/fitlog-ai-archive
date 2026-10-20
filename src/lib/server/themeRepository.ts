import { getDb } from "@/lib/server/db";
import { DEFAULT_THEME, normalizeTheme, type ThemePreference } from "@/lib/shared/theme";

type ThemeRow = { palette: string; skin: string; custom_color: string; updated_at: string };

export function getThemePreference(userId: number): ThemePreference & { saved: boolean } {
  const row = getDb()
    .prepare("SELECT palette, skin, custom_color, updated_at FROM user_theme_preferences WHERE user_id = ?")
    .get(userId) as ThemeRow | undefined;
  if (!row) return { ...DEFAULT_THEME, saved: false };
  return { ...normalizeTheme({ palette: row.palette, skin: row.skin, customColor: row.custom_color }), saved: true };
}

export function saveThemePreference(userId: number, input: unknown): ThemePreference {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const theme = normalizeTheme({ palette: raw.palette, skin: raw.skin, customColor: raw.customColor });
  getDb()
    .prepare(
      `INSERT INTO user_theme_preferences (user_id, palette, skin, custom_color, updated_at)
       VALUES (@user_id, @palette, @skin, @custom_color, @updated_at)
       ON CONFLICT(user_id) DO UPDATE SET palette = excluded.palette, skin = excluded.skin,
         custom_color = excluded.custom_color, updated_at = excluded.updated_at`
    )
    .run({ user_id: userId, palette: theme.palette, skin: theme.skin, custom_color: theme.customColor, updated_at: new Date().toISOString() });
  return theme;
}
