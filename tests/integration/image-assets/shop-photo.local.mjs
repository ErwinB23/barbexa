// Stateful operator: exclusively the existing synthetic shop, no original photos overwritten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID, createHash } from 'node:crypto';
import { createCoreLoader } from '../booking/load-core.mjs';
assert.equal(process.argv[2], '--execute=local-synthetic-021');
const base = 'http://127.0.0.1:54421',
  out = path.resolve('.artifacts/021-shop-photo/http', randomUUID());
fs.mkdirSync(out, { recursive: true });
const fixture = JSON.parse(
  fs.readFileSync('.artifacts/019-images/integration/fixtures.private.json'),
);
const accounts = JSON.parse(
  fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
).accounts;
const key = parseEnv(
  fs.readFileSync('.env.local', 'utf8'),
).EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const tokens = new Map(),
  checks = [];
const shop = fixture.shop;
let puts = 0,
  saves = 0,
  dropped = false;
async function request(role, body, route = '/functions/v1/image-command') {
  return fetch(base + route, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: {
      apikey: key,
      ...(tokens.has(role)
        ? { Authorization: 'Bearer ' + tokens.get(role) }
        : {}),
      'Content-Type':
        body instanceof Uint8Array ? 'image/png' : 'application/json',
      'x-upsert': 'false',
    },
    body: body instanceof Uint8Array ? body : JSON.stringify(body),
  });
}
async function cmd(role, body, status = 200) {
  const r = await request(role, body);
  const value =
    r.status === 204
      ? { state: r.headers.get('X-Image-State') }
      : await r.json();
  assert.equal(r.status, status, value?.error?.code);
  return value;
}
const body = (action, extra = {}) => ({ action, barbershopId: shop, ...extra });
const hash = (b) => createHash('sha256').update(b).digest('hex');
async function image(role, command, status = 200) {
  const r = await request(role, command);
  assert.equal(r.status, status);
  return new Uint8Array(await r.arrayBuffer());
}
try {
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(base + '/functions/v1/image-command', {
        method: 'OPTIONS',
        signal: AbortSignal.timeout(2000),
      });
      if (r.status === 204) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  for (const role of ['administradorA', 'administradorB', 'cliente']) {
    const a = accounts.find((x) => x.role === role);
    assert.ok(a.email.endsWith('@example.invalid'));
    const r = await request(
      role,
      { email: a.email, password: a.password },
      '/auth/v1/token?grant_type=password',
    );
    assert.equal(r.status, 200);
    tokens.set(role, (await r.json()).access_token);
  }
  const initial = await cmd('administradorA', body('get-shop-configuration'));
  assert.equal(initial.photo, 'absent', 'NEVER_OVERWRITE_EXISTING_COVER');
  const qrBefore = await image('administradorA', {
    action: 'read-yape-qr',
    barbershopId: shop,
    context: 'administration',
  });
  const personalBefore = await image('administradorA', {
    action: 'read-personal-photo',
  });
  await cmd('cliente', body('get-shop-configuration'), 403);
  await cmd('administradorB', body('get-shop-configuration'), 403);
  await cmd(
    'cliente',
    body('prepare-shop-upload', {
      requestId: randomUUID(),
      expectedRevision: initial.revision,
      declaredFile: { mime: 'image/png', bytes: 3 },
    }),
    403,
  );
  await cmd(
    'administradorA',
    body('get-shop-configuration', {
      userId: accounts.find((x) => x.role === 'administradorB').id,
    }),
    400,
  );
  await cmd('none', body('read-shop-photo', { context: 'catalog' }), 401);
  checks.push(
    'management authority, tenant, forged owner and unauthenticated denial',
  );
  const load = createCoreLoader();
  const { createImageTransfer } = load(
    'src/features/image-assets/infrastructure/image-transfer-adapter.ts',
  );
  const { createShopPhoto } = load(
    'src/features/image-assets/application/shop-photo.ts',
  );
  const gateway = createImageTransfer({
    baseUrl: base,
    publicKey: key,
    getAccessToken: async () => tokens.get('administradorA'),
    expectedScope: () => 'synthetic-021',
    fetcher: async (url, init) => {
      if (String(url).includes('/storage/v1/object/image-staging/')) puts++;
      const c = String(url).endsWith('/functions/v1/image-command')
        ? JSON.parse(init.body)
        : null;
      if (c?.action === 'save-shop-photo') saves++;
      const r = await fetch(url, init);
      if (c?.action === 'save-shop-photo' && !dropped) {
        assert.equal(r.status, 200);
        await r.arrayBuffer();
        dropped = true;
        throw Error('CONTROLLED_LOST_RESPONSE');
      }
      return r;
    },
  });
  const app = createShopPhoto(gateway, shop, () => randomUUID());
  const bytes = fs.readFileSync('tests/fixtures/image-assets/synthetic-qr.jpg');
  const first = await app.save(initial.revision, {
    kind: 'replace',
    image: { declaration: { mime: 'image/jpeg', bytes: bytes.length }, bytes },
  });
  assert.equal(first.photo, 'ready');
  assert.equal(puts, 1);
  assert.equal(saves, 1);
  assert.equal(dropped, true);
  const own = await image(
    'administradorA',
    body('read-shop-photo', { context: 'administration' }),
  );
  const customer = await image(
    'cliente',
    body('read-shop-photo', { context: 'catalog' }),
  );
  assert.equal(hash(own), hash(customer));
  assert.equal(String.fromCharCode(...own.subarray(8, 12)), 'WEBP');
  assert.deepEqual(await app.read(), first);
  checks.push(
    'persisted cover; customer same bytes; lost response receipt without duplicate PUT/save',
  );
  const prep = await cmd(
    'administradorA',
    body('prepare-shop-upload', {
      requestId: randomUUID(),
      expectedRevision: first.revision,
      declaredFile: { mime: 'image/png', bytes: 3 },
    }),
  );
  await cmd(
    'administradorB',
    { action: 'get-upload-state', uploadId: prep.uploadId },
    404,
  );
  assert.equal(
    (
      await request(
        'administradorB',
        new Uint8Array([1, 2, 3]),
        '/storage/v1/object/image-staging/' + prep.transfer.objectKey,
      )
    ).ok,
    false,
  );
  assert.equal(
    (
      await request(
        'administradorA',
        new Uint8Array([1, 2, 3]),
        '/storage/v1/object/image-staging/' + prep.transfer.objectKey,
      )
    ).status,
    200,
  );
  await cmd(
    'administradorA',
    body('save-shop-photo', {
      requestId: randomUUID(),
      expectedRevision: first.revision,
      photoChange: { kind: 'replace', uploadId: prep.uploadId },
    }),
    415,
  );
  assert.equal(
    hash(
      await image('cliente', body('read-shop-photo', { context: 'catalog' })),
    ),
    hash(own),
  );
  checks.push(
    'invalid bytes and cross-account staging denied; previous photo preserved',
  );
  const secondBytes = fs.readFileSync(
    'tests/fixtures/image-assets/synthetic-2048.png',
  );
  const second = await app.save(first.revision, {
    kind: 'replace',
    image: {
      declaration: { mime: 'image/png', bytes: secondBytes.length },
      bytes: secondBytes,
    },
  });
  assert.equal(second.photo, 'ready');
  assert.notEqual(
    hash(
      await image('cliente', body('read-shop-photo', { context: 'catalog' })),
    ),
    hash(own),
  );
  await cmd(
    'administradorA',
    body('save-shop-photo', {
      requestId: randomUUID(),
      expectedRevision: first.revision,
      photoChange: { kind: 'remove', confirmed: true },
    }),
    409,
  );
  const removed = await app.save(second.revision, {
    kind: 'remove',
    confirmed: true,
  });
  assert.equal(removed.photo, 'absent');
  await cmd('cliente', body('read-shop-photo', { context: 'catalog' }), 204);
  assert.equal(
    hash(
      await image('administradorA', {
        action: 'read-yape-qr',
        barbershopId: shop,
        context: 'administration',
      }),
    ),
    hash(qrBefore),
  );
  assert.equal(
    hash(await image('administradorA', { action: 'read-personal-photo' })),
    hash(personalBefore),
  );
  checks.push(
    'replacement, stale revision rejection, removal, QR and personal photo unchanged',
  );
  fs.writeFileSync(
    out + '/result.json',
    JSON.stringify(
      { passed: true, checks, puts, saves, cloudTouched: false },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ passed: true, checks, evidence: out }));
} catch (error) {
  fs.writeFileSync(
    out + '/failure.json',
    JSON.stringify({ checks, message: error.message }),
  );
  throw error;
}
