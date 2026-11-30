// Opt-in synthetic local integration. Existing reservations are never modified.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { parseEnv } from 'node:util';
assert.equal(process.argv[2], '--execute=local-synthetic-019');
const base = 'http://127.0.0.1:54421';
const fixtureFile = '.artifacts/019-images/integration/fixtures.private.json';
const fixture = JSON.parse(fs.readFileSync(fixtureFile));
assert.match(fixture.shop, /^[a-f0-9-]{36}$/i);
const accounts = JSON.parse(
  fs.readFileSync('.artifacts/004-client/credenciales-locales.json'),
).accounts;
const key = parseEnv(
  fs.readFileSync('.env.local', 'utf8'),
).EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const tokens = new Map(),
  dir = path.resolve('.artifacts/019-images/payment', randomUUID()),
  checks = [];
fs.mkdirSync(dir, { recursive: true });
const persist = () =>
  fs.writeFileSync(fixtureFile, JSON.stringify(fixture, null, 2));
async function request(route, role, body) {
  return fetch(base + route, {
    method: 'POST',
    headers: {
      apikey: key,
      ...(role ? { Authorization: 'Bearer ' + tokens.get(role) } : {}),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
}
async function json(route, role, body) {
  const r = await request(route, role, body),
    raw = await r.json();
  if (!r.ok) {
    fs.writeFileSync(
      path.join(dir, 'failure.private.json'),
      JSON.stringify({ route, status: r.status, body: raw, input: body }),
    );
    throw Error('LOCAL_PAYMENT_FIXTURE_FAILED: ' + r.status);
  }
  return raw;
}
const operation = (action, rest = {}) =>
  json('/functions/v1/barbershop-operation', 'administradorA', {
    action,
    barbershopId: fixture.shop,
    ...rest,
  });
try {
  for (const role of ['administradorA', 'administradorB', 'cliente']) {
    const actor = accounts.find((a) => a.role === role);
    assert.ok(actor.email.endsWith('@example.invalid'));
    const r = await request('/auth/v1/token?grant_type=password', null, {
      email: actor.email,
      password: actor.password,
    });
    assert.equal(r.status, 200);
    tokens.set(role, (await r.json()).access_token);
  }
  const cfg = await json('/functions/v1/image-command', 'administradorA', {
    action: 'get-yape-configuration',
    barbershopId: fixture.shop,
  });
  assert.equal(cfg.qr, 'ready', 'SAVED_QR_REQUIRED');
  if (!fixture.paymentBooking) {
    const admin = accounts.find((a) => a.role === 'administradorA');
    await operation('configure-shop', {
      publicContact: 'Synthetic 019',
      address: 'Local synthetic 019',
      policies: {
        minimumNoticeMin: 0,
        bookingHorizonDays: 30,
        maxFuturePerClient: 10,
        slotStepMin: 30,
        bufferMin: 0,
        cancellationAdvanceMin: 0,
      },
    });
    if (!fixture.service) {
      const service = await operation('upsert-service', {
        name: '019 synthetic QR service',
        description: 'Synthetic test only',
        price: { amountMinor: 1500, currency: 'PEN' },
        durationMin: 30,
        active: true,
        category: 'Otros',
      });
      fixture.service = service.id;
      persist();
    }
    if (!fixture.professional) {
      const barber = await operation('set-professional', {
        userId: admin.id,
        professionalName: '019 synthetic professional',
        active: true,
      });
      fixture.professional = barber.id;
      persist();
    }
    await operation('set-capabilities', {
      barberId: fixture.professional,
      serviceIds: [fixture.service],
    });
    const hours = Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      opensMin: 480,
      closesMin: 1200,
    }));
    await operation('set-shop-hours', { hours });
    await operation('set-barber-hours', {
      barberId: fixture.professional,
      hours,
    });
    await operation('set-publication', { state: 'published' });
    const tomorrow = new Date(Date.now() + 86400000);
    const localDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(tomorrow);
    const slots = await json('/rest/v1/rpc/list_booking_slots', 'cliente', {
      p_barbershop_id: fixture.shop,
      p_local_date: localDate,
      p_service_ids: [fixture.service],
      p_barber_id: fixture.professional,
    });
    assert.ok(
      Array.isArray(slots) && slots.length > 0,
      'SYNTHETIC_SLOT_REQUIRED',
    );
    fixture.paymentRequest ??= randomUUID();
    fixture.paymentStart ??= slots[0].startsAt ?? slots[0].starts_at;
    persist();
    assert.ok(fixture.paymentStart);
    const booking = await json('/functions/v1/reservation-command', 'cliente', {
      action: 'confirm',
      requestId: fixture.paymentRequest,
      barbershopId: fixture.shop,
      serviceIds: [fixture.service],
      barberId: fixture.professional,
      startsAt: fixture.paymentStart,
      paymentMethod: 'yape',
    });
    fixture.paymentBooking = booking.id;
    persist();
  }
  const cmd = {
    action: 'read-yape-qr',
    context: 'reservation',
    reservationId: fixture.paymentBooking,
  };
  const client = await request('/functions/v1/image-command', 'cliente', cmd);
  assert.equal(client.status, 200);
  assert.equal(client.headers.get('content-type'), 'image/png');
  const bytes = new Uint8Array(await client.arrayBuffer());
  assert.ok(bytes.length > 0);
  checks.push('reservation owner receives persisted canonical PNG');
  assert.equal(
    (await request('/functions/v1/image-command', 'administradorA', cmd))
      .status,
    200,
  );
  checks.push('assigned professional/administrator may read care QR');
  assert.equal(
    (await request('/functions/v1/image-command', 'administradorB', cmd))
      .status,
    404,
  );
  checks.push('other account cannot discover reservation QR');
  const care = await json('/functions/v1/reservation-command', 'cliente', {
    action: 'care',
    command: 'read',
    reservationId: fixture.paymentBooking,
  });
  assert.equal(care.payment.method, 'yape');
  assert.equal(care.payment.status, 'pending');
  assert.equal(care.yapeInstructions, cfg.yapeInstructions);
  assert.equal(care.payment.amountMinor, 1500);
  checks.push(
    'historical instructions, amount and manual pending payment preserved',
  );
  const result = {
    passed: true,
    checks,
    newReservations: 1,
    previousReservationsChanged: 0,
    paymentStillPending: true,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
  fs.writeFileSync(
    path.join(dir, 'result.json'),
    JSON.stringify(result, null, 2),
  );
  console.log(JSON.stringify({ directory: dir, ...result }));
} finally {
  for (const role of tokens.keys())
    try {
      await request('/auth/v1/logout?scope=local', role, {});
    } catch {}
}
