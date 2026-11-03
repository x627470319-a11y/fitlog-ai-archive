# tools/qa — mobile spec lint + screenshots

- `npm run qa:mobile` → `node tools/qa/speclint.mjs` (env: BASE, TAG, OUT=tmp/qa/lint, WIDTHS, SCALES, ROUTES, SHOTS=1)
- `node tools/qa/dsshots.mjs` → page screenshots (env: BASE, TAG, OUT=tmp/qa/shots, WIDTHS, SCALES)
- Needs playwright-core + a local Chrome (CHROME_PATH to override).

Rules: DESIGN-SPEC font-size/weight scale, 44px hit area, icon size/stroke, button heights, overlap/cover,
clipping/ellipsis, **field-truncated** (input/select value or date text wider than the field), mint, emoji, numerals.

**Intentional exception:** the focus-mode big set timer (`[data-testid=focus-set-timer]`) is a display context;
its numerals stay outside the `--fs-*` scale and are exempt via `EXEMPT_FS`.

**Temp guests:** each run creates guest users. Set `FITLOG_DATA_DIR` (or `QA_DB`) to the server's data dir and use a
localhost BASE; the scripts snapshot the max user id at start and delete guest users created during the run at the end
(prints `[cleanup] deleted N temp guest(s)`). Never point this at prod.
