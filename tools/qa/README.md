# tools/qa — mobile spec lint + screenshots

- `npm run qa:mobile` → `node tools/qa/speclint.mjs` (env: BASE, TAG, OUT=tmp/qa/lint, WIDTHS, SCALES, ROUTES, SHOTS=1)
- `node tools/qa/dsshots.mjs` → page screenshots (env: BASE, TAG, OUT=tmp/qa/shots, WIDTHS, SCALES)
- Needs playwright-core + a local Chrome (CHROME_PATH to override).

Rules: DESIGN-SPEC font-size/weight scale, 44px hit area, icon size/stroke, button heights, overlap/cover,
clipping/ellipsis, **field-truncated** (input/select value or date text wider than the field), mint, emoji, numerals.

**Intentional exception:** the focus-mode big set timer (`[data-testid=focus-set-timer]`) is a display context;
its numerals stay outside the `--fs-*` scale and are exempt via `EXEMPT_FS`.

**Mobile lint setup** runs only against an isolated, disposable instance on `127.0.0.1` or `localhost`. Never use a forwarded production port. On an empty test database it creates a test administrator with a fresh random password that is neither printed nor saved by the runner. An already initialized database is accepted. For instances requiring a setup token, initialize the isolated database separately before linting. Discard the test database after the run. Run `node --test tools/qa/setup.test.mjs` to check these safeguards without starting a browser.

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

## Run rules (QA 运行规则)
1. **Isolated server only.** Build the commit under test into its own dir, start it on a free localhost port
   (e.g. 3351) with `FITLOG_DATA_DIR` pointing at a *copy* of a test DB. Never run against prod or a shared dev DB.
2. **Gate = 0 issues.** `npm run qa:mobile` covers 6 widths (360/375/390/454/717/800) × font scale 100%/150%;
   a change is not done until speclint reports 0 issues on every route. Fix rules in DESIGN-SPEC.md / design-system.css
   as a system (tokens, shared classes), not per-page patches; add a lint exemption here only with a written reason.
3. **Clean up.** Every run must end with `[cleanup] deleted N temp guest(s)`; delete any manually created test accounts too.
4. **Beyond lint, also check** (scripted probe per route): console errors, 4xx/5xx responses (especially `/exercise-media/*`),
   every exercise's video/poster URL resolves, primary buttons/menus actually open what they claim, horizontal overflow,
   text covered by buttons/nav. Re-run the whole suite after each fix batch.
5. **Demo media.** Standard demos follow the B style (dark #1E1812 bg, light 3D figure, target muscles glow #FF5414),
   self-generated only. Check a contact sheet before shipping; a clip with wrong motion is never shipped — keep the old one.
   Loops: report seam SSIM(last, first) against the median adjacent-frame SSIM.
6. **No push / deploy / external send** from a QA run; those wait for owner approval.
