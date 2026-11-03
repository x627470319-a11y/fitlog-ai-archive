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

## Lint exemptions (nov3 D12)
- `data-lint-orphan-ok`: long CJK body copy already on `text-wrap-style: pretty`; a short last line at one width is accepted (REMIND calendar-alarm note, diet "设为我的饮食目标" paragraph).
- edge-misalign skips the pair muscle-navigator → coach-video-player (GYMLIST 717): the video card is intentionally inset 11px; accepted by owner.
- text-covered skips text clipped by its own scroll container (scrolled out of view, e.g. gym picker item 05), which is not an overlap.
- btn-height skips `[data-testid=gym-prog-log-set]`: content-sized primary CTA (≥44, may wrap).
- term-break (D13): short label text (button/tag/chip/label strong/small/span ≤18 chars) must not split a CJK term across lines; breaks at space & / · 、 ， or between separate inline elements are OK.
- figure-low-vis (D13): svg[role=img]/img ≥80px must have effective opacity ≥0.6, resolvable gradient refs (target <defs> rendered), and fill or stroke contrast ≥3:1 vs background.
