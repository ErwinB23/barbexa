// Local Auth/HTTP/Storage only. Existing photos are read, never overwritten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID, createHash } from 'node:crypto';
import { createCoreLoader } from '../booking/load-core.mjs';
assert.equal(process.argv[2], '--execute=local-synthetic-020');
const base = 'http://127.0.0.1:54421';
const fixture = JSON.parse(
  fs.readFileSync('.artifacts/019-images/integration/fixtures.private.json'),
);
const accounts = JSON.parse(
  fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
).accounts;
const key = parseEnv(
  fs.readFileSync('.env.local', 'utf8'),
).EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const out = path.resolve(
  '.artifacts/020-professional-photo/http',
  randomUUID(),
);
fs.mkdirSync(out, { recursive: true });
const tokens = new Map(),
  checks = [];
let createdRevision = null;
async function request(
  role,
  input,
  route = '/functions/v1/image-command',
  method = 'POST',
) {
  return fetch(base + route, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: {
      apikey: key,
      ...(tokens.has(role)
        ? { Authorization: 'Bearer ' + tokens.get(role) }
        : {}),
      'Content-Type':
        input instanceof Uint8Array ? 'image/png' : 'application/json',
      'x-upsert': 'false',
    },
    body:
      input instanceof Uint8Array
        ? input
        : input === undefined
          ? undefined
          : JSON.stringify(input),
  });
}
async function command(role, body, status = 200) {
  const r = await request(role, body);
  const text = await r.text();
  let result;
  try {
    result = JSON.parse(text);
  } catch {
    result = {};
  }
  assert.equal(r.status, status, result?.error?.code);
  return result;
}
const read = {
  action: 'read-professional-photo',
  barbershopId: fixture.shop,
  barberId: fixture.professional,
};
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const { createImageTransfer } = createCoreLoader()(
  'src/features/image-assets/infrastructure/image-transfer-adapter.ts',
);
try {
  for (const role of ['administradorA', 'cliente']) {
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
  const config = await command('administradorA', {
    action: 'get-personal-configuration',
  });
  if (config.photo === 'absent') {
    const bytes = fs.readFileSync(
      'tests/fixtures/image-assets/synthetic-qr.png',
    );
    const prep = await command('administradorA', {
      action: 'prepare-personal-upload',
      requestId: randomUUID(),
      expectedRevision: config.revision,
      declaredFile: { mime: 'image/png', bytes: bytes.length },
    });
    assert.equal(
      (
        await request(
          'administradorA',
          bytes,
          '/storage/v1/object/image-staging/' + prep.transfer.objectKey,
        )
      ).status,
      200,
    );
    const saved = await command('administradorA', {
      action: 'save-personal-photo',
      requestId: randomUUID(),
      expectedRevision: config.revision,
      photoChange: { kind: 'replace', uploadId: prep.uploadId },
    });
    createdRevision = saved.revision;
  }
  const own = await request('administradorA', {
    action: 'read-personal-photo',
  });
  assert.equal(own.status, 200);
  const ownBytes = new Uint8Array(await own.arrayBuffer());
  const gateway = createImageTransfer({
    baseUrl: base,
    publicKey: key,
    getAccessToken: async () => tokens.get('cliente'),
    expectedScope: () => 'client-020',
  });
  const visible = await gateway.read(read);
  assert.equal(visible.state, 'ready');
  assert.equal(digest(visible.bytes), digest(ownBytes));
  checks.push(
    'client context returns exactly the same personal file; no second image',
  );
  const response = await request('cliente', read);
  assert.equal(response.headers.get('Content-Type'), 'image/webp');
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  await response.arrayBuffer();
  await command('cliente', { ...read, barbershopId: randomUUID() }, 404);
  await command(
    'cliente',
    { ...read, barberId: accounts.find((x) => x.role === 'administradorA').id },
    404,
  );
  await command(
    'cliente',
    { ...read, userId: accounts.find((x) => x.role === 'administradorA').id },
    400,
  );
  await command(
    'cliente',
    {
      action: 'save-personal-photo',
      userId: accounts.find((x) => x.role === 'administradorA').id,
      requestId: randomUUID(),
      expectedRevision: '0',
      photoChange: { kind: 'remove', confirmed: true },
    },
    400,
  );
  await command(null, read, 401);
  checks.push(
    'cross-shop, userId substitution, caller identity and unauthenticated requests rejected',
  );
  const unchanged = await request('administradorA', {
    action: 'read-personal-photo',
  });
  assert.equal(
    digest(new Uint8Array(await unchanged.arrayBuffer())),
    digest(ownBytes),
  );
  checks.push('unauthorized attempts preserve owner photo');
  if (createdRevision) {
    await command('administradorA', {
      action: 'save-personal-photo',
      requestId: randomUUID(),
      expectedRevision: createdRevision,
      photoChange: { kind: 'remove', confirmed: true },
    });
    createdRevision = null;
    assert.equal((await request('cliente', read)).status, 204);
    checks.push('owner removal reflected in professional reading');
  }
  const qr = await request('administradorA', {
    action: 'read-yape-qr',
    context: 'administration',
    barbershopId: fixture.shop,
  });
  assert.equal(qr.status, 200);
  assert.equal(qr.headers.get('Content-Type'), 'image/png');
  await qr.arrayBuffer();
  checks.push('QR remains authorized PNG');
  fs.writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify(
      {
        passed: true,
        checks,
        existingPhotoOverwritten: false,
        newPhotoRecord: false,
        realAuthAndStorage: true,
      },
      null,
      2,
    ),
  );
  console.log('020 shared professional photo HTTP passed: ' + out);
} finally {
  if (createdRevision)
    await command('administradorA', {
      action: 'save-personal-photo',
      requestId: randomUUID(),
      expectedRevision: createdRevision,
      photoChange: { kind: 'remove', confirmed: true },
    }).catch(() => {});
  for (const role of tokens.keys())
    await request(role, undefined, '/auth/v1/logout?scope=local').catch(
      () => {},
    );
}
