import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coordinates,
  directions,
  locationView,
  LocationError,
} from '../../../src/features/shop-location/domain/location';
import {
  createLocationEditor,
  type LocationGateway,
} from '../../../src/features/shop-location/application/location';
test('location requires a finite pair and creates a destination without client origin', () => {
  assert.deepEqual(coordinates(0, 0), { latitude: 0, longitude: 0 });
  assert.equal(coordinates(null, null), null);
  for (const pair of [
    [null, 1],
    [2, null],
    [NaN, 2],
    [Infinity, 0],
    [91, 0],
    [0, 181],
    [-91, 0],
    [0, -181],
  ])
    assert.throws(() =>
      coordinates(...(pair as [number | null, number | null])),
    );
  assert.equal(
    directions({ latitude: -12.1, longitude: -77.2 }),
    'https://www.google.com/maps/dir/?api=1&destination=-12.1%2C-77.2',
  );
});
const shop = '11111111-1111-4111-8111-111111111111';
const empty = { point: null, revision: 0, address: 'Dirección vigente' };
function fixture() {
  let scope: string | null = 'a',
    data =
      empty as import('../../../src/features/shop-location/domain/location').LocationView;
  const calls: unknown[] = [];
  const gateway: LocationGateway = {
    scope: () => scope,
    read: async () => data,
    save: async (_s, p, r, q) => {
      calls.push({ p, r, q });
      data = { ...data, point: p, revision: r + 1 };
      return { revision: r + 1 };
    },
    receipt: async () => ({ state: 'not-found' }),
  };
  const app = createLocationEditor(gateway, shop, () => shop);
  return { app, gateway, calls, scope: (s: string | null) => (scope = s) };
}
test('location projection rejects malformed provider values', () => {
  assert.deepEqual(locationView(empty), empty);
  assert.equal(
    locationView({ ...empty, point: { latitude: 2, longitude: 3 } }).point
      ?.latitude,
    2,
  );
  for (const raw of [
    null,
    {},
    [],
    { ...empty, address: 3 },
    { ...empty, revision: -1 },
    { ...empty, revision: 1.5 },
    { ...empty, point: {} },
    { ...empty, point: undefined },
  ])
    assert.throws(() => locationView(raw));
});
test('editor persists, replaces, cancels and removes only a confirmed proposal', async () => {
  const f = fixture();
  let count = 0;
  const stop = f.app.subscribe(() => count++);
  await f.app.save();
  await f.app.read();
  f.app.select({ latitude: 1, longitude: 2 });
  assert.equal(f.calls.length, 0);
  f.app.cancel();
  assert.equal(f.app.getSnapshot().draft, null);
  f.app.select({ latitude: 1, longitude: 2 });
  await f.app.save();
  assert.equal(f.app.getSnapshot().data?.point?.latitude, 1);
  f.app.select(null);
  await f.app.save();
  assert.equal(f.app.getSnapshot().data?.point, null);
  assert.ok(count > 4);
  stop();
});
test('lost location responses share one flight and recover receipts without another save', async () => {
  const f = fixture();
  await f.app.read();
  let resolve: (v: { revision: number }) => void = () => {};
  f.gateway.save = () => new Promise((r) => (resolve = r));
  f.app.select({ latitude: 1, longitude: 2 });
  const a = f.app.save(),
    b = f.app.save();
  await Promise.resolve();
  f.app.select(null);
  f.app.cancel();
  assert.notEqual(f.app.getSnapshot().draft, null);
  resolve({ revision: 1 });
  await Promise.all([a, b]);
  f.gateway.save = async () => {
    throw Error('LOST');
  };
  f.gateway.receipt = async () => ({ state: 'committed', revision: 1 });
  f.app.select(null);
  await f.app.save();
  assert.equal(f.app.getSnapshot().uncertain, false);
});
test('uncertain result retains exact intent for retry and terminal conflict reloads current point', async () => {
  const f = fixture();
  await f.app.read();
  f.app.select({ latitude: 1, longitude: 2 });
  f.gateway.save = async () => {
    throw Error('OFFLINE');
  };
  await f.app.save();
  assert.equal(f.app.getSnapshot().uncertain, true);
  f.app.select(null);
  assert.notEqual(f.app.getSnapshot().draft, null);
  f.gateway.save = async () => ({ revision: 1 });
  await f.app.save();
  assert.equal(f.app.getSnapshot().uncertain, false);
  f.app.select(null);
  f.gateway.save = async () => {
    throw new LocationError('LOCATION_CHANGED');
  };
  await f.app.save();
  assert.equal(f.app.getSnapshot().error, 'LOCATION_CHANGED');
  f.gateway.save = async () => {
    throw new LocationError('FORBIDDEN');
  };
  await f.app.save();
  assert.equal(f.app.getSnapshot().error, 'FORBIDDEN');
  f.gateway.save = async () => ({ revision: 99 });
  await f.app.save();
  assert.equal(f.app.getSnapshot().uncertain, true);
});
test('location editor ignores old session reads, writes and read failures', async () => {
  const f = fixture();
  const callbacks: ((v: typeof empty) => void)[] = [];
  f.gateway.read = () => new Promise((r) => callbacks.push(r));
  const a = f.app.read();
  f.scope('b');
  const b = f.app.read();
  callbacks[1](empty);
  await b;
  callbacks[0](empty);
  await a;
  let resolve: (v: { revision: number }) => void = () => {};
  f.gateway.save = () => new Promise((r) => (resolve = r));
  f.app.select(null);
  const save = f.app.save();
  await Promise.resolve();
  f.scope(null);
  resolve({ revision: 1 });
  await save;
  f.app.invalidate();
  assert.equal(f.app.getSnapshot().phase, 'idle');
  await assert.rejects(f.app.read());
  assert.throws(() => f.app.select(null));
  f.scope('c');
  f.gateway.read = async () => {
    throw Error('NETWORK');
  };
  await f.app.read();
  assert.equal(f.app.getSnapshot().phase, 'error');
  let reject: (e: Error) => void = () => {};
  f.gateway.read = () => new Promise((_r, j) => (reject = j));
  const stale = f.app.read();
  f.app.invalidate();
  reject(Error('LATE'));
  await stale;
  assert.equal(f.app.getSnapshot().phase, 'idle');
});
