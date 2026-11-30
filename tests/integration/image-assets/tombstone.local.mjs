// Explicit fault injection: one new synthetic staging key, never a current QR.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
assert.equal(process.argv[2], '--execute=local-synthetic-019');
const base = 'http://127.0.0.1:54421';
const env = parseEnv(
  fs.readFileSync('.artifacts/019-images/runtime/runtime.env.private', 'utf8'),
);
assert.equal(env.SUPABASE_URL, 'http://kong:8000');
assert.ok(env.SUPABASE_SERVICE_ROLE_KEY);
const fixture = JSON.parse(
  fs.readFileSync('.artifacts/019-images/integration/fixtures.private.json'),
);
assert.match(fixture.shop, /^[a-f0-9-]{36}$/i);
const directory = path.resolve('.artifacts/019-images/tombstone', randomUUID());
fs.mkdirSync(directory, { recursive: true });
const account = JSON.parse(
  fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
).accounts.find((a) => a.role === 'administradorA');
assert.ok(account.email.endsWith('@example.invalid'));
function sql(query, write = false) {
  const result = spawnSync(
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
      input:
        (write ? 'begin;' : 'begin read only;') +
        query +
        (write ? ';commit;' : ';rollback;'),
      encoding: 'utf8',
      windowsHide: true,
    },
  );
  fs.appendFileSync(path.join(directory, 'sql.private.log'), result.stderr);
  assert.equal(result.status, 0, 'OWN_SYNTHETIC_SQL_FAILED');
  return result.stdout.trim();
}
let token;
async function request(route, body, privileged = false, method = 'POST') {
  assert.ok(
    route.startsWith('/auth/v1/') ||
      route.startsWith('/storage/v1/') ||
      route === '/functions/v1/image-command',
  );
  return fetch(base + route, {
    method,
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      ...(privileged || token
        ? {
            Authorization:
              'Bearer ' + (privileged ? env.SUPABASE_SERVICE_ROLE_KEY : token),
          }
        : {}),
      'Content-Type':
        body instanceof Uint8Array ? 'image/png' : 'application/json',
      'x-upsert': 'false',
    },
    body:
      body instanceof Uint8Array
        ? body
        : body === undefined
          ? undefined
          : JSON.stringify(body),
  });
}
const currentQuery = `select jsonb_build_object('asset',q.asset_id,'revision',q.revision,'sha256',a.output_sha256,'state',a.state) from private.shop_yape_qr q join private.image_assets a on a.id=q.asset_id where q.barbershop_id='${fixture.shop}'::uuid`;
const previous = JSON.parse(sql(currentQuery));
assert.equal(previous.state, 'ready');
try {
  const login = await request('/auth/v1/token?grant_type=password', {
    email: account.email,
    password: account.password,
  });
  assert.equal(login.status, 200);
  token = (await login.json()).access_token;
  const configResponse = await request('/functions/v1/image-command', {
    action: 'get-yape-configuration',
    barbershopId: fixture.shop,
  });
  assert.equal(configResponse.status, 200);
  const config = await configResponse.json();
  const bytes = fs.readFileSync('tests/fixtures/image-assets/synthetic-qr.png');
  const preparedResponse = await request('/functions/v1/image-command', {
    action: 'prepare-upload',
    barbershopId: fixture.shop,
    requestId: randomUUID(),
    expectedRevision: config.revision,
    proposedSettings: {
      noShowToleranceMin: config.noShowToleranceMin,
      yapeInstructions: config.yapeInstructions,
    },
    declaredFile: { mime: 'image/png', bytes: bytes.length },
  });
  assert.equal(preparedResponse.status, 200);
  const prepared = await preparedResponse.json();
  assert.match(prepared.uploadId, /^[a-f0-9-]{36}$/i);
  assert.ok(prepared.transfer.objectKey.startsWith(fixture.shop + '/'));
  fs.writeFileSync(
    path.join(directory, 'fixture.private.json'),
    JSON.stringify(
      {
        shop: fixture.shop,
        uploadId: prepared.uploadId,
        objectKey: prepared.transfer.objectKey,
      },
      null,
      2,
    ),
  );
  const ownPredicate = `upload_id='${prepared.uploadId}'::uuid and bucket='image-staging'`;
  const count = sql(
    `update private.image_uploads set expires_at=clock_timestamp()-interval '1 second' where id='${prepared.uploadId}'::uuid and barbershop_id='${fixture.shop}'::uuid and state='prepared'; update private.image_cleanup_jobs set not_before=clock_timestamp()-interval '2 days' where ${ownPredicate}; select count(*) from private.image_cleanup_jobs where ${ownPredicate}`,
    true,
  );
  assert.equal(count, '1');
  function cleanup(cycle) {
    const result = spawnSync(
      process.execPath,
      ['scripts/image-cleanup-local.mjs', '--once'],
      { encoding: 'utf8', windowsHide: true },
    );
    fs.writeFileSync(
      path.join(directory, `cycle-${cycle}.log`),
      result.stdout + result.stderr,
    );
    assert.equal(result.status, 0);
    assert.equal(
      sql(`select state from private.image_cleanup_jobs where ${ownPredicate}`),
      'tombstone',
    );
  }
  cleanup(1); // Actual idempotent DELETE of a missing object; tombstone is retained.
  const objectRoute =
    '/storage/v1/object/image-staging/' + prepared.transfer.objectKey;
  const denied = await request(objectRoute, bytes);
  assert.equal(denied.ok, false, 'EXPIRED_UPLOAD_MUST_NOT_BE_REOPENED_BY_USER');
  // Simulate physical late arrival with a privileged test-only PUT. No claim that
  // a user can bypass RLS or that a real network request remained in flight.
  const arrival = await request(objectRoute, bytes, true);
  assert.equal(arrival.status, 200, 'CONTROLLED_LATE_OBJECT_REQUIRED');
  const present = await request(objectRoute, undefined, true, 'GET');
  assert.equal(present.status, 200);
  assert.deepEqual(
    new Uint8Array(await present.arrayBuffer()),
    new Uint8Array(bytes),
  );
  sql(
    `update private.image_cleanup_jobs set not_before=clock_timestamp()-interval '2 days' where ${ownPredicate} and state='tombstone'`,
    true,
  );
  cleanup(2);
  const absent = await request(objectRoute, undefined, true, 'GET');
  assert.equal(absent.ok, false);
  assert.equal((await absent.json()).statusCode, '404');
  assert.deepEqual(
    JSON.parse(sql(currentQuery)),
    previous,
    'CURRENT_QR_MUST_BE_PRESERVED',
  );
  fs.writeFileSync(
    path.join(directory, 'result.json'),
    JSON.stringify(
      {
        passed: true,
        cycles: 2,
        initialDeleteMissing: true,
        expiredUserUploadDenied: denied.status,
        controlledLateArrival: true,
        realReDelete: true,
        tombstonePreserved: true,
        currentQrUnchanged: true,
        timing:
          'Only the new fixture expires_at/not_before are advanced; product grace periods unchanged',
        limitations:
          'Physical reappearance simulated by privileged test upload, not a real delayed request',
      },
      null,
      2,
    ),
  );
  console.log('019: tombstone y reborrado real aprobados; ' + directory);
} finally {
  if (token) await request('/auth/v1/logout?scope=local', undefined);
}
