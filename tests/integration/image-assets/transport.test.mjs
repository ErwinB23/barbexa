import assert from 'node:assert/strict';
import test from 'node:test';
import { createCoreLoader } from '../booking/load-core.mjs';
const { createImageTransfer } = createCoreLoader()(
  'src/features/image-assets/infrastructure/image-transfer-adapter.ts',
);
const base = {
  baseUrl: 'http://127.0.0.1:54421',
  publicKey: 'synthetic-public',
  getAccessToken: async () => 'synthetic-token',
  expectedScope: () => 'actor:1',
};

test('contextual professional reads use WebP without disclosing a user identity', async () => {
  const body = {
    action: 'read-professional-photo',
    barbershopId: 'shop',
    barberId: 'professional',
  };
  const gateway = createImageTransfer({
    ...base,
    fetcher: async (url, init) => {
      assert.equal(url, base.baseUrl + '/functions/v1/image-command');
      assert.deepEqual(JSON.parse(init.body), body);
      return new Response(new Uint8Array([1, 2]), {
        headers: { 'Content-Type': 'image/webp' },
      });
    },
  });
  const result = await gateway.read(body);
  assert.equal(result.state, 'ready');
  assert.equal(result.bytes.length, 2);
});
test('image transfer refuses Cloud and arbitrary object paths before obtaining credentials', async () => {
  let credentials = 0;
  for (const baseUrl of [
    'https://vuoncrtkkkquvddunrxx.supabase.co',
    'http://127.0.0.1:54721',
    'http://user@127.0.0.1:54421',
  ])
    assert.throws(() => createImageTransfer({ ...base, baseUrl }));
  const gateway = createImageTransfer({
    ...base,
    getAccessToken: async () => {
      credentials++;
      return 'token';
    },
  });
  for (const descriptor of [
    null,
    { bucket: 'image-assets', objectKey: 'x' },
    { bucket: 'image-staging', objectKey: '../../other' },
    { bucket: 'image-staging', objectKey: 'https://example.invalid' },
  ])
    await assert.rejects(
      gateway.upload(descriptor, new Uint8Array([1]), 'image/png'),
      /INVALID_INPUT/,
    );
  assert.equal(credentials, 0);
});
test('staging transfer pins the local project, prevents redirects and never requests upsert', async () => {
  const observed = [];
  const gateway = createImageTransfer({
    ...base,
    fetcher: async (url, init) => {
      observed.push({ url, init });
      return new Response('{}');
    },
  });
  const key =
    '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222';
  await gateway.upload(
    { bucket: 'image-staging', objectKey: key },
    new Uint8Array([1]),
    'image/png',
  );
  assert.equal(
    observed[0].url,
    base.baseUrl + '/storage/v1/object/image-staging/' + key,
  );
  assert.equal(observed[0].init.redirect, 'error');
  assert.equal(observed[0].init.headers['x-upsert'], 'false');
});
test('a session change while image bytes are arriving discards the response', async () => {
  let scope = 'actor:1';
  const gateway = createImageTransfer({
    ...base,
    expectedScope: () => scope,
    fetcher: async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'Content-Type': 'image/png' }),
      async arrayBuffer() {
        scope = 'other:2';
        return new Uint8Array([137, 80]).buffer;
      },
    }),
  });
  await assert.rejects(
    gateway.read({
      action: 'read-yape-qr',
      context: 'reservation',
      reservationId: 'synthetic',
    }),
    /UNAUTHENTICATED/,
  );
});
