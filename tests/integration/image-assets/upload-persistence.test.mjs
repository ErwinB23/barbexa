// Explicit, stateful local integration operator. Never auto-run by test:client.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
assert.equal(
  process.argv[2],
  '--execute=local-synthetic-019',
  'Explicit local operator required',
);
const base = 'http://127.0.0.1:54421',
  directory = path.resolve('.artifacts/019-images/integration');
fs.mkdirSync(directory, { recursive: true });
const local = parseEnv(fs.readFileSync('.env.local', 'utf8'));
const key = local.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert.ok(key, 'LOCAL_PUBLIC_KEY_REQUIRED');
const credentials = JSON.parse(
  fs.readFileSync('.artifacts/004-client/credenciales-locales.json', 'utf8'),
).accounts;
const actors = credentials.filter((a) =>
  ['administradorA', 'administradorB', 'cliente'].includes(a.role),
);
assert.equal(actors.length, 3);
for (const a of actors) assert.ok(a.email.endsWith('@example.invalid'));
const tokens = new Map(),
  checks = [];
const stateFile = path.join(directory, 'fixtures.private.json');
const state = fs.existsSync(stateFile)
  ? JSON.parse(fs.readFileSync(stateFile))
  : { id: randomUUID(), shop: null };
const save = () => fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
save();
function sql(query) {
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
    {
      input: 'begin read only;' + query + ';rollback;',
      encoding: 'utf8',
      windowsHide: true,
    },
  );
  assert.equal(r.status, 0, 'LOCAL_READ_QUERY_FAILED');
  return r.stdout.trim();
}
async function request(route, role, body, method = 'POST', extra = {}) {
  assert.ok(
    route.startsWith('/auth/v1/') ||
      route.startsWith('/functions/v1/') ||
      route.startsWith('/storage/v1/'),
  );
  return fetch(base + route, {
    method,
    headers: {
      apikey: key,
      ...(role ? { Authorization: 'Bearer ' + tokens.get(role) } : {}),
      'Content-Type': 'application/json',
      ...extra.headers,
    },
    body:
      method === 'GET'
        ? undefined
        : body instanceof Uint8Array
          ? body
          : JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
}
async function control(role, input, status = 200) {
  const r = await request('/functions/v1/image-command', role, input);
  const raw = await r.text();
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    body = { error: { code: 'NON_JSON' } };
  }
  if (r.status !== status)
    fs.writeFileSync(
      path.join(directory, 'last-error.private.json'),
      JSON.stringify(
        { input, expected: status, status: r.status, body },
        null,
        2,
      ),
    );
  assert.equal(r.status, status, body?.error?.code ?? 'HTTP_STATUS');
  return body;
}
const config = () =>
  control('administradorA', {
    action: 'get-yape-configuration',
    barbershopId: state.shop,
  });
const file = fs.readFileSync('tests/fixtures/image-assets/synthetic-qr.png');
async function prepare(revision, bytes = file, mime = 'image/png') {
  const result = await control('administradorA', {
    action: 'prepare-upload',
    barbershopId: state.shop,
    requestId: randomUUID(),
    expectedRevision: revision,
    proposedSettings: {
      noShowToleranceMin: 10,
      yapeInstructions: 'SYNTHETIC-019-NOT-A-PAYMENT',
    },
    declaredFile: { mime, bytes: bytes.length },
  });
  const uploaded = await request(
    '/storage/v1/object/image-staging/' + result.transfer.objectKey,
    'administradorA',
    bytes,
    'POST',
    { headers: { 'Content-Type': mime, 'x-upsert': 'false' } },
  );
  if (!uploaded.ok)
    fs.writeFileSync(
      path.join(directory, 'storage-error.private.json'),
      await uploaded.text(),
    );
  assert.equal(uploaded.status, 200, 'STAGING_INSERT');
  return result;
}
function command(revision, qrChange) {
  return {
    action: 'save-yape-configuration',
    barbershopId: state.shop,
    requestId: randomUUID(),
    expectedRevision: revision,
    settings: {
      noShowToleranceMin: 10,
      yapeInstructions: 'SYNTHETIC-019-NOT-A-PAYMENT',
    },
    qrChange,
  };
}
try {
  assert.equal(
    sql('select count(*) from supabase_migrations.schema_migrations'),
    '28',
  );
  for (const actor of actors) {
    const r = await request('/auth/v1/token?grant_type=password', null, {
      email: actor.email,
      password: actor.password,
    });
    assert.equal(r.status, 200, 'SYNTHETIC_LOGIN');
    const session = await r.json();
    tokens.set(actor.role, session.access_token);
  }
  if (!state.shop) {
    const r = await request(
      '/functions/v1/create-barbershop',
      'administradorA',
      { name: '019 QR synthetic ' + state.id.slice(0, 8) },
    );
    assert.equal(r.status, 201, 'OWN_SYNTHETIC_SHOP');
    const created = await r.json();
    state.shop = created.barbershop.id;
    assert.match(state.shop, /^[a-f0-9-]{36}$/i);
    save();
  }
  await control(
    'administradorB',
    { action: 'get-yape-configuration', barbershopId: state.shop },
    403,
  );
  checks.push('foreign administrator rejected');
  await control(
    'cliente',
    { action: 'get-yape-configuration', barbershopId: state.shop },
    403,
  );
  checks.push('client management rejected');
  const initial = await config();
  const prepared = await prepare(initial.revision);
  const saveCommand = command(initial.revision, {
    kind: 'replace',
    uploadId: prepared.uploadId,
  });
  const saved = await control('administradorA', saveCommand);
  assert.equal(saved.qr, 'ready');
  state.lastSaved = saved;
  save();
  checks.push('validated canonical image committed');
  assert.deepEqual(await control('administradorA', saveCommand), saved);
  checks.push('idempotent receipt identical');
  const readCommand = {
    action: 'read-yape-qr',
    context: 'administration',
    barbershopId: state.shop,
  };
  const read = await request(
    '/functions/v1/image-command',
    'administradorA',
    readCommand,
  );
  assert.equal(read.status, 200);
  assert.equal(read.headers.get('content-type'), 'image/png');
  assert.equal(read.headers.get('cache-control'), 'no-store');
  assert.equal(read.headers.get('x-content-type-options'), 'nosniff');
  const bytes = Buffer.from(await read.arrayBuffer());
  assert.ok(bytes.length > 0);
  checks.push('authorized persisted PNG and no-store/nosniff');
  await control('administradorB', readCommand, 403);
  checks.push('foreign contextual read rejected');
  const direct = await request(
    '/storage/v1/object/image-staging/' + prepared.transfer.objectKey,
    'administradorA',
    null,
    'GET',
  );
  assert.ok([400, 403, 404].includes(direct.status));
  checks.push('direct staging read denied');
  const listing = await request(
    '/storage/v1/object/list/image-assets',
    'administradorA',
    { prefix: '' },
  );
  const listed = await listing.json();
  assert.ok(!listing.ok || (Array.isArray(listed) && listed.length === 0));
  checks.push('private canonical listing unavailable');
  const replacement = await prepare(saved.revision);
  const next = await control(
    'administradorA',
    command(saved.revision, {
      kind: 'replace',
      uploadId: replacement.uploadId,
    }),
  );
  assert.equal(next.qr, 'ready');
  assert.ok(BigInt(next.revision) > BigInt(saved.revision));
  checks.push('replacement advances revision');
  const invalid = await prepare(next.revision, Buffer.from('not an image'));
  await control(
    'administradorA',
    command(next.revision, { kind: 'replace', uploadId: invalid.uploadId }),
    415,
  );
  assert.equal((await config()).revision, next.revision);
  checks.push('invalid bytes rejected without replacing current QR');
  const removed = await control(
    'administradorA',
    command(next.revision, { kind: 'remove', confirmed: true }),
  );
  assert.equal(removed.qr, 'absent');
  const absent = await request(
    '/functions/v1/image-command',
    'administradorA',
    readCommand,
  );
  assert.equal(absent.status, 204);
  checks.push('explicit removal persists and reader returns absent');
  const persisted = JSON.parse(
    sql(
      `select jsonb_build_object('uploads',(select count(*) from private.image_uploads where barbershop_id='${state.shop}'::uuid),'assets',(select count(*) from private.image_assets where barbershop_id='${state.shop}'::uuid),'currentReferences',(select count(*) from private.shop_yape_qr where barbershop_id='${state.shop}'::uuid and asset_id is not null),'cleanupJobs',(select count(*) from private.image_cleanup_jobs where upload_id in(select id from private.image_uploads where barbershop_id='${state.shop}'::uuid)))`,
    ),
  );
  const result = {
    date: new Date().toISOString(),
    passed: true,
    checks,
    persisted,
    canonicalSha256: createHash('sha256').update(bytes).digest('hex'),
    scope:
      'habitual local; own synthetic 019 shop only; existing rows preserved',
  };
  fs.writeFileSync(
    path.join(directory, 'result.json'),
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify(result));
} finally {
  for (const role of tokens.keys())
    try {
      await request('/auth/v1/logout?scope=local', role, {});
    } catch {
      /* do not mask a test failure */
    }
}
