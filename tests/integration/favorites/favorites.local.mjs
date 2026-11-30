// Explicit local operator: only synthetic accounts and relations created here.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseEnv } from 'node:util';
import { createCoreLoader } from '../booking/load-core.mjs';
assert.equal(process.argv[2], '--execute=local-synthetic-023');
const base = 'http://127.0.0.1:54421',
  out = path.resolve('.artifacts/023-favorites/http', randomUUID());
fs.mkdirSync(out, { recursive: true });
const accounts = JSON.parse(
  fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
).accounts;
const key = parseEnv(
  fs.readFileSync('.env.local', 'utf8'),
).EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const shop = JSON.parse(
  fs.readFileSync('.artifacts/019-images/integration/fixtures.private.json'),
).shop;
const draft = JSON.parse(
  fs.readFileSync(
    '.artifacts/021-visual-identity/http/a4c53b94-997b-49ad-ac1e-08074418d0e1/fixture.private.json',
  ),
).shop;
const tokens = new Map(),
  checks = [],
  created = new Set();
const load = createCoreLoader(),
  { createFavoritesHttp } = load(
    'src/features/favorites/infrastructure/favorites-http.ts',
  ),
  { createFavorites } = load('src/features/favorites/application/favorites.ts');
async function request(role, route, body, method = 'POST') {
  return fetch(base + route, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      apikey: key,
      ...(tokens.has(role)
        ? { Authorization: 'Bearer ' + tokens.get(role) }
        : {}),
      'Content-Type': 'application/json',
    },
    ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
  });
}
async function rpc(role, name, body = {}) {
  const r = await request(role, '/rest/v1/rpc/' + name, body);
  assert.equal(r.status, 200, 'RPC_FAILED:' + name);
  return r.json();
}
const set = (role, saved, request = randomUUID()) =>
  rpc(role, 'set_own_shop_favorite', {
    p_barbershop_id: shop,
    p_saved: saved,
    p_request_id: request,
  });
try {
  for (const role of ['cliente', 'administradorB']) {
    const account = accounts.find((x) => x.role === role);
    assert.ok(account.email.endsWith('@example.invalid'));
    const r = await request(role, '/auth/v1/token?grant_type=password', {
      email: account.email,
      password: account.password,
    });
    assert.equal(r.status, 200, 'SYNTHETIC_AUTH_FAILED');
    tokens.set(role, (await r.json()).access_token);
    const before = await rpc(role, 'list_own_shop_favorites');
    assert.ok(
      !before.some((x) => x.barbershopId === shop),
      'NEVER_OVERWRITE_EXISTING_FAVORITE',
    );
  }
  const id = randomUUID();
  created.add('cliente');
  await Promise.all([set('cliente', true, id), set('cliente', true, id)]);
  let list = await rpc('cliente', 'list_own_shop_favorites');
  assert.equal(list.filter((x) => x.barbershopId === shop).length, 1);
  checks.push('concurrent-idempotency-no-duplicate');
  assert.equal(
    (await rpc('administradorB', 'list_own_shop_favorites')).some(
      (x) => x.barbershopId === shop,
    ),
    false,
  );
  assert.equal(
    (
      await rpc('administradorB', 'get_own_favorite_operation', {
        p_request_id: id,
      })
    ).state,
    'not-found',
  );
  await set('administradorB', false);
  assert.equal(
    (await rpc('cliente', 'list_own_shop_favorites')).some(
      (x) => x.barbershopId === shop,
    ),
    true,
  );
  checks.push('cross-account-read-receipt-remove-isolated');
  const foreign = accounts.find((x) => x.role === 'cliente').id;
  const rls = await request(
    'administradorB',
    '/rest/v1/shop_favorites?user_id=eq.' + foreign,
    undefined,
    'GET',
  );
  assert.equal(rls.status, 200);
  assert.deepEqual(await rls.json(), []);
  const direct = await request('cliente', '/rest/v1/shop_favorites', {
    user_id: foreign,
    barbershop_id: shop,
  });
  assert.equal(direct.status, 403);
  checks.push('rls-and-direct-write-denied');
  const unpublished = await request(
    'cliente',
    '/rest/v1/rpc/set_own_shop_favorite',
    { p_barbershop_id: draft, p_saved: true, p_request_id: randomUUID() },
  );
  assert.equal(unpublished.status, 500);
  assert.equal((await unpublished.json()).message, 'NOT_AVAILABLE');
  const forged = await request(
    'cliente',
    '/rest/v1/rpc/set_own_shop_favorite',
    {
      p_user_id: foreign,
      p_barbershop_id: shop,
      p_saved: true,
      p_request_id: randomUUID(),
    },
  );
  assert.equal(forged.status, 404);
  const anon = await request(
    'anon',
    '/rest/v1/rpc/list_own_shop_favorites',
    {},
  );
  assert.equal(anon.status, 401);
  checks.push('draft-forged-identity-anonymous-denied');
  const account = accounts.find((x) => x.role === 'cliente');
  const login = await request('cliente', '/auth/v1/token?grant_type=password', {
    email: account.email,
    password: account.password,
  });
  assert.equal(login.status, 200);
  tokens.set('cliente', (await login.json()).access_token);
  assert.equal(
    (await rpc('cliente', 'list_own_shop_favorites')).filter(
      (x) => x.barbershopId === shop,
    ).length,
    1,
  );
  checks.push('new-session-persistence');
  let writes = 0,
    dropped = false;
  const gateway = createFavoritesHttp({
    baseUrl: base,
    publicKey: key,
    scope: () => 'synthetic-023',
    getAccessToken: async () => tokens.get('cliente'),
    fetcher: async (url, init) => {
      const response = await fetch(url, init);
      if (url.endsWith('/set_own_shop_favorite')) {
        writes++;
        assert.equal(response.status, 200);
        if (!dropped) {
          dropped = true;
          await response.arrayBuffer();
          throw Error('SIMULATED_LOST_RESPONSE_AFTER_REAL_COMMIT');
        }
      }
      return response;
    },
  });
  const app = createFavorites({
    gateway,
    scope: () => 'synthetic-023',
    id: randomUUID,
  });
  await app.read();
  const item = app.getSnapshot().shops.find((x) => x.barbershopId === shop);
  assert.ok(item);
  await app.toggle(item);
  assert.equal(writes, 1);
  assert.equal(app.getSnapshot().pending.length, 0);
  assert.equal(
    app.getSnapshot().shops.some((x) => x.barbershopId === shop),
    false,
  );
  assert.equal(
    (await rpc('cliente', 'list_own_shop_favorites')).some(
      (x) => x.barbershopId === shop,
    ),
    false,
  );
  await set('cliente', true, id);
  assert.equal(
    (await rpc('cliente', 'list_own_shop_favorites')).some(
      (x) => x.barbershopId === shop,
    ),
    false,
  );
  checks.push('lost-response-receipt-and-old-replay-no-resurrection');
  fs.writeFileSync(
    out + '/result.json',
    JSON.stringify(
      {
        passed: true,
        checks,
        localOnly: true,
        originalProductDataUntouched: true,
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({
      passed: true,
      checks: checks.length,
      evidence: path.relative(process.cwd(), out),
    }),
  );
} finally {
  for (const role of created) await set(role, false);
}
