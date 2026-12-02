import { getDb } from "@/lib/server/db";
import { DEFAULT_THEME, normalizeTheme } from "@/lib/shared/theme";

type ThemeRow = { palette: string; skin: string; custom_color: string };

export function getThemePreference(userId: number) {
  const row = getDb()
    .prepare("SELECT palette, skin, custom_color FROM user_theme_preferences WHERE user_id = ?")
    .get(userId) as ThemeRow | undefined;
  const theme = row
    ? normalizeTheme({ palette: row.palette, skin: row.skin, customColor: row.custom_color })
    : DEFAULT_THEME;
  // Cached clients still read this field when applying the account's palette.
  return { ...theme, muscleStyle: "theme", saved: Boolean(row) };
}

export function saveThemePreference(userId: number, input: unknown) {
  const raw = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const theme = normalizeTheme(raw);
  getDb()
    .prepare(
      `INSERT INTO user_theme_preferences (user_id, palette, skin, custom_color, muscle_style, updated_at)
       VALUES (@user_id, @palette, @skin, @custom_color, 'theme', @updated_at)
       ON CONFLICT(user_id) DO UPDATE SET palette = excluded.palette, skin = excluded.skin,
         custom_color = excluded.custom_color, muscle_style = excluded.muscle_style, updated_at = excluded.updated_at`
    )
    .run({ user_id: userId, palette: theme.palette, skin: theme.skin, custom_color: theme.customColor, updated_at: new Date().toISOString() });
  return { ...theme, muscleStyle: "theme" };
}
