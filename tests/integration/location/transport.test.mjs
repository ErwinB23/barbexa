import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from '../booking/load-core.mjs';
const { createLocationHttp } = loadCore(
  'src/features/shop-location/infrastructure/location-http.ts',
);
const shop = '11111111-1111-4111-8111-111111111111',
  empty = { point: null, revision: 0, address: 'Dirección' };
test('location HTTP pins local target and identity, encodes null removal and validates projections', async () => {
  let scope = 'a',
    result = empty,
    ok = true;
  const calls = [];
  const options = {
    baseUrl: 'http://127.0.0.1:54421',
    publicKey: 'synthetic',
    scope: () => scope,
    getAccessToken: async () => 'synthetic',
    fetcher: async (url, init) => {
      calls.push({ url, init });
      return { ok, json: async () => result };
    },
  };
  const app = createLocationHttp(options);
  assert.equal((await app.read(shop, true)).point, null);
  result = { revision: 1 };
  await app.save(shop, null, 0, shop);
  assert.deepEqual(JSON.parse(calls[1].init.body), {
    p_barbershop_id: shop,
    p_latitude: null,
    p_longitude: null,
    p_expected_revision: 0,
    p_request_id: shop,
  });
  assert.equal(calls[1].init.redirect, 'error');
  assert.equal(calls[1].init.headers.Authorization, 'Bearer synthetic');
  result = { state: 'not-found' };
  assert.equal((await app.receipt(shop)).state, 'not-found');
  result = { state: 'committed', revision: 1 };
  assert.equal((await app.receipt(shop)).revision, 1);
  for (const value of [null, {}, { state: 'committed', revision: 0 }]) {
    result = value;
    await assert.rejects(app.receipt(shop));
  }
  result = { message: 'FORBIDDEN' };
  ok = false;
  await assert.rejects(app.read(shop, true), /FORBIDDEN/);
  result = { message: 'PRIVATE' };
  await assert.rejects(app.read(shop, true), /DEPENDENCY_UNAVAILABLE/);
  scope = null;
  await assert.rejects(app.read(shop, true), /UNAUTHENTICATED/);
  assert.throws(() =>
    createLocationHttp({ ...options, baseUrl: 'https://example.invalid' }),
  );
});
test('location transport rejects session changes before and after fetch', async () => {
  let scope = 'a';
  const options = {
    baseUrl: 'http://127.0.0.1:54421',
    publicKey: 'synthetic',
    scope: () => scope,
    getAccessToken: async () => {
      scope = 'b';
      return 'synthetic';
    },
    fetcher: async () => {
      throw Error('MUST_NOT_FETCH');
    },
  };
  await assert.rejects(
    createLocationHttp(options).read(shop, false),
    /UNAUTHENTICATED/,
  );
  scope = 'a';
  await assert.rejects(
    createLocationHttp({
      ...options,
      getAccessToken: async () => 'synthetic',
      fetcher: async () => ({
        ok: true,
        json: async () => {
          scope = 'b';
          return empty;
        },
      }),
    }).read(shop, false),
    /UNAUTHENTICATED/,
  );
  await assert.rejects(
    createLocationHttp({
      ...options,
      getAccessToken: async () => {
        throw Error('NETWORK');
      },
    }).read(shop, false),
    /DEPENDENCY_UNAVAILABLE/,
  );
});
