import test from 'node:test';
import assert from 'node:assert/strict';
import {
  reviewInput,
  reviewId,
  reviewSnapshot,
  ReviewError,
  type ShopReviews,
} from '../../../src/features/reviews/domain/reviews';
import { createReviews } from '../../../src/features/reviews/application/reviews';
test('review validates integer stars and a bounded plain-text comment', () => {
  assert.deepEqual(reviewInput(5, '  Buen servicio  '), {
    rating: 5,
    comment: 'Buen servicio',
  });
  for (const value of [0, 6, 1.5, NaN, Infinity])
    assert.throws(() => reviewInput(value, 'Opinión'));
  for (const text of ['', '   ', 'a'.repeat(1001)])
    assert.throws(() => reviewInput(4, text));
  assert.equal(
    reviewInput(1, '<script>texto</script>').comment,
    '<script>texto</script>',
  );
});
const shop = '11111111-1111-4111-8111-111111111111';
const stamp = '2026-11-29T12:00:00Z';
const own = { rating: 4, comment: 'Comentario', revision: 1, updatedAt: stamp };
const item = {
  id: shop,
  rating: 4,
  comment: 'Comentario',
  author: 'Cliente E.',
  mine: true,
  updatedAt: stamp,
};
const empty: ShopReviews = {
  barbershopId: shop,
  count: 0,
  average: null,
  items: [],
  own: null,
  canReview: true,
  nextCursor: null,
};
test('review snapshots reject malformed, duplicate or cross-shape projections', () => {
  assert.equal(reviewId(shop), shop);
  assert.throws(() => reviewId(null));
  assert.throws(() => reviewId('bad'));
  assert.deepEqual(reviewSnapshot(empty), empty);
  const good = {
    ...empty,
    count: 1,
    average: 4,
    own,
    items: [item],
    nextCursor: shop,
  };
  assert.deepEqual(reviewSnapshot(good), good);
  for (const value of [
    null,
    [],
    {},
    { ...empty, count: -1 },
    { ...empty, count: 0.5 },
    { ...empty, average: 0 },
    { ...good, average: null },
    { ...good, average: 0 },
    { ...good, average: 6 },
    { ...good, average: NaN },
    { ...good, canReview: null },
    { ...good, items: null },
    { ...good, items: Array(21).fill(item) },
    { ...good, items: [null] },
    { ...good, items: [{}] },
    { ...good, items: [{ ...item, rating: '4' }] },
    { ...good, items: [{ ...item, rating: 8 }] },
    { ...good, items: [{ ...item, updatedAt: 'bad' }] },
    { ...good, items: [{ ...item, mine: 'true' }] },
    { ...good, items: [{ ...item, author: '' }] },
    { ...good, count: 2, items: [item, item] },
    { ...good, count: 0, average: null },
    { ...good, own: { ...own, revision: 0 } },
    { ...good, own: null, nextCursor: 'bad' },
  ])
    assert.throws(() => reviewSnapshot(value));
});
function fixture() {
  let data: ShopReviews = empty,
    fail = '',
    scope: string | null = 'a';
  const requests: unknown[] = [];
  const gateway = {
    list: async () => data,
    save: async (_shop: string, draft: { expectedRevision: number }) => {
      requests.push(draft);
      if (fail) throw new ReviewError(fail);
      return { revision: draft.expectedRevision + 1 };
    },
    receipt: async () => ({ state: 'not-found' as const }),
  };
  const app = createReviews({
    shop,
    scope: () => scope,
    id: () => shop,
    gateway,
  });
  return {
    app,
    gateway,
    requests,
    data: (v: ShopReviews) => (data = v),
    scope: (v: string | null) => (scope = v),
    fail: (v: string) => (fail = v),
  };
}
test('review form preserves a draft baseline during refresh and requires explicit conflict retry', async () => {
  const f = fixture();
  f.data({ ...empty, count: 1, average: 4, own, items: [item] });
  await f.app.read();
  f.app.edit(5, 'Mi borrador');
  f.data({
    ...empty,
    count: 1,
    average: 3,
    own: { ...own, revision: 2 },
    items: [item],
  });
  await f.app.read();
  f.fail('REVIEW_CHANGED');
  await f.app.save();
  assert.equal(
    (f.requests[0] as { expectedRevision: number }).expectedRevision,
    1,
  );
  assert.equal(f.app.getSnapshot().comment, 'Mi borrador');
  assert.equal(f.app.getSnapshot().error, 'REVIEW_CHANGED');
  f.fail('');
  await f.app.save();
  assert.equal(
    (f.requests[1] as { expectedRevision: number }).expectedRevision,
    2,
  );
});
test('reviews keep one unresolved operation for retry, forbid changing its draft and recover terminal failures', async () => {
  const f = fixture();
  let changed = 0;
  const stop = f.app.subscribe(() => changed++);
  await f.app.read();
  await f.app.save();
  assert.equal(f.app.getSnapshot().error, 'INVALID_INPUT');
  f.data({ ...empty, canReview: false });
  await f.app.read();
  await f.app.save();
  assert.equal(f.app.getSnapshot().error, 'REVIEW_NOT_ELIGIBLE');
  f.data(empty);
  await f.app.read();
  f.app.edit(5, 'Opinión');
  f.fail('DEPENDENCY_UNAVAILABLE');
  await f.app.save();
  assert.equal(f.app.getSnapshot().uncertain, true);
  f.app.edit(2, 'No se permite');
  assert.equal(f.app.getSnapshot().rating, 5);
  f.fail('');
  await f.app.save();
  assert.equal(f.requests.length, 2);
  assert.equal(
    (f.requests[0] as { requestId: string }).requestId,
    (f.requests[1] as { requestId: string }).requestId,
  );
  f.app.edit(4, 'Otro');
  f.fail('REVIEW_NOT_ELIGIBLE');
  await f.app.save();
  assert.equal(f.app.getSnapshot().uncertain, false);
  assert.ok(changed > 5);
  stop();
});
test('review pagination deduplicates overlapping pages, reports failure and has no duplicate flight', async () => {
  const f = fixture();
  await f.app.more();
  f.data({ ...empty, count: 2, average: 4, items: [item], nextCursor: shop });
  await f.app.read();
  let resolve: (v: ShopReviews) => void = () => {};
  f.gateway.list = () => new Promise((r) => (resolve = r));
  const a = f.app.more(),
    b = f.app.more();
  resolve({
    ...empty,
    count: 2,
    average: 4,
    items: [item, { ...item, id: '22222222-2222-4222-8222-222222222222' }],
  });
  await Promise.all([a, b]);
  assert.equal(f.app.getSnapshot().data?.items.length, 2);
  f.gateway.list = async () => ({
    ...empty,
    count: 1,
    average: 4,
    items: [item],
    nextCursor: shop,
  });
  await f.app.read();
  f.gateway.list = async () => {
    throw Error('OFFLINE');
  };
  await f.app.more();
  assert.equal(f.app.getSnapshot().moreBusy, false);
  assert.equal(f.app.getSnapshot().error, 'DEPENDENCY_UNAVAILABLE');
  await f.app.read();
  assert.equal(f.app.getSnapshot().phase, 'error');
});
test('reviews retire stale reads, pagination and writes when account or route changes', async () => {
  const f = fixture();
  const callbacks: ((v: ShopReviews) => void)[] = [];
  f.gateway.list = () => new Promise((resolve) => callbacks.push(resolve));
  const old = f.app.read();
  f.scope('b');
  const next = f.app.read();
  callbacks[1](empty);
  await next;
  callbacks[0]({ ...empty, count: 1, average: 4, items: [item] });
  await old;
  assert.equal(f.app.getSnapshot().data?.count, 0);
  f.gateway.list = async () => ({
    ...empty,
    count: 1,
    average: 4,
    items: [item],
    nextCursor: shop,
  });
  await f.app.read();
  let resolveMore: (v: ShopReviews) => void = () => {};
  f.gateway.list = () => new Promise((resolve) => (resolveMore = resolve));
  const more = f.app.more();
  f.app.invalidate();
  resolveMore(empty);
  await more;
  assert.equal(f.app.getSnapshot().data, null);
  f.gateway.list = async () => empty;
  await f.app.read();
  f.app.edit(5, 'Bien');
  let resolveWrite: (v: { revision: number }) => void = () => {};
  f.gateway.save = () => new Promise((resolve) => (resolveWrite = resolve));
  const saving = f.app.save();
  await Promise.resolve();
  f.app.edit(1, 'Mientras guarda');
  assert.equal(f.app.getSnapshot().rating, 5);
  f.scope(null);
  resolveWrite({ revision: 1 });
  await saving;
  f.app.invalidate();
  assert.equal(f.app.getSnapshot().data, null);
  await assert.rejects(f.app.read());
  assert.throws(() => f.app.edit(5, 'Sin sesión'));
});
test('review operations retain malformed receipts and ignore failed reads after invalidation', async () => {
  const f = fixture();
  await f.app.read();
  f.app.edit(5, 'Bien');
  f.gateway.save = async () => ({ revision: 99 });
  await f.app.save();
  assert.equal(f.app.getSnapshot().uncertain, true);
  f.gateway.save = async () => {
    throw Error('NETWORK');
  };
  f.gateway.receipt = async () => ({ state: 'committed' as 'not-found' });
  await f.app.save();
  assert.equal(f.app.getSnapshot().uncertain, true);
  let reject: (e: Error) => void = () => {};
  f.gateway.list = () => new Promise((_r, j) => (reject = j));
  const read = f.app.read();
  f.app.invalidate();
  reject(Error('OFFLINE'));
  await read;
  assert.equal(f.app.getSnapshot().phase, 'idle');
});
test('review save deduplicates taps, recovers a lost response and reloads the real average', async () => {
  let writes = 0,
    revision = 0;
  const app = createReviews({
    shop,
    scope: () => 'account',
    id: () => shop,
    gateway: {
      list: async () => ({
        barbershopId: shop,
        count: revision ? 1 : 0,
        average: revision ? 5 : null,
        items: [],
        own: revision
          ? {
              rating: 5,
              comment: 'Excelente',
              revision,
              updatedAt: '2026-11-29T12:00:00Z',
            }
          : null,
        canReview: true,
        nextCursor: null,
      }),
      save: async () => {
        writes++;
        revision++;
        throw Error('LOST');
      },
      receipt: async () => ({ state: 'committed', revision }),
    },
  });
  await app.read();
  app.edit(5, 'Excelente');
  const a = app.save(),
    b = app.save();
  await Promise.all([a, b]);
  assert.equal(writes, 1);
  assert.equal(app.getSnapshot().data?.average, 5);
  assert.equal(app.getSnapshot().uncertain, false);
  assert.ok(app.getSnapshot().notice);
});
