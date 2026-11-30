// Stateful operator: exclusively the existing synthetic shop, no original photos overwritten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createCoreLoader } from '../booking/load-core.mjs';
assert.equal(process.argv[2], '--execute=local-synthetic-021-profile');
const base = 'http://127.0.0.1:54421',
  out = path.resolve('.artifacts/021-visual-identity/http', randomUUID());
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
let shop = fixture.shop;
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
    sha256: hash(new Uint8Array(await r.arrayBuffer())),
  };
}
function publication(id, name, state) {
  assert.match(id, /^[a-f0-9-]{36}$/);
  assert.match(name, /^021-identidad-sintetica-[a-f0-9-]{36}$/);
  assert.ok(['published', 'draft'].includes(state));
  const sql = `begin;do $guard$ begin if not exists(select 1 from public.barbershops b join private.barbershop_ownership o on o.barbershop_id=b.id where b.id='${id}'::uuid and b.name='${name}' and o.owner_user_id='${accounts.find((x) => x.role === 'administradorA').id}'::uuid) or exists(select 1 from public.reservations where barbershop_id='${id}'::uuid) then raise exception 'ONLY_NEW_SYNTHETIC_SHOP';end if;end $guard$;insert into public.barbershop_booking_settings(barbershop_id,publication_state,public_contact,address,minimum_notice_min,booking_horizon_days,max_future_per_client,slot_step_min,buffer_min)values('${id}'::uuid,'${state}','CONTACTO SINTETICO','DIRECCION SINTETICA',0,7,2,15,0) on conflict(barbershop_id)do update set publication_state=excluded.publication_state,public_contact=excluded.public_contact,address=excluded.address,minimum_notice_min=excluded.minimum_notice_min,booking_horizon_days=excluded.booking_horizon_days,max_future_per_client=excluded.max_future_per_client,slot_step_min=excluded.slot_step_min,buffer_min=excluded.buffer_min;commit;`;
  const r = spawnSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_app-barberia-002-local',
      'psql',
      '-X',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-Atq',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { input: sql, encoding: 'utf8', windowsHide: true },
  );
  if (r.status !== 0)
    fs.writeFileSync(out + '/setup-error.private.log', r.stderr);
  assert.equal(r.status, 0, 'SYNTHETIC_PUBLICATION_SETUP_FAILED');
}
let newShop = null,
  name = null;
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
  const oldCommands = [
    { action: 'read-personal-photo' },
    {
      action: 'read-yape-qr',
      barbershopId: fixture.shop,
      context: 'administration',
    },
    {
      action: 'read-shop-photo',
      barbershopId: fixture.shop,
      context: 'administration',
    },
  ];
  const originals = [];
  for (const command of oldCommands) originals.push(await snapshot(command));
  const galleryBefore = await cmd('administradorA', {
    action: 'list-shop-gallery',
    barbershopId: fixture.shop,
    context: 'administration',
  });
  if (process.argv[3] === '--resume-fixture') {
    const source = path.resolve(process.argv[4]);
    assert.ok(
      source.startsWith(
        path.resolve('.artifacts/021-visual-identity/http') + path.sep,
      ),
    );
    const previous = JSON.parse(fs.readFileSync(source));
    shop = previous.shop;
    name = previous.name;
  } else {
    name = '021-identidad-sintetica-' + randomUUID();
    const created = await request(
      'administradorA',
      { name },
      '/functions/v1/create-barbershop',
    );
    assert.equal(created.status, 201);
    const createdBody = await created.json();
    shop = createdBody.barbershop.id;
  }
  newShop = shop;
  fs.writeFileSync(
    out + '/fixture.private.json',
    JSON.stringify({ shop, name }),
  );
  publication(shop, name, 'published');
  const state = async () => ({
    cover: (await cmd('administradorA', body('get-shop-configuration'))).photo,
    profile: (
      await cmd('administradorA', body('get-shop-profile-configuration'))
    ).photo,
  });
  assert.deepEqual(await state(), { cover: 'absent', profile: 'absent' });
  await cmd('cliente', body('get-shop-profile-configuration'), 403);
  await cmd('administradorB', body('get-shop-profile-configuration'), 403);
  await cmd(
    'none',
    body('read-shop-profile-photo', { context: 'catalog' }),
    401,
  );
  await cmd(
    'administradorA',
    body('get-shop-profile-configuration', {
      userId: accounts.find((x) => x.role === 'administradorB').id,
    }),
    400,
  );
  const load = createCoreLoader(),
    { createImageTransfer } = load(
      'src/features/image-assets/infrastructure/image-transfer-adapter.ts',
    ),
    { createShopPhoto } = load(
      'src/features/image-assets/application/shop-photo.ts',
    );
  const gateway = createImageTransfer({
    baseUrl: base,
    publicKey: key,
    getAccessToken: async () => tokens.get('administradorA'),
    expectedScope: () => '021-profile',
    fetcher: async (url, init) => {
      if (String(url).includes('/storage/v1/object/image-staging/')) puts++;
      const command = String(url).endsWith('/functions/v1/image-command')
        ? JSON.parse(init.body)
        : null;
      if (command?.action === 'save-shop-profile-photo') saves++;
      const r = await fetch(url, init);
      if (command?.action === 'save-shop-profile-photo' && !dropped) {
        assert.equal(r.status, 200);
        await r.arrayBuffer();
        dropped = true;
        throw Error('CONTROLLED_LOST_PROFILE_RESPONSE');
      }
      return r;
    },
  });
  const profile = createShopPhoto(gateway, shop, () => randomUUID(), 'profile'),
    cover = createShopPhoto(gateway, shop, () => randomUUID());
  const bytes = fs.readFileSync('tests/fixtures/image-assets/synthetic-qr.jpg');
  const selected = {
    declaration: { mime: 'image/jpeg', bytes: bytes.length },
    bytes,
  };
  const first = await profile.save('0', { kind: 'replace', image: selected });
  assert.equal(puts, 1);
  assert.equal(saves, 1);
  assert.equal(first.photo, 'ready');
  const profileRead = body('read-shop-profile-photo', { context: 'catalog' });
  const firstImage = await image('cliente', profileRead);
  assert.equal(String.fromCharCode(...firstImage.subarray(8, 12)), 'WEBP');
  assert.deepEqual(await state(), { cover: 'absent', profile: 'ready' });
  checks.push(
    'only profile persists; same receipt recovered after one PUT/save',
  );
  const firstCover = await cover.save('0', {
    kind: 'replace',
    image: selected,
  });
  const coverRead = body('read-shop-photo', { context: 'catalog' });
  const coverBytes = await image('cliente', coverRead);
  assert.deepEqual(await state(), { cover: 'ready', profile: 'ready' });
  assert.equal(hash(await image('cliente', profileRead)), hash(firstImage));
  const fresh = createShopPhoto(gateway, shop, () => randomUUID(), 'profile');
  assert.deepEqual(await fresh.read(), first);
  const large = fs.readFileSync(
    'tests/fixtures/image-assets/synthetic-2048.png',
  );
  const replacement = await fresh.save(first.revision, {
    kind: 'replace',
    image: {
      declaration: { mime: 'image/png', bytes: large.length },
      bytes: large,
    },
  });
  const replacementBytes = await image('cliente', profileRead);
  assert.notEqual(hash(replacementBytes), hash(firstImage));
  assert.equal(hash(await image('cliente', coverRead)), hash(coverBytes));
  await assert.rejects(
    fresh.save(replacement.revision, {
      kind: 'replace',
      image: {
        declaration: { mime: 'image/png', bytes: 3 },
        bytes: new Uint8Array([1, 2, 3]),
      },
    }),
  );
  assert.equal(
    hash(await image('cliente', profileRead)),
    hash(replacementBytes),
  );
  checks.push(
    'both resources independent; profile replacement/invalid file preserve cover and current profile',
  );
  await cmd('cliente', { ...profileRead, barbershopId: fixture.shop }, 204);
  await cmd('cliente', { ...profileRead, barbershopId: randomUUID() }, 404);
  await cmd(
    'administradorB',
    body('save-shop-profile-photo', {
      requestId: randomUUID(),
      expectedRevision: replacement.revision,
      photoChange: { kind: 'remove', confirmed: true },
    }),
    403,
  );
  const removed = await fresh.save(replacement.revision, {
    kind: 'remove',
    confirmed: true,
  });
  assert.equal(removed.photo, 'absent');
  await cmd('cliente', profileRead, 204);
  assert.deepEqual(await state(), { cover: 'ready', profile: 'absent' });
  const secondCover = await cover.save(firstCover.revision, {
    kind: 'replace',
    image: {
      declaration: { mime: 'image/png', bytes: large.length },
      bytes: large,
    },
  });
  assert.equal(secondCover.photo, 'ready');
  assert.equal((await fresh.read()).photo, 'absent');
  await cover.save(secondCover.revision, { kind: 'remove', confirmed: true });
  await cmd('cliente', coverRead, 204);
  assert.deepEqual(await state(), { cover: 'absent', profile: 'absent' });
  for (let i = 0; i < oldCommands.length; i++)
    assert.deepEqual(await snapshot(oldCommands[i]), originals[i]);
  assert.deepEqual(
    await cmd('administradorA', {
      action: 'list-shop-gallery',
      barbershopId: fixture.shop,
      context: 'administration',
    }),
    galleryBefore,
  );
  checks.push(
    'four real combinations; independent cover replacement/removal; cross-tenant denials; old QR/personal/cover/gallery unchanged',
  );
  publication(shop, name, 'draft');
  fs.writeFileSync(
    out + '/result.json',
    JSON.stringify(
      {
        passed: true,
        checks,
        newSyntheticShop: shop,
        finalPublication: 'draft',
        puts,
        saves,
        cloudTouched: false,
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify({ passed: true, checks, evidence: out }));
} catch (error) {
  fs.writeFileSync(
    out + '/failure.json',
    JSON.stringify({ checks, message: error.message, newShop }),
  );
  throw error;
}
