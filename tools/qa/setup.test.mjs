import assert from 'node:assert/strict';
import test from 'node:test';
import { localBase, setupTestAdmin } from './setup.mjs';

test('only local QA targets are accepted before sending setup data', async () => {
  assert.equal(localBase(), 'http://127.0.0.1:3320/fitlog');
  assert.equal(localBase('http://localhost:3321/'), 'http://localhost:3321');
  let sent = false;
  for (const base of ['https://example.com', 'https://localhost.example.com',
    'http://user@localhost', 'http://127.0.0.1/?a=1', 'file:///tmp/test']) {
    await assert.rejects(setupTestAdmin({ post() { sent = true; } }, base), /loopback/);
  }
  assert.equal(sent, false);
});

test('fresh credentials for each run, no redirects or password output', async () => {
  const passwords = new Set();
  for (const code of [201, 409, 201]) {
    const request = { async post(url, options) {
      assert.equal(url, 'http://localhost:3321/app/api/auth/setup');
      assert.equal(options.maxRedirects, 0);
      assert.equal(options.data.password.length, 32);
      passwords.add(options.data.password);
      return { status: () => code };
    } };
    assert.equal(await setupTestAdmin(request, 'http://localhost:3321/app/'), undefined);
  }
  assert.equal(passwords.size, 3);
});

test('unexpected setup responses stop the run', async () => {
  for (const code of [302, 403, 500]) {
    const request = { post: async () => ({ status: () => code }) };
    await assert.rejects(setupTestAdmin(request, localBase()), new RegExp('HTTP ' + code));
  }
});

test('parallel initialization tolerates a completed competing setup only once', async () => {
  for (const codes of [[400, 409], [400, 400], [500, 409], [500, 500], [403], [302]]) {
    let count = 0;
    const request = { async post() {
      const code = codes[count++];
      return { status: () => code };
    } };
    const run = setupTestAdmin(request, localBase());
    if (codes.at(-1) === 409) await run;
    else await assert.rejects(run, /QA setup failed/);
    assert.equal(count, codes.length);
  }
});
