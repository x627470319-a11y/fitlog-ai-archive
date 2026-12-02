// Offline E2E (nov3): online warm-up → offline reload core pages → log 3 sets offline → back online →
// server must hold exactly 3 rows (replayed twice + duplicate POST to prove client_id dedupe).
// env: BASE (default http://127.0.0.1:3340/fitlog), SHOTS dir, QA_DB (sqlite path, for the row count + cleanup)
import { launch } from './lib.mjs';
import fs from 'fs';
import { createRequire } from 'module';
const BASE = process.env.BASE || 'http://127.0.0.1:3340/fitlog';
const SHOTS = process.env.SHOTS || 'tmp/qa/offline';
const QA_DB = process.env.QA_DB;
fs.mkdirSync(SHOTS, { recursive: true });
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) process.exitCode = 1; };

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${BASE}/login`);
const guest = await page.evaluate(async (b) => (await fetch(`${b}/api/auth/guest`, { method: 'POST' })).json(), BASE);
const userId = guest?.user?.id;
ok(Boolean(userId), `guest login (#${userId})`);
await page.evaluate(() => localStorage.setItem('fitlog.training-guide-dismissed', '1'));

const core = ['/', '/training', '/plan', '/programs', '/exercises', '/settings'];
for (const r of core) { await page.goto(`${BASE}${r}`, { waitUntil: 'networkidle' }); }
await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });
for (const r of core) { await page.goto(`${BASE}${r}`, { waitUntil: 'networkidle' }); } // controlled pass → pages + API cached
ok(true, 'service worker controls the page');

await ctx.setOffline(true);
for (const r of core) {
  await page.goto(`${BASE}${r}`, { waitUntil: 'domcontentloaded' }).catch(() => null);
  await page.waitForTimeout(1200);
  const isOfflinePage = await page.locator('#retry').count();
  const pill = await page.locator('[data-testid=offline-status]').count();
  ok(!isOfflinePage && pill === 1, `offline reload ${r}: cached page + status pill`);
}
await page.goto(`${BASE}/plan`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
await page.screenshot({ path: `${SHOTS}/offline-status-bar-390.png` });

// 3 sets offline: one through the /plan 记一笔 form, two via the same endpoint the gym focus / minimal views call.
const form = page.locator('#training-form');
const custom = form.locator('input[placeholder^="例如：壶铃"]');
if (await custom.count()) await custom.fill('离线测试卧推');
await form.locator('button[type=submit]').click();
await page.waitForTimeout(800);
for (let i = 0; i < 2; i++) {
  const r = await page.evaluate(async (b) => {
    const res = await fetch(`${b}/api/training/logs`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ training_type: '力量训练', muscle_group: '胸', exercise_name: '杠铃卧推', sets: 1, reps: 8, weight_kg: 40, note: '来自 3D 场馆跟练' }) });
    return { status: res.status, body: await res.json() };
  }, BASE);
  ok(r.status === 201 && r.body.queued, `offline set ${i + 2} queued (optimistic)`);
}
const pending = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('ranji-offline'); r.onsuccess = () => { const q = r.result.transaction('training-queue').objectStore('training-queue').getAll(); q.onsuccess = () => res(q.result); }; }));
ok(pending.length === 3, `IndexedDB queue holds 3 (got ${pending.length})`);
await page.goto(`${BASE}/training`, { waitUntil: 'domcontentloaded' }); await page.waitForTimeout(1500);
const tags = await page.locator('[data-testid=log-pending-sync]').count();
ok(tags === 3, `training history shows 3 「待同步」 rows (got ${tags})`);
const hist = page.locator('[data-testid=log-pending-sync]').first();
await page.locator('[data-testid=training-stats-fold] > summary').click().catch(() => null);
await hist.evaluate((el) => el.closest('.list-row')?.scrollIntoView({ block: 'center' })).catch(() => null);
await page.waitForTimeout(400);
await page.screenshot({ path: `${SHOTS}/pending-sync-tag-390.png` });
await page.goto(`${BASE}/account-deletion`, { waitUntil: 'domcontentloaded' }).catch(() => null);
await page.waitForTimeout(1200);
ok(await page.locator('#retry').count() === 1, 'uncached page → offline page');
await page.screenshot({ path: `${SHOTS}/offline-page-390.png`, fullPage: true });

await page.goto(`${BASE}/settings`, { waitUntil: 'domcontentloaded' }).catch(() => null);
await page.waitForTimeout(800);

await ctx.setOffline(false);
const done = await page.waitForSelector('[data-testid=offline-status][data-state=done]', { timeout: 20000 }).then(() => true).catch(() => false);
ok(done, 'back online → 「已同步」 banner');
if (done) await page.screenshot({ path: `${SHOTS}/synced-banner-390.png` });
await page.waitForFunction(() => !document.querySelector('[data-testid=offline-status]'), null, { timeout: 20000 }).catch(() => null);
const pillLeft = await page.locator('[data-testid=offline-status]').textContent().catch(() => null);
ok(!pillLeft, `back online → queue drained, pill gone (${pillLeft || ''})`);
// Replay again on purpose + raw duplicate POST with a used client_id: server must dedupe.
const cid = pending[0].client_id;
const dup = await page.evaluate(async ([b, body]) => { const r = await fetch(`${b}/api/training/logs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; }, [BASE, pending[0].body]);
ok(dup.s === 200 && dup.j.deduped === true, `duplicate client_id ${cid.slice(0, 8)}… → 200 deduped (${dup.s} ${JSON.stringify(dup.j).slice(0, 80)})`);
const server = await page.evaluate(async (b) => (await (await fetch(`${b}/api/training/logs`)).json()).logs, BASE);
const real = server.filter((l) => l.id > 0);
ok(real.length === 3, `server holds exactly 3 training logs (got ${real.length})`);
ok(new Set(real.map((l) => l.client_id)).size === 3, 'all 3 have distinct client_id');
await page.goto(`${BASE}/settings`, { waitUntil: 'networkidle' });
ok((await page.locator('[data-testid=sync-pending-count]').textContent())?.trim() === '0 条', '我的 → 离线同步 shows 0 条');

await browser.close();
if (QA_DB && userId) {
  const require = createRequire(import.meta.url);
  const Database = require(process.env.SQLITE_MOD || 'better-sqlite3');
  const db = new Database(QA_DB);
  const n = db.prepare("SELECT COUNT(*) n FROM training_logs WHERE user_id = ?").get(userId).n;
  ok(n === 3, `sqlite rows for guest = ${n}`);
  db.prepare("DELETE FROM users WHERE id = ? AND role != 'admin'").run(userId);
  console.log(`[cleanup] deleted temp guest #${userId}`);
}
