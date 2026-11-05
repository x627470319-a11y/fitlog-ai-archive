// Limits of the per-account gym layout (PUT /api/gym/layout). Shared so the client can explain an
// overflow before it sends anything (燃记教练计划 → 一键加入场馆) instead of failing on the server.
export const GYM_LAYOUT_MAX_ITEMS = 200;
export const GYM_LAYOUT_MAX_JSON_BYTES = 32 * 1024;
