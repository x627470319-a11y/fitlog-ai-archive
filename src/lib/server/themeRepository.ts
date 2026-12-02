import { getDb } from "@/lib/server/db";
import { DEFAULT_THEME, normalizeTheme, type ThemePreference } from "@/lib/shared/theme";

type ThemeRow = { palette: string; skin: string; custom_color: string; muscle_style: string };

function fromRow(row: ThemeRow) {
  return normalizeTheme({ palette: row.palette, skin: row.skin, customColor: row.custom_color, muscleStyle: row.muscle_style });
}

export function getThemePreference(userId: number): ThemePreference & { saved: boolean } {
  const row = getDb()
    .prepare("SELECT palette, skin, custom_color, muscle_style FROM user_theme_preferences WHERE user_id = ?")
    .get(userId) as ThemeRow | undefined;
  if (!row) return { ...DEFAULT_THEME, saved: false };
  return { ...fromRow(row), saved: true };
}

export function saveThemePreference(userId: number, input: unknown): ThemePreference {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const theme = normalizeTheme(raw);
  const row = getDb()
    .prepare(
      `INSERT INTO user_theme_preferences (user_id, palette, skin, custom_color, muscle_style, updated_at)
       VALUES (@user_id, @palette, @skin, @custom_color, COALESCE(@muscle_style, 'group'), @updated_at)
       ON CONFLICT(user_id) DO UPDATE SET palette = excluded.palette, skin = excluded.skin,
         custom_color = excluded.custom_color, muscle_style = COALESCE(@muscle_style, user_theme_preferences.muscle_style),
         updated_at = excluded.updated_at
       RETURNING palette, skin, custom_color, muscle_style`
    )
    .get({
      user_id: userId, palette: theme.palette, skin: theme.skin, custom_color: theme.customColor,
      // Older clients update the palette and skin without sending an icon preference.
      muscle_style: raw.muscleStyle === undefined ? null : theme.muscleStyle,
      updated_at: new Date().toISOString()
    }) as ThemeRow;
  return fromRow(row);
}
