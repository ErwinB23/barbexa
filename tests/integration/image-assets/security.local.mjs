// Explicit integration operator, never part of the offline quality runner.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
assert.equal(process.argv[2], '--execute=local-synthetic-019');
const base = 'http://127.0.0.1:54421',
  fixture = JSON.parse(
    fs.readFileSync('.artifacts/019-images/integration/fixtures.private.json'),
  );
assert.match(fixture.shop, /^[a-f0-9-]{36}$/i);
const accounts = JSON.parse(
  fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
).accounts;
const key = parseEnv(
  fs.readFileSync('.env.local', 'utf8'),
).EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const actors = Object.fromEntries(accounts.map((a) => [a.role, a]));
for (const role of ['administradorA', 'administradorB'])
  assert.ok(actors[role].email.endsWith('@example.invalid'));
const dir = path.resolve('.artifacts/019-images/security', randomUUID());
fs.mkdirSync(dir, { recursive: true });
const tokens = new Map(),
  checks = [];
function sql(query, write = false) {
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
      input: write
        ? 'begin;' + query + ';commit;'
        : 'begin read only;' + query + ';rollback;',
      encoding: 'utf8',
      windowsHide: true,
    },
  );
  if (r.status !== 0) {
    fs.writeFileSync(path.join(dir, 'sql-error.private.log'), r.stderr);
    throw Error('LOCAL_019_SQL_FAILED');
  }
  return r.stdout.trim();
}
async function request(route, role, body, method = 'POST', extra = {}) {
  const response = await fetch(base + route, {
    method,
    headers: {
      apikey: key,
      ...(role ? { Authorization: 'Bearer ' + tokens.get(role) } : {}),
      'Content-Type': 'application/json',
      ...extra.headers,
    },
    body: method === 'GET' ? undefined : JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  return response;
}
const command = (role, data) =>
  request('/functions/v1/image-command', role, data);
const readCommand = {
  action: 'read-yape-qr',
  context: 'administration',
  barbershopId: fixture.shop,
};
let membership = null;
try {
  assert.equal(
    sql('select count(*) from supabase_migrations.schema_migrations'),
    '28',
  );
  for (const role of ['administradorA', 'administradorB']) {
    const a = actors[role],
      response = await request('/auth/v1/token?grant_type=password', null, {
        email: a.email,
        password: a.password,
      });
    assert.equal(response.status, 200);
    tokens.set(role, (await response.json()).access_token);
  }
  assert.equal((await command(null, readCommand)).status, 401);
  checks.push('JWT required');
  const metadata = JSON.parse(
    sql(
      `select jsonb_build_object('key',a.object_key,'staging',u.source_key) from private.shop_yape_qr q join private.image_assets a on a.id=q.asset_id join private.image_uploads u on u.id=a.upload_id where q.barbershop_id='${fixture.shop}'::uuid`,
    ),
  );
  assert.ok(metadata.key);
  for (const [route, body, method] of [
    ['/storage/v1/object/image-assets/' + metadata.key, null, 'GET'],
    [
      '/storage/v1/object/sign/image-assets/' + metadata.key,
      { expiresIn: 60 },
      'POST',
    ],
    ['/storage/v1/object/image-assets/' + metadata.key, null, 'DELETE'],
    [
      '/storage/v1/object/image-staging/' + metadata.staging,
      { invalid: true },
      'PUT',
    ],
  ]) {
    const response = await request(route, 'administradorA', body, method);
    assert.ok(!response.ok, 'DIRECT_STORAGE_OPERATION_ACCEPTED');
    checks.push('direct Storage ' + method + ' denied');
  }
  const maintenance = await request(
    '/functions/v1/image-command',
    'administradorA',
    { action: 'cleanup' },
    'POST',
    { headers: { 'X-Image-Maintenance': 'local-cleanup' } },
  );
  assert.equal(maintenance.status, 403);
  checks.push('user JWT cannot invoke maintenance');
  const raw = await request('/rest/v1/rpc/image_command', 'administradorA', {
    p_actor_id: actors.administradorA.id,
    p_data: readCommand,
  });
  assert.ok(!raw.ok);
  checks.push('privileged RPC unavailable to user JWT');
  const cfgResponse = await command('administradorA', {
    action: 'get-yape-configuration',
    barbershopId: fixture.shop,
  });
  assert.equal(cfgResponse.status, 200);
  const cfg = await cfgResponse.json();
  // Only the newly created 019 shop receives a temporary secondary administrator.
  assert.equal(
    sql(
      `select count(*) from public.barbershop_memberships where barbershop_id='${fixture.shop}'::uuid and user_id='${actors.administradorB.id}'::uuid`,
    ),
    '0',
    'SECONDARY_FIXTURE_ALREADY_EXISTS_REVIEW',
  );
  membership = randomUUID();
  sql(
    `select private.authority_lock('${fixture.shop}'::uuid);insert into public.barbershop_memberships(id,user_id,barbershop_id,role,status) values('${membership}'::uuid,'${actors.administradorB.id}'::uuid,'${fixture.shop}'::uuid,'administrator','active')`,
    true,
  );
  const make = (tolerance) => ({
    action: 'save-yape-configuration',
    barbershopId: fixture.shop,
    requestId: randomUUID(),
    expectedRevision: cfg.revision,
    settings: {
      noShowToleranceMin: tolerance,
      yapeInstructions: cfg.yapeInstructions,
    },
    qrChange: { kind: 'keep' },
  });
  const responses = await Promise.all([
    command('administradorA', make(11)),
    command('administradorB', make(12)),
  ]);
  assert.deepEqual(
    responses.map((r) => r.status).sort((a, b) => a - b),
    [200, 409],
  );
  checks.push(
    'two authorized administrators: one CAS winner, one revision conflict',
  );
  const current = await command('administradorB', {
    action: 'get-yape-configuration',
    barbershopId: fixture.shop,
  });
  assert.equal(current.status, 200);
  checks.push('temporary secondary administration authorized');
  sql(
    `update public.barbershop_memberships set status='inactive' where id='${membership}'::uuid and barbershop_id='${fixture.shop}'::uuid and user_id='${actors.administradorB.id}'::uuid`,
    true,
  );
  assert.equal(
    (
      await command('administradorB', {
        action: 'get-yape-configuration',
        barbershopId: fixture.shop,
      })
    ).status,
    403,
  );
  checks.push('revoked membership immediately rejected');
  assert.equal((await command('administradorA', readCommand)).status, 200);
  checks.push('winning QR remains readable');
  const result = {
    passed: true,
    checks,
    concurrentStatuses: responses.map((r) => r.status),
    syntheticMembershipRetainedInactive: true,
  };
  fs.writeFileSync(
    path.join(dir, 'result.json'),
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify({ directory: dir, ...result }));
} finally {
  if (membership)
    sql(
      `update public.barbershop_memberships set status='inactive' where id='${membership}'::uuid and barbershop_id='${fixture.shop}'::uuid and user_id='${actors.administradorB.id}'::uuid`,
      true,
    );
  for (const role of tokens.keys())
    try {
      await request('/auth/v1/logout?scope=local', role, {});
    } catch {}
}
