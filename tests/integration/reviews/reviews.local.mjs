// Explicit local synthetic operator. No original rows or opinions are overwritten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { parseEnv } from 'node:util';
import { spawnSync } from 'node:child_process';
import { createCoreLoader } from '../booking/load-core.mjs';
assert.equal(process.argv[2], '--execute=local-synthetic-024');
const base = 'http://127.0.0.1:54421',
  db = 'supabase_db_app-barberia-002-local',
  out = path.resolve('.artifacts/024-reviews/http', randomUUID());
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
const draftShop = JSON.parse(
  fs.readFileSync(
    '.artifacts/021-visual-identity/http/a4c53b94-997b-49ad-ac1e-08074418d0e1/fixture.private.json',
  ),
).shop;
const tokens = new Map(),
  requests = [],
  created = [],
  reviews = [],
  checks = [];
const load = createCoreLoader(),
  { createReviewsHttp } = load(
    'src/features/reviews/infrastructure/reviews-http.ts',
  ),
  { createReviews } = load('src/features/reviews/application/reviews.ts');
const uuid = (v) => {
  assert.match(v, /^[a-f0-9-]{36}$/i);
  return v;
};
uuid(shop);
function sql(query, write = false) {
  const r = spawnSync(
    'docker',
    [
      'exec',
      '-i',
      db,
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
        ';' +
        (write ? 'commit;' : 'rollback;'),
      encoding: 'utf8',
      windowsHide: true,
      maxBuffer: 16e6,
    },
  );
  fs.appendFileSync(out + '/sql.private.log', r.stderr ?? '');
  assert.equal(r.status, 0, 'LOCAL_SQL_FAILED');
  return r.stdout.trim();
}
async function request(role, name, body = {}) {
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
async function rpc(role, name, body = {}) {
  const r = await request(role, name, body);
  assert.equal(r.status, 200, 'RPC_FAILED:' + name);
  return r.json();
}
const read = (role) =>
  rpc(role, 'get_shop_reviews', { p_barbershop_id: shop, p_cursor: null });
function body(rating, comment, revision) {
  const id = randomUUID();
  requests.push(id);
  return {
    p_barbershop_id: shop,
    p_rating: rating,
    p_comment: comment,
    p_expected_revision: revision,
    p_request_id: id,
  };
}
async function login(role) {
  const a = accounts.find((x) => x.role === role);
  assert.ok(a.email.endsWith('@example.invalid'));
  uuid(a.id);
  const r = await fetch(base + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    redirect: 'error',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: a.email, password: a.password }),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(r.status, 200, 'SYNTHETIC_AUTH_FAILED');
  tokens.set(role, (await r.json()).access_token);
}
function ensureProof(role, index) {
  const account = accounts.find((x) => x.role === role);
  const existing = sql(
    `select exists(select 1 from public.reservations r join private.booking_care c on c.reservation_id=r.id where r.client_user_id='${account.id}' and r.barbershop_id='${shop}' and r.state='confirmed' and c.attendance='completed')`,
  );
  if (existing === 't') return;
  const id = randomUUID(),
    request = randomUUID();
  created.push({ id, request });
  sql(
    `insert into public.reservations(id,barbershop_id,client_user_id,barber_id,barber_user_id,request_id,fingerprint,state,starts_at,ends_at,occupied_until,duration_min,buffer_min,total_amount,shop_name_snapshot,barber_name_snapshot,client_display_name_snapshot,policy_snapshot)
 select '${id}',barbershop_id,'${account.id}',barber_id,barber_user_id,'${request}',repeat('a',64),'confirmed',t.at_time,t.at_time+make_interval(mins=>duration_min),t.at_time+make_interval(mins=>duration_min+buffer_min),duration_min,buffer_min,total_amount,shop_name_snapshot,barber_name_snapshot,'Cliente sintético 024',policy_snapshot from public.reservations r cross join(select timestamptz '2000-01-01 10:00:00Z'+make_interval(days=>${index}) as at_time)t where r.barbershop_id='${shop}' order by r.created_at limit 1;
 insert into public.reservation_items(reservation_id,barbershop_id,service_id,name_snapshot,description_snapshot,price_snapshot,duration_min) select '${id}',barbershop_id,service_id,name_snapshot,description_snapshot,price_snapshot,duration_min from public.reservation_items where reservation_id=(select id from public.reservations where barbershop_id='${shop}' and id<>'${id}' order by created_at limit 1);
 insert into private.booking_care(reservation_id,barbershop_id,attendance,no_show_tolerance_min,method,payment_status,amount_minor)select id,barbershop_id,'completed',10,'cash','pending',(total_amount*100)::bigint from public.reservations where id='${id}';`,
    true,
  );
  assert.equal(
    sql(
      `select count(*) from private.booking_care where reservation_id='${id}'`,
    ),
    '1',
    'SYNTHETIC_PROOF_REQUIRED',
  );
}
let passed = false;
try {
  for (const role of ['cliente', 'administradorB']) {
    await login(role);
    const initial = await read(role);
    assert.equal(initial.own, null, 'NEVER_OVERWRITE_EXISTING_REVIEW');
  }
  const baseline = JSON.parse(
    sql(
      `select jsonb_build_object('count',count(*),'sum',coalesce(sum(rating),0))from private.shop_reviews where barbershop_id='${shop}'`,
    ),
  );
  const mean = (sum, n) =>
    Math.round(((baseline.sum + sum) / (baseline.count + n)) * 100) / 100;
  // No completed attendance is fabricated in an original row; new fixture rows only if needed.
  ensureProof('cliente', 1);
  ensureProof('administradorB', 2);
  const a = body(5, 'Prueba sintética 024: excelente atención.', 0);
  const results = await Promise.all([
    rpc('cliente', 'save_own_shop_review', a),
    rpc('cliente', 'save_own_shop_review', a),
  ]);
  assert.ok(results.every((x) => x.revision === 1));
  let value = await read('cliente');
  reviews.push({
    user: accounts.find((x) => x.role === 'cliente').id,
    revision: 1,
  });
  assert.equal(value.count, baseline.count + 1);
  assert.equal(value.average, mean(5, 1));
  assert.equal(value.own.revision, 1);
  await login('cliente');
  assert.equal((await read('cliente')).own.revision, 1);
  checks.push('create-concurrent-idempotent-and-new-session-persistence');
  const b = body(3, 'Prueba sintética 024: servicio correcto.', 0);
  await rpc('administradorB', 'save_own_shop_review', b);
  reviews.push({
    user: accounts.find((x) => x.role === 'administradorB').id,
    revision: 1,
  });
  value = await read('cliente');
  assert.equal(value.count, baseline.count + 2);
  assert.equal(value.average, mean(8, 2));
  for (const row of value.items) {
    assert.deepEqual(
      Object.keys(row).sort(),
      ['id', 'rating', 'comment', 'author', 'mine', 'updatedAt'].sort(),
    );
    assert.match(row.author, /^Cliente .\.$/u);
  }
  checks.push('real-average-count-and-safe-author-projection');
  assert.equal(
    (
      await rpc('administradorB', 'get_own_shop_review_operation', {
        p_request_id: a.p_request_id,
      })
    ).state,
    'not-found',
  );
  const forged = await request('administradorB', 'save_own_shop_review', {
    ...body(1, 'No permitido', 1),
    p_user_id: reviews[0].user,
  });
  assert.equal(forged.status, 404);
  assert.equal((await read('cliente')).own.rating, 5);
  const anonymous = await request('anonymous', 'get_shop_reviews', {
    p_barbershop_id: shop,
  });
  assert.equal(anonymous.status, 401);
  const draft = await request('cliente', 'get_shop_reviews', {
    p_barbershop_id: draftShop,
  });
  assert.equal(draft.status, 404);
  checks.push(
    'cross-account-forged-identity-receipt-anonymous-and-draft-denied',
  );
  for (const rating of [0, 6, 4.5, null]) {
    const r = await request(
      'cliente',
      'save_own_shop_review',
      body(rating, 'Inválida', 1),
    );
    assert.equal(r.status, 400);
  }
  for (const comment of ['', '\n\t ', 'a'.repeat(1001)]) {
    const r = await request(
      'cliente',
      'save_own_shop_review',
      body(4, comment, 1),
    );
    assert.equal(r.status, 400);
  }
  checks.push('server-rating-and-comment-validation');
  await rpc(
    'cliente',
    'save_own_shop_review',
    body(4, 'Prueba sintética 024: reseña actualizada.', 1),
  );
  reviews[0].revision = 2;
  const stale = await request(
    'cliente',
    'save_own_shop_review',
    body(1, 'Edición obsoleta', 1),
  );
  assert.equal(stale.status, 409);
  assert.equal((await stale.json()).message, 'REVIEW_CHANGED');
  await rpc('cliente', 'save_own_shop_review', a);
  assert.equal((await read('cliente')).own.revision, 2);
  checks.push('edit-cas-and-old-receipt-no-overwrite');
  let dropped = false,
    writes = 0;
  const gateway = createReviewsHttp({
    baseUrl: base,
    publicKey: key,
    getAccessToken: async () => tokens.get('cliente'),
    scope: () => 'synthetic-024',
    fetcher: async (url, init) => {
      const response = await fetch(url, init);
      if (url.endsWith('/save_own_shop_review')) {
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
  const app = createReviews({
    shop,
    gateway,
    scope: () => 'synthetic-024',
    id: () => {
      const id = randomUUID();
      requests.push(id);
      return id;
    },
  });
  await app.read();
  app.edit(5, 'Prueba sintética 024: respuesta recuperada.');
  await app.save();
  reviews[0].revision = 3;
  assert.equal(writes, 1);
  assert.equal(app.getSnapshot().uncertain, false);
  assert.equal(app.getSnapshot().data.own.revision, 3);
  assert.equal(app.getSnapshot().data.average, mean(8, 2));
  assert.equal(app.getSnapshot().data.count, baseline.count + 2);
  checks.push('lost-response-recovery-without-duplicate');
  passed = true;
} finally {
  // Deletion is limited to the exact synthetic review revisions and request IDs created here.
  for (const row of reviews) {
    uuid(row.user);
    sql(
      `delete from private.shop_reviews where user_id='${row.user}' and barbershop_id='${shop}' and revision<=${row.revision} and comment like 'Prueba sintética 024:%'`,
      true,
    );
  }
  if (requests.length)
    sql(
      `delete from private.shop_review_operations where request_id in(${requests.map((id) => "'" + uuid(id) + "'").join(',')})`,
      true,
    );
  for (const row of created) {
    sql(
      `delete from private.booking_care where reservation_id='${row.id}';delete from public.reservation_items where reservation_id='${row.id}';delete from public.reservations where id='${row.id}' and request_id='${row.request}'`,
      true,
    );
  }
  fs.writeFileSync(
    out + '/result.json',
    JSON.stringify(
      {
        passed,
        checks,
        syntheticProofsCreatedAndRemoved: created.length,
        syntheticReviewsRemoved: reviews.length,
        originalDataPreserved: true,
        localOnly: true,
      },
      null,
      2,
    ),
  );
}
console.log(
  JSON.stringify({
    passed,
    checks: checks.length,
    evidence: path.relative(process.cwd(), out),
  }),
);
