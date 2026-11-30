import test from 'node:test';
import assert from 'node:assert/strict';
import { createFavorites } from '../../../src/features/favorites/application/favorites';
import {
  FavoriteError,
  favoriteId,
  favoriteShops,
} from '../../../src/features/favorites/domain/favorites';
const shop = '11111111-1111-4111-8111-111111111111';
const item = {
  barbershopId: shop,
  name: 'Sintética',
  address: 'Dirección',
  publicContact: 'Contacto',
  publicationState: 'published' as const,
};
test('favorites share one mutation for repeated taps and recover a committed receipt', async () => {
  let writes = 0;
  const app = createFavorites({
    scope: () => 'user:1',
    id: () => shop,
    gateway: {
      list: async () => [item],
      set: async () => {
        writes++;
        throw Error('DEPENDENCY_UNAVAILABLE');
      },
      receipt: async () => ({ state: 'committed', saved: false }),
    },
  });
  await app.read();
  assert.equal(app.getSnapshot().shops.length, 1);
  const first = app.toggle(item),
    second = app.toggle(item);
  await Promise.all([first, second]);
  assert.equal(writes, 1);
  assert.equal(app.getSnapshot().shops.length, 0);
  assert.equal(app.getSnapshot().pending.length, 0);
});

test('favorites validate IDs and current catalog projections', () => {
  assert.equal(favoriteId(shop), shop);
  assert.deepEqual(favoriteShops([item]), [item]);
  assert.throws(() => favoriteId('bad'));
  for (const raw of [
    null,
    {},
    [null],
    [{}],
    [{ ...item, name: '' }],
    [{ ...item, address: null }],
    [{ ...item, publicContact: null }],
    [{ ...item, publicationState: 'draft' }],
    [item, item],
  ])
    assert.throws(() => favoriteShops(raw));
});
test('favorite add/remove are optimistic, observable, terminal failures roll back and reloads synchronize', async () => {
  let persisted = false,
    fail = false,
    changed = 0;
  const app = createFavorites({
    scope: () => 'a',
    id: () => shop,
    gateway: {
      list: async () => (persisted ? [item] : []),
      set: async (_shop, saved) => {
        if (fail) throw new FavoriteError('NOT_AVAILABLE');
        persisted = saved;
        return { saved };
      },
      receipt: async () => ({ state: 'not-found' }),
    },
  });
  const stop = app.subscribe(() => {
    changed++;
  });
  await app.read();
  const adding = app.toggle(item);
  assert.equal(app.getSnapshot().shops.length, 1);
  await adding;
  await app.read();
  assert.equal(app.getSnapshot().shops.length, 1);
  fail = true;
  await app.toggle(item);
  assert.equal(app.getSnapshot().shops.length, 1);
  assert.equal(app.getSnapshot().errors[shop], 'NOT_AVAILABLE');
  fail = false;
  await app.toggle(item);
  assert.equal(app.getSnapshot().shops.length, 0);
  assert.ok(changed > 3);
  stop();
});
test('unresolved writes keep exact request for explicit retry and a read cannot erase the pending intent', async () => {
  const requests: string[] = [];
  let resolveWrite: (value: { saved: boolean }) => void = () => {};
  let failing = true;
  const app = createFavorites({
    scope: () => 'a',
    id: () => shop,
    gateway: {
      list: async () => [],
      set: (_shop, _saved, request) => {
        requests.push(request);
        return failing
          ? Promise.reject(Error('NETWORK'))
          : new Promise((resolve) => {
              resolveWrite = resolve;
            });
      },
      receipt: async () => ({ state: 'not-found' }),
    },
  });
  await app.read();
  await app.toggle(item);
  assert.equal(app.getSnapshot().pending.length, 1);
  assert.equal(app.getSnapshot().errors[shop], 'DEPENDENCY_UNAVAILABLE');
  await app.read();
  assert.equal(app.getSnapshot().shops.length, 1);
  failing = false;
  const retry = app.toggle(item);
  await Promise.resolve();
  resolveWrite({ saved: true });
  await retry;
  assert.deepEqual(requests, [shop, shop]);
  assert.equal(app.getSnapshot().pending.length, 0);
});
test('favorites isolate late loads, writes and errors after logout or account replacement', async () => {
  let scope: string | null = 'a',
    rejectRead: (e: Error) => void = () => {},
    resolveRead: (value: (typeof item)[]) => void = () => {},
    resolveWrite: (value: { saved: boolean }) => void = () => {};
  const app = createFavorites({
    scope: () => scope,
    id: () => shop,
    gateway: {
      list: () =>
        new Promise((resolve, reject) => {
          resolveRead = resolve;
          rejectRead = reject;
        }),
      set: () =>
        new Promise((resolve) => {
          resolveWrite = resolve;
        }),
      receipt: async () => ({ state: 'not-found' }),
    },
  });
  const oldRead = app.read();
  const oldCallback = resolveRead;
  scope = 'b';
  const fresh = app.read();
  resolveRead([]);
  await fresh;
  oldCallback([item]);
  await oldRead;
  assert.equal(app.getSnapshot().shops.length, 0);
  // The old callback is not allowed to replace state after identity changes.
  app.invalidate();
  const op = app.toggle(item);
  await Promise.resolve();
  scope = null;
  resolveWrite({ saved: true });
  await op;
  assert.equal(app.getSnapshot().phase, 'idle');
  app.invalidate();
  assert.equal(app.getSnapshot().shops.length, 0);
  await assert.rejects(app.read());
  assert.throws(() => app.toggle(item));
  scope = 'c';
  const denied = app.read();
  rejectRead(Error('OFFLINE'));
  await denied;
  assert.equal(app.getSnapshot().phase, 'error');
  // Explicit invalidation retires outstanding reads even when they eventually resolve.
});
test('favorites ignore stale read tickets and retain a malformed or failed receipt as unresolved', async () => {
  const callbacks: ((shops: (typeof item)[]) => void)[] = [];
  let saved = false;
  const app = createFavorites({
    scope: () => 'a',
    id: () => shop,
    gateway: {
      list: () => new Promise((resolve) => callbacks.push(resolve)),
      set: async () => ({ saved }),
      receipt: async () => ({ state: 'committed' }),
    },
  });
  const a = app.read(),
    b = app.read();
  callbacks[1]([]);
  await b;
  callbacks[0]([item]);
  await a;
  assert.equal(app.getSnapshot().shops.length, 0);
  await app.toggle(item);
  assert.equal(app.getSnapshot().errors[shop], 'DEPENDENCY_UNAVAILABLE');
  saved = true;
  await app.toggle(item);
  assert.equal(app.getSnapshot().shops.length, 1);
  const bad = createFavorites({
    scope: () => 'a',
    id: () => shop,
    gateway: {
      list: async () => [],
      set: async () => {
        throw Error('OFFLINE');
      },
      receipt: async () => ({ state: 'committed' }),
    },
  });
  await bad.toggle(item);
  assert.equal(bad.getSnapshot().pending.length, 1);
});
test('a list started before a completed mutation cannot restore stale favorites', async () => {
  let resolveRead: (shops: (typeof item)[]) => void = () => {};
  const app = createFavorites({
    scope: () => 'a',
    id: () => shop,
    gateway: {
      list: () =>
        new Promise((resolve) => {
          resolveRead = resolve;
        }),
      set: async (_id, saved) => ({ saved }),
      receipt: async () => ({ state: 'not-found' }),
    },
  });
  const reading = app.read();
  await app.toggle(item);
  resolveRead([]);
  await reading;
  assert.equal(app.getSnapshot().shops.length, 1);
  assert.equal(app.getSnapshot().phase, 'ready');
});
