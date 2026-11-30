// Stateful operator: exclusively the existing synthetic shop, no original photos overwritten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID, createHash } from 'node:crypto';
import { createCoreLoader } from '../booking/load-core.mjs';
assert.equal(process.argv[2], '--execute=local-synthetic-022');
const base = 'http://127.0.0.1:54421',
  out = path.resolve('.artifacts/022-gallery/http', randomUUID());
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
async function snapshot(command) {
  const r = await request('administradorA', command);
  assert.ok([200, 204].includes(r.status));
  return {
    status: r.status,
    hash: hash(new Uint8Array(await r.arrayBuffer())),
  };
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
    await new Promise((resolve) => setTimeout(resolve, 200));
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
  const initial = await cmd(
    'administradorA',
    body('list-shop-gallery', { context: 'administration' }),
  );
  assert.equal(initial.images.length, 0, 'NEVER_OVERWRITE_AN_EXISTING_GALLERY');
  const existing = [
    { action: 'read-personal-photo' },
    {
      action: 'read-shop-photo',
      barbershopId: shop,
      context: 'administration',
    },
    { action: 'read-yape-qr', barbershopId: shop, context: 'administration' },
  ];
  const before = [];
  for (const command of existing) before.push(await snapshot(command));
  await cmd(
    'cliente',
    body('list-shop-gallery', { context: 'administration' }),
    403,
  );
  await cmd(
    'administradorB',
    body('prepare-gallery-upload', {
      requestId: randomUUID(),
      expectedRevision: initial.revision,
      declaredFile: { mime: 'image/png', bytes: 3 },
    }),
    403,
  );
  await cmd('none', body('list-shop-gallery', { context: 'catalog' }), 401);
  await cmd(
    'administradorA',
    body('list-shop-gallery', {
      context: 'administration',
      userId: accounts.find((x) => x.role === 'administradorB').id,
    }),
    400,
  );
  checks.push(
    'tenant authority, forged identities and unauthenticated calls denied',
  );
  const load = createCoreLoader(),
    { createImageTransfer } = load(
      'src/features/image-assets/infrastructure/image-transfer-adapter.ts',
    ),
    { createGallery } = load(
      'src/features/image-assets/application/gallery.ts',
    );
  let droppedOrder = false;
  const captured = [];
  const gateway = createImageTransfer({
    baseUrl: base,
    publicKey: key,
    getAccessToken: async () => tokens.get('administradorA'),
    expectedScope: () => 'synthetic-gallery-022',
    fetcher: async (url, init) => {
      if (String(url).includes('/storage/v1/object/image-staging/')) puts++;
      const command = String(url).endsWith('/functions/v1/image-command')
        ? JSON.parse(init.body)
        : null;
      if (command?.action === 'save-gallery-photo') saves++;
      const r = await fetch(url, init);
      if (command?.action === 'save-gallery-photo' && !dropped) {
        assert.equal(r.status, 200);
        captured.push(command);
        await r.arrayBuffer();
        dropped = true;
        throw Error('CONTROLLED_LOST_ADD_RESPONSE');
      }
      if (command?.action === 'update-shop-gallery' && !droppedOrder) {
        assert.equal(r.status, 200);
        await r.arrayBuffer();
        droppedOrder = true;
        throw Error('CONTROLLED_LOST_ORDER_RESPONSE');
      }
      return r;
    },
  });
  const app = createGallery(gateway, shop, () => randomUUID()),
    stages = [];
  const bytes = fs.readFileSync('tests/fixtures/image-assets/synthetic-qr.jpg');
  const first = await app.add(
    initial.revision,
    { declaration: { mime: 'image/jpeg', bytes: bytes.length }, bytes },
    (stage) => stages.push(stage),
  );
  assert.equal(puts, 1);
  assert.equal(saves, 1);
  assert.ok(stages.includes('recovering'));
  let config = await app.read('administration');
  assert.equal(config.images.length, 1);
  const firstId = config.images[0].imageId;
  const read = body('read-gallery-photo', {
    context: 'catalog',
    imageId: firstId,
  });
  const customer = await image('cliente', read);
  assert.equal(String.fromCharCode(...customer.subarray(8, 12)), 'WEBP');
  await cmd(
    'cliente',
    body('read-gallery-photo', { context: 'catalog', imageId: randomUUID() }),
    404,
  );
  await cmd('cliente', { ...read, barbershopId: randomUUID() }, 404);
  checks.push(
    'persisted contextual photo; lost add response recovered with one PUT/save; manipulated identifiers denied',
  );
  await assert.rejects(
    app.add(first.revision, {
      declaration: { mime: 'image/png', bytes: 3 },
      bytes: new Uint8Array([1, 2, 3]),
    }),
  );
  assert.equal((await app.read('administration')).images.length, 1);
  assert.equal(hash(await image('cliente', read)), hash(customer));
  const secondBytes = fs.readFileSync(
    'tests/fixtures/image-assets/synthetic-2048.png',
  );
  await app.add(first.revision, {
    declaration: { mime: 'image/png', bytes: secondBytes.length },
    bytes: secondBytes,
  });
  config = await app.read('administration');
  assert.equal(config.images.length, 2);
  const secondId = config.images[1].imageId;
  checks.push(
    'two successful uploads preserved across an invalid middle file; canonical processing verified',
  );
  const ordered = await app.change(config.revision, {
    kind: 'reorder',
    imageIds: [secondId, firstId],
  });
  assert.equal(droppedOrder, true);
  assert.equal(ordered.images[0].imageId, secondId);
  const fresh = createGallery(gateway, shop, () => randomUUID());
  assert.deepEqual((await fresh.read('catalog')).images, ordered.images);
  const replay = await cmd('administradorA', captured[0]);
  assert.equal(replay.revision, first.revision);
  assert.equal((await fresh.read('administration')).images.length, 2);
  await cmd(
    'administradorA',
    body('update-shop-gallery', {
      requestId: randomUUID(),
      expectedRevision: config.revision,
      change: { kind: 'remove', imageId: firstId },
    }),
    409,
  );
  checks.push(
    'order persisted across reload; lost reorder response recovered; replay and stale revision do not duplicate or erase photos',
  );
  const removed = await app.change(ordered.revision, {
    kind: 'remove',
    imageId: firstId,
  });
  assert.equal(removed.images.length, 1);
  assert.equal(removed.images[0].imageId, secondId);
  await cmd('cliente', read, 404);
  await app.change(removed.revision, { kind: 'remove', imageId: secondId });
  assert.equal((await fresh.read('catalog')).images.length, 0);
  for (let i = 0; i < existing.length; i++)
    assert.deepEqual(await snapshot(existing[i]), before[i]);
  checks.push(
    'independent removal; QR, personal and main photos unchanged; synthetic gallery left empty',
  );
  fs.writeFileSync(
    out + '/result.json',
    JSON.stringify(
      { passed: true, checks, puts, saves, stages, cloudTouched: false },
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
