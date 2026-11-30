// Explicit stateful local operator; no browser, Cloud or existing photo overwrite.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createCoreLoader } from '../booking/load-core.mjs';
assert.equal(process.argv[2], '--execute=local-synthetic-020');
const base = 'http://127.0.0.1:54421',
  out = path.resolve('.artifacts/020-personal/integration', randomUUID());
fs.mkdirSync(out, { recursive: true });
const key = parseEnv(
  fs.readFileSync('.env.local', 'utf8'),
).EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const accounts = JSON.parse(
  fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
).accounts;
const tokens = new Map(),
  checks = [];
let uploads = 0,
  saves = 0,
  dropped = false;
const load = createCoreLoader(),
  { createImageTransfer } = load(
    'src/features/image-assets/infrastructure/image-transfer-adapter.ts',
  ),
  { createPersonalPhoto } = load(
    'src/features/image-assets/application/personal-photo.ts',
  );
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
async function control(role, command, status = 200) {
  const r = await request(role, command);
  const body =
    r.status === 204
      ? { state: r.headers.get('X-Image-State') }
      : await r.json();
  assert.equal(r.status, status, body?.error?.code);
  return body;
}
try {
  for (const role of ['administradorA', 'administradorB']) {
    const account = accounts.find((a) => a.role === role);
    assert.ok(account.email.endsWith('@example.invalid'));
    const r = await request(
      role,
      { email: account.email, password: account.password },
      '/auth/v1/token?grant_type=password',
    );
    assert.equal(r.status, 200);
    tokens.set(role, (await r.json()).access_token);
    const existing = await control(role, {
      action: 'get-personal-configuration',
    });
    if (existing.photo !== 'absent') {
      assert.equal(role, 'administradorA');
      assert.equal(
        process.argv[3],
        '--resume-owned-test',
        'EXISTING_PERSONAL_PHOTO_MUST_NOT_BE_OVERWRITTEN',
      );
      assert.match(account.id, /^[a-f0-9-]{36}$/i);
      const inspection = spawnSync(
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
          encoding: 'utf8',
          windowsHide: true,
          input: `begin read only;select jsonb_build_object('sha256',a.input_sha256,'purpose',a.purpose) from private.personal_profile_image p join private.image_assets a on a.id=p.asset_id where p.user_id='${account.id}'::uuid;rollback;`,
        },
      );
      assert.equal(inspection.status, 0);
      const prior = JSON.parse(inspection.stdout.trim());
      assert.equal(prior.purpose, 'personal-avatar');
      assert.equal(
        prior.sha256,
        createHash('sha256')
          .update(
            fs.readFileSync('tests/fixtures/image-assets/synthetic-qr.jpg'),
          )
          .digest('hex'),
        'ONLY_PRIOR_SYNTHETIC_TEST_PHOTO',
      );
      fs.writeFileSync(
        path.join(out, 'resume.private.json'),
        JSON.stringify(prior),
      );
    }
  }
  const gateway = createImageTransfer({
    baseUrl: base,
    publicKey: key,
    getAccessToken: async () => tokens.get('administradorA'),
    expectedScope: () => 'synthetic-A-020',
    fetcher: async (url, init) => {
      if (String(url).includes('/storage/v1/object/image-staging/')) uploads++;
      const cmd = String(url).endsWith('/functions/v1/image-command')
        ? JSON.parse(init.body)
        : null;
      if (cmd?.action === 'save-personal-photo') saves++;
      const response = await fetch(url, init);
      if (cmd?.action === 'save-personal-photo' && !dropped) {
        assert.equal(response.status, 200);
        await response.arrayBuffer();
        dropped = true;
        throw Error('CONTROLLED_LOST_COMMIT_RESPONSE');
      }
      return response;
    },
  });
  const app = createPersonalPhoto(gateway, () => randomUUID());
  const initial = await app.read();
  const bytes = fs.readFileSync('tests/fixtures/image-assets/synthetic-qr.jpg');
  const first = await app.save(initial.revision, {
    kind: 'replace',
    image: { declaration: { mime: 'image/jpeg', bytes: bytes.length }, bytes },
  });
  assert.equal(first.photo, 'ready');
  assert.equal(uploads, 1);
  assert.equal(saves, 1);
  assert.equal(dropped, true);
  checks.push(
    'real save and authorized receipt recover lost response without another write/upload',
  );
  const image = await gateway.read({ action: 'read-personal-photo' });
  assert.equal(String.fromCharCode(...image.bytes.subarray(8, 12)), 'WEBP');
  checks.push('private persisted canonical WebP readable');
  assert.equal(
    (await control('administradorB', { action: 'read-personal-photo' }, 204))
      .state,
    'absent',
  );
  await control(
    'administradorB',
    {
      action: 'read-personal-photo',
      userId: accounts.find((a) => a.role === 'administradorA').id,
    },
    400,
  );
  checks.push('other account and forged owner rejected');
  const prep = await control('administradorA', {
    action: 'prepare-personal-upload',
    requestId: randomUUID(),
    expectedRevision: first.revision,
    declaredFile: { mime: 'image/png', bytes: 3 },
  });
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
  await control(
    'administradorB',
    { action: 'get-upload-state', uploadId: prep.uploadId },
    404,
  );
  await control(
    'administradorA',
    {
      action: 'save-personal-photo',
      requestId: randomUUID(),
      expectedRevision: first.revision,
      photoChange: { kind: 'replace', uploadId: prep.uploadId },
    },
    415,
  );
  assert.deepEqual(await app.read(), first);
  checks.push(
    'invalid file preserves previous photo and foreign intent denied',
  );
  const replacement = fs.readFileSync(
    'tests/fixtures/image-assets/synthetic-qr.png',
  );
  const second = await app.save(first.revision, {
    kind: 'replace',
    image: {
      declaration: { mime: 'image/png', bytes: replacement.length },
      bytes: replacement,
    },
  });
  assert.equal(second.photo, 'ready');
  assert.equal(BigInt(second.revision), BigInt(first.revision) + 1n);
  checks.push('replacement advances revision');
  const removed = await app.save(second.revision, {
    kind: 'remove',
    confirmed: true,
  });
  assert.equal(removed.photo, 'absent');
  assert.equal(
    (await gateway.read({ action: 'read-personal-photo' })).bytes,
    null,
  );
  checks.push('explicit removal persists; initials fallback may be shown');
  fs.writeFileSync(
    path.join(out, 'result.json'),
    JSON.stringify(
      {
        passed: true,
        checks,
        uploads,
        saves,
        controlledLostResponse: dropped,
        realBackend: true,
        manualAcceptance: false,
      },
      null,
      2,
    ),
  );
  console.log('020 HTTP/Auth/Storage integration passed: ' + out);
} finally {
  for (const role of tokens.keys())
    await request(role, undefined, '/auth/v1/logout?scope=local').catch(
      () => {},
    );
}
