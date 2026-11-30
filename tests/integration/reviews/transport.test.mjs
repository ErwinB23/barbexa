import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCore } from '../booking/load-core.mjs';
const { createReviewsHttp } = loadCore(
  'src/features/reviews/infrastructure/reviews-http.ts',
);
const id = '11111111-1111-4111-8111-111111111111';
const empty = {
  barbershopId: id,
  count: 0,
  average: null,
  items: [],
  own: null,
  canReview: true,
  nextCursor: null,
};
function fixture() {
  let scope = 'a',
    token = 'synthetic',
    result = empty,
    ok = true;
  const calls = [];
  const options = {
    baseUrl: 'http://127.0.0.1:54421',
    publicKey: 'synthetic',
    scope: () => scope,
    getAccessToken: async () => token,
    fetcher: async (url, init) => {
      calls.push({ url, init });
      return { ok, json: async () => result };
    },
  };
  return {
    options,
    calls,
    app: createReviewsHttp(options),
    scope: (v) => (scope = v),
    token: (v) => (token = v),
    result: (v, success = true) => {
      result = v;
      ok = success;
    },
  };
}
test('reviews use pinned local JWT transport and closed intent without a client identity', async () => {
  const f = fixture();
  assert.equal((await f.app.list(id, null)).count, 0);
  f.result({ revision: 1 });
  await f.app.save(id, {
    rating: 5,
    comment: 'Bien',
    expectedRevision: 0,
    requestId: id,
  });
  assert.deepEqual(JSON.parse(f.calls[1].init.body), {
    p_barbershop_id: id,
    p_rating: 5,
    p_comment: 'Bien',
    p_expected_revision: 0,
    p_request_id: id,
  });
  assert.equal(f.calls[1].init.headers.Authorization, 'Bearer synthetic');
  assert.equal(f.calls[1].init.redirect, 'error');
  for (const url of [
    'https://example.invalid',
    'http://localhost:54421',
    'http://127.0.0.1:54721',
  ])
    assert.throws(() => createReviewsHttp({ ...f.options, baseUrl: url }));
});
test('reviews reject malformed revisions, mismatched shops, unsafe errors and invalid receipts', async () => {
  const f = fixture();
  for (const value of [
    { state: 'not-found' },
    { state: 'committed', revision: 1 },
  ]) {
    f.result(value);
    assert.equal((await f.app.receipt(id)).state, value.state);
  }
  for (const value of [
    null,
    {},
    { state: 'committed', revision: 0 },
    { state: 'committed', revision: 1.5 },
  ]) {
    f.result(value);
    await assert.rejects(f.app.receipt(id));
  }
  f.result(null);
  await assert.rejects(f.app.save(id, { requestId: id }));
  f.result({ ...empty, barbershopId: '22222222-2222-4222-8222-222222222222' });
  await assert.rejects(f.app.list(id, null));
  f.result({ message: 'REVIEW_NOT_ELIGIBLE' }, false);
  await assert.rejects(f.app.list(id, null), /REVIEW_NOT_ELIGIBLE/);
  f.result({ message: 'private implementation detail' }, false);
  await assert.rejects(f.app.list(id, null), /DEPENDENCY_UNAVAILABLE/);
  f.result(null, false);
  await assert.rejects(f.app.list(id, null));
  await assert.rejects(f.app.list(id, 'bad'));
});
test('reviews isolate account changes while awaiting tokens or responses and sanitize network failures', async () => {
  const f = fixture();
  f.scope(null);
  await assert.rejects(f.app.list(id, null), /UNAUTHENTICATED/);
  assert.equal(f.calls.length, 0);
  f.scope('a');
  f.token(null);
  await assert.rejects(f.app.list(id, null), /UNAUTHENTICATED/);
  let scope = 'a';
  const a = createReviewsHttp({
    ...f.options,
    scope: () => scope,
    getAccessToken: async () => {
      scope = 'b';
      return 'synthetic';
    },
  });
  await assert.rejects(a.list(id, null), /UNAUTHENTICATED/);
  scope = 'a';
  const b = createReviewsHttp({
    ...f.options,
    scope: () => scope,
    fetcher: async () => ({
      ok: true,
      json: async () => {
        scope = 'b';
        return empty;
      },
    }),
  });
  await assert.rejects(b.list(id, null), /UNAUTHENTICATED/);
  const c = createReviewsHttp({
    ...f.options,
    getAccessToken: async () => {
      throw Error('NETWORK');
    },
  });
  await assert.rejects(c.list(id, null), /DEPENDENCY_UNAVAILABLE/);
});
