import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from '../booking/load-core.mjs';
const { createFavoritesHttp } = loadCore(
  'src/features/favorites/infrastructure/favorites-http.ts',
);
const id = '11111111-1111-4111-8111-111111111111';
function fixture() {
  let scope = 'a',
    token = 'synthetic';
  const calls = [];
  let result = [];
  let ok = true;
  const options = {
    baseUrl: 'http://127.0.0.1:54421',
    publicKey: 'synthetic',
    scope: () => scope,
    getAccessToken: async () => token,
    fetcher: async (url, init) => {
      calls.push({ url, init });
      return { ok, json: async () => result };
    },
  };
  return {
    options,
    calls,
    app: createFavoritesHttp(options),
    scope: (v) => (scope = v),
    token: (v) => (token = v),
    result: (v, success = true) => {
      result = v;
      ok = success;
    },
  };
}
test('favorite transport pins local destination, sends only intent and uses current bearer session', async () => {
  const f = fixture();
  await f.app.list();
  f.result({ saved: true });
  assert.equal((await f.app.set(id, true, id)).saved, true);
  const call = f.calls[1];
  assert.match(call.url, /set_own_shop_favorite$/);
  assert.deepEqual(JSON.parse(call.init.body), {
    p_barbershop_id: id,
    p_saved: true,
    p_request_id: id,
  });
  assert.equal(call.init.headers.Authorization, 'Bearer synthetic');
  assert.equal(call.init.redirect, 'error');
  assert.ok(call.init.signal);
  for (const url of [
    'https://example.invalid',
    'http://localhost:54421',
    'http://127.0.0.1:54721',
  ])
    assert.throws(() => createFavoritesHttp({ ...f.options, baseUrl: url }));
});
test('favorite receipts and errors are validated without exposing server details', async () => {
  const f = fixture();
  for (const value of [
    { state: 'not-found' },
    { state: 'committed', saved: false },
  ]) {
    f.result(value);
    assert.equal((await f.app.receipt(id)).state, value.state);
  }
  for (const value of [null, {}, { state: 'committed', saved: 'true' }]) {
    f.result(value);
    await assert.rejects(f.app.receipt(id), /DEPENDENCY_UNAVAILABLE/);
  }
  f.result({});
  await assert.rejects(f.app.set(id, true, id));
  f.result({ message: 'NOT_AVAILABLE' }, false);
  await assert.rejects(f.app.set(id, true, id), /NOT_AVAILABLE/);
  f.result({ message: 'private database detail' }, false);
  await assert.rejects(f.app.list(), /DEPENDENCY_UNAVAILABLE/);
  f.result(null, false);
  await assert.rejects(f.app.list());
  await assert.rejects(f.app.set('bad', true, id));
});
test('favorite reads reject absent sessions and account changes during token or response delivery', async () => {
  const f = fixture();
  f.scope(null);
  await assert.rejects(f.app.list(), /UNAUTHENTICATED/);
  assert.equal(f.calls.length, 0);
  f.scope('a');
  f.token(null);
  await assert.rejects(f.app.list(), /UNAUTHENTICATED/);
  let scope = 'a';
  const changed = createFavoritesHttp({
    ...f.options,
    scope: () => scope,
    getAccessToken: async () => {
      scope = 'b';
      return 'synthetic';
    },
  });
  await assert.rejects(changed.list(), /UNAUTHENTICATED/);
  scope = 'a';
  const late = createFavoritesHttp({
    ...f.options,
    scope: () => scope,
    fetcher: async () => ({
      ok: true,
      json: async () => {
        scope = 'b';
        return [];
      },
    }),
  });
  await assert.rejects(late.list(), /UNAUTHENTICATED/);
  const offline = createFavoritesHttp({
    ...f.options,
    getAccessToken: async () => {
      throw Error('OFFLINE');
    },
  });
  await assert.rejects(offline.list(), /DEPENDENCY_UNAVAILABLE/);
});
