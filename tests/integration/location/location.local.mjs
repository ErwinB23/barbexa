// Explicit local synthetic operator. Never overwrites a saved location.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID } from 'node:crypto';
import { createCoreLoader } from '../booking/load-core.mjs';
assert.equal(process.argv[2], '--execute=local-synthetic-025');
const base = 'http://127.0.0.1:54421',
  out = path.resolve('.artifacts/025-location/http', randomUUID());
fs.mkdirSync(out, { recursive: true });
const key = parseEnv(
    fs.readFileSync('.env.local', 'utf8'),
  ).EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  accounts = JSON.parse(
    fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
  ).accounts,
  shop = JSON.parse(
    fs.readFileSync('.artifacts/019-images/integration/fixtures.private.json'),
  ).shop,
  draft = JSON.parse(
    fs.readFileSync(
      '.artifacts/021-visual-identity/http/a4c53b94-997b-49ad-ac1e-08074418d0e1/fixture.private.json',
    ),
  ).shop,
  tokens = new Map(),
  checks = [];
async function login(role) {
  const a = accounts.find((x) => x.role === role);
  assert.ok(a.email.endsWith('@example.invalid'));
  const r = await fetch(base + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    redirect: 'error',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: a.email, password: a.password }),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(r.status, 200);
  tokens.set(role, (await r.json()).access_token);
}
async function request(role, name, body) {
  return fetch(base + '/rest/v1/rpc/' + name, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      apikey: key,
      ...(tokens.has(role)
        ? { Authorization: 'Bearer ' + tokens.get(role) }
        : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}
async function rpc(role, name, body) {
  const r = await request(role, name, body);
  assert.equal(r.status, 200, name);
  return r.json();
}
const read = (role, manage = false, s = shop) =>
  rpc(role, 'get_shop_location', { p_barbershop_id: s, p_manage: manage });
const body = (lat, lon, revision, request = randomUUID()) => ({
  p_barbershop_id: shop,
  p_latitude: lat,
  p_longitude: lon,
  p_expected_revision: revision,
  p_request_id: request,
});
let initial = null,
  revision = 0,
  changed = false;
try {
  for (const role of ['administradorA', 'administradorB', 'cliente'])
    await login(role);
  initial = await read('administradorA', true);
  assert.equal(initial.point, null, 'NEVER_OVERWRITE_EXISTING_LOCATION');
  revision = initial.revision;
  const saved = body(-12.05, -77.04, revision);
  await Promise.all([
    rpc('administradorA', 'save_shop_location', saved),
    rpc('administradorA', 'save_shop_location', saved),
  ]);
  revision++;
  changed = true;
  assert.equal((await read('cliente')).point.latitude, -12.05);
  await login('administradorA');
  assert.equal((await read('administradorA', true)).revision, revision);
  checks.push(
    'save-concurrent-idempotence-persistence-and-contextual-client-read',
  );
  for (const role of ['administradorB', 'cliente']) {
    const denied = await request(
      role,
      'save_shop_location',
      body(1, 2, revision),
    );
    assert.equal(denied.status, 403);
    const manage = await request(role, 'get_shop_location', {
      p_barbershop_id: shop,
      p_manage: true,
    });
    assert.equal(manage.status, 403);
  }
  assert.equal(
    (
      await rpc('cliente', 'get_own_location_operation', {
        p_request_id: saved.p_request_id,
      })
    ).state,
    'not-found',
  );
  const anonymous = await request('anonymous', 'get_shop_location', {
    p_barbershop_id: shop,
    p_manage: false,
  });
  assert.equal(anonymous.status, 401);
  const hidden = await request('cliente', 'get_shop_location', {
    p_barbershop_id: draft,
    p_manage: false,
  });
  assert.equal(hidden.status, 404);
  const forged = await request('cliente', 'save_shop_location', {
    ...body(1, 2, revision),
    p_user_id: accounts.find((x) => x.role === 'administradorA').id,
  });
  assert.equal(forged.status, 404);
  checks.push(
    'authority-cross-tenant-anonymous-hidden-and-forged-actor-denied',
  );
  for (const pair of [
    [91, 0],
    [0, 181],
    [null, 1],
    ['NaN', 0],
    ['Infinity', 0],
  ]) {
    const r = await request(
      'administradorA',
      'save_shop_location',
      body(...pair, revision),
    );
    assert.equal(r.status, 400);
  }
  checks.push('finite-paired-coordinate-validation');
  const load = createCoreLoader(),
    { createLocationHttp } = load(
      'src/features/shop-location/infrastructure/location-http.ts',
    ),
    { createLocationEditor } = load(
      'src/features/shop-location/application/location.ts',
    );
  let writes = 0;
  const gateway = createLocationHttp({
    baseUrl: base,
    publicKey: key,
    getAccessToken: async () => tokens.get('administradorA'),
    scope: () => 'synthetic-025',
    fetcher: async (url, init) => {
      const response = await fetch(url, init);
      if (url.endsWith('/save_shop_location')) {
        writes++;
        assert.equal(response.status, 200);
        await response.arrayBuffer();
        throw Error('SIMULATED_LOST_RESPONSE_AFTER_REAL_COMMIT');
      }
      return response;
    },
  });
  const app = createLocationEditor(gateway, shop, randomUUID);
  await app.read();
  app.select({ latitude: -12.06, longitude: -77.05 });
  await app.save();
  revision++;
  assert.equal(writes, 1);
  assert.equal(app.getSnapshot().uncertain, false);
  assert.equal((await read('cliente')).point.longitude, -77.05);
  const stale = await request(
    'administradorA',
    'save_shop_location',
    body(1, 2, initial.revision),
  );
  assert.equal(stale.status, 409);
  await rpc('administradorA', 'save_shop_location', saved);
  assert.equal((await read('cliente')).point.longitude, -77.05);
  checks.push('replace-lost-response-receipt-stale-revision-and-old-replay');
} finally {
  if (changed) {
    await rpc(
      'administradorA',
      'save_shop_location',
      body(null, null, revision),
    );
    assert.equal((await read('administradorA', true)).point, null);
    checks.push('safe-removal-no-synthetic-marker-left');
  }
}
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
