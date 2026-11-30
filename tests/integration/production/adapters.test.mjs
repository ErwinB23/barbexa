import { Buffer } from 'node:buffer';
import path from 'node:path';
import { fixture } from '../authentication/fixtures/composition.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createCoreLoader } from '../booking/load-core.mjs';
const load = createCoreLoader();
const cloud = 'https://vuoncrtkkkquvddunrxx.supabase.co';
const local = 'http://127.0.0.1:54421';
const id = '11111111-1111-4111-8111-111111111111';
const jwt = (iss, role = 'authenticated') =>
  'header.' +
  Buffer.from(JSON.stringify({ iss, role })).toString('base64url') +
  '.signature';
const factories = [
  [
    'image-assets',
    'image-transfer-adapter',
    'createImageTransfer',
    (g) => g.control({ action: 'get-personal-photo' }),
    {},
  ],
  [
    'favorites',
    'favorites-http',
    'createFavoritesHttp',
    (g) => g.receipt(id),
    { state: 'not-found' },
  ],
  [
    'reviews',
    'reviews-http',
    'createReviewsHttp',
    (g) => g.receipt(id),
    { state: 'not-found' },
  ],
  [
    'shop-location',
    'location-http',
    'createLocationHttp',
    (g) => g.receipt(id),
    { state: 'not-found' },
  ],
];
for (const [feature, file, name, invoke, result] of factories) {
  const factory = load(`src/features/${feature}/infrastructure/${file}.ts`)[
    name
  ];
  test(`${feature}: explicit Cloud opt-in, pinned requests and unchanged LOCAL`, async () => {
    const requests = [];
    const options = {
      baseUrl: cloud,
      cloudEnabled: true,
      publicKey: 'sb_publishable_synthetic_production_fixture',
      scope: () => 'actor:1',
      expectedScope: () => 'actor:1',
      getAccessToken: async () => jwt(cloud + '/auth/v1'),
      fetcher: async (url, init) => {
        requests.push({ url, init });
        return new Response(JSON.stringify(result));
      },
    };
    assert.throws(() => factory({ ...options, cloudEnabled: false }));
    for (const baseUrl of [
      cloud + '/',
      cloud + '?x=1',
      cloud.replace('https:', 'http:'),
      'https://other.supabase.co',
      'http://127.0.0.1:54721',
    ])
      assert.throws(() => factory({ ...options, baseUrl }));
    assert.throws(() =>
      factory({ ...options, publicKey: 'sb_secret_' + 'fixture' }),
    );
    await invoke(factory(options));
    assert.equal(requests.length, 1);
    assert.ok(requests[0].url.startsWith(cloud + '/'));
    assert.equal(requests[0].init.redirect, 'error');
    assert.doesNotThrow(() =>
      factory({
        ...options,
        baseUrl: local,
        cloudEnabled: false,
        publicKey: 'synthetic-local',
      }),
    );
    for (const token of [
      jwt(local + '/auth/v1'),
      jwt(cloud + '/auth/v1', 'service_role'),
      'invalid',
    ]) {
      const before = requests.length;
      await assert.rejects(
        invoke(factory({ ...options, getAccessToken: async () => token })),
      );
      assert.equal(requests.length, before);
    }
    let scope = 'actor:1';
    await assert.rejects(
      invoke(
        factory({
          ...options,
          scope: () => scope,
          expectedScope: () => scope,
          fetcher: async () => {
            scope = 'other:2';
            return new Response(JSON.stringify(result));
          },
        }),
      ),
    );
  });
}

test('production origin is canonical and capabilities require a separate backend revision', () => {
  const { registrationEnvironment } = load(
    'src/composition/registration-environment.ts',
  );
  const input = {
    development: false,
    platform: 'web',
    environment: 'production',
    apiUrl: cloud,
    publicKey: 'sb_publishable_synthetic_production_fixture',
    cloudBackendRevision: '20261115230134',
    publicWebOrigin: 'https://barbexastyle.online',
    webOrigin: 'https://barbexastyle.online',
  };
  assert.equal(
    registrationEnvironment(input).recoveryUrl,
    'https://barbexastyle.online/auth/reset-password',
  );
  for (const patch of [
    { publicWebOrigin: 'https://evil.invalid' },
    { publicWebOrigin: 'https://barbexastyle.online/path' },
    { webOrigin: 'https://evil.invalid' },
  ])
    assert.throws(() => registrationEnvironment({ ...input, ...patch }));
});

test('composition enables shared capabilities only at the explicit Cloud assets revision', () => {
  const f = fixture('web', false);
  const { createAuthFoundation } = f.load(
    path.resolve('src/composition/auth-composition.ts'),
  );
  const options = {
    baseUrl: cloud,
    publicKey: 'sb_publishable_synthetic_production_fixture',
    environment: 'production',
    project: 'vuoncrtkkkquvddunrxx',
    cloudBackendRevision: '20261115230134',
    storage: f.storage,
  };
  const disabled = createAuthFoundation(options);
  for (const feature of ['images', 'favorites', 'reviews', 'location'])
    assert.equal(disabled[feature], undefined);
  const enabled = createAuthFoundation({
    ...options,
    cloudAssetsRevision: '20261130014942',
  });
  for (const feature of ['images', 'favorites', 'reviews', 'location'])
    assert.ok(enabled[feature]);
  const before = f.counts().factories;
  assert.throws(() =>
    createAuthFoundation({ ...options, cloudAssetsRevision: 'not-verified' }),
  );
  assert.equal(f.counts().factories, before);
});
