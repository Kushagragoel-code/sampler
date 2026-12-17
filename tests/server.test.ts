/* Server tests: accounts, sessions, saved data and the AI guard, against a throwaway database. */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'sampler-test-'));
process.env.DATA_DIR = dir;
process.env.GEMINI_API_KEY = '';
process.loadEnvFile = () => undefined; // ignore any real .env during tests

const { app } = await import('../server/app');
const { defaultState } = await import('../src/lib/state');

let cookie = '';
async function call(method: string, path: string, body?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (cookie) headers.cookie = cookie;
  const res = await app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0] ?? '';
  return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

let passed = 0;
async function check(name: string, fn: () => Promise<void>): Promise<void> {
  await fn();
  passed += 1;
  console.log(`ok  ${name}`);
}

try {
  await check('signed out: /api/me has no user, state needs sign-in', async () => {
    const r = await call('GET', '/api/me');
    assert.equal(r.json.user, null);
    assert.equal((await call('GET', '/api/state')).status, 401);
  });

  await check('signup checks email and password', async () => {
    assert.equal((await call('POST', '/api/auth/signup', { email: 'nope', password: 'longenough' })).status, 400);
    assert.equal((await call('POST', '/api/auth/signup', { email: 'a@b.co', password: 'short' })).status, 400);
  });

  await check('signup signs you in; same email twice is refused', async () => {
    const r = await call('POST', '/api/auth/signup', { email: 'Sam@Example.com', name: 'Sam', password: 'correct horse' });
    assert.equal(r.status, 201);
    const meNow = await call('GET', '/api/me');
    assert.equal((meNow.json.user as { email: string }).email, 'sam@example.com');
    assert.equal((await call('POST', '/api/auth/signup', { email: 'sam@example.com', password: 'another one' })).status, 409);
  });

  await check('state saves with versions and refuses stale writes', async () => {
    const empty = await call('GET', '/api/state');
    assert.equal(empty.json.version, 0);
    const state = defaultState();
    state.saved = ['guitar'];
    const first = await call('PUT', '/api/state', { state, baseVersion: 0 });
    assert.equal(first.json.version, 1);
    const stale = await call('PUT', '/api/state', { state, baseVersion: 0 });
    assert.equal(stale.status, 409);
    assert.equal(stale.json.version, 1);
    const back = await call('GET', '/api/state');
    assert.deepEqual((back.json.state as { saved: string[] }).saved, ['guitar']);
  });

  await check('junk is not saved as state', async () => {
    assert.equal((await call('PUT', '/api/state', { state: { hello: 1 }, baseVersion: 1 })).status, 400);
  });

  await check('requests that are not JSON are refused', async () => {
    const res = await app.request('/api/auth/logout', { method: 'POST', headers: { 'content-type': 'text/plain', cookie }, body: 'x' });
    assert.equal(res.status, 415);
  });

  await check('AI answers 503 when no key is set', async () => {
    assert.equal((await call('POST', '/api/ai/match', { text: 'I like quiet things and drawing' })).status, 503);
  });

  await check('logout ends the session; wrong password is refused; right one works', async () => {
    await call('POST', '/api/auth/logout', {});
    assert.equal((await call('GET', '/api/state')).status, 401);
    assert.equal((await call('POST', '/api/auth/login', { email: 'sam@example.com', password: 'wrong pass' })).status, 401);
    assert.equal((await call('POST', '/api/auth/login', { email: 'sam@example.com', password: 'correct horse' })).status, 200);
    assert.equal((await call('GET', '/api/state')).status, 200);
  });

  await check('deleting the account removes it', async () => {
    assert.equal((await call('POST', '/api/account/delete', { password: 'correct horse' })).status, 200);
    assert.equal((await call('POST', '/api/auth/login', { email: 'sam@example.com', password: 'correct horse' })).status, 401);
  });

  console.log(`\n${passed} server checks passed`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
