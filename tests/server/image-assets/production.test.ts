import * as runtime from '../../../supabase/functions/_shared/image-assets/infrastructure/runtime-configuration.ts';
import { createImageMaintenanceHandler } from '../../../supabase/functions/_shared/image-assets/presentation/maintenance-handler.ts';
import { createImageCleanup } from '../../../supabase/functions/_shared/image-assets/application/image-cleanup.ts';
function equal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b))
    throw Error('NOT_EQUAL: ' + JSON.stringify([a, b]));
}
const { imageRuntimeConfiguration } = runtime;
const cloud = 'https://vuoncrtkkkquvddunrxx.supabase.co';
Deno.test(
  'Cloud maintenance selects only its explicit project service JWT and fails closed',
  () => {
    const select = (
      runtime as unknown as {
        imageMaintenanceToken: (
          get: (name: string) => string | undefined,
          cloud: boolean,
        ) => string | undefined;
      }
    ).imageMaintenanceToken;
    equal(typeof select, 'function');
    // Unsigned test strings exercise configuration only; never usable as credentials.
    const claims = {
      iss: 'supabase',
      ref: 'vuoncrtkkkquvddunrxx',
      role: 'service_role',
      exp: 4102444800,
    };
    const token = (value: unknown) =>
      'synthetic.' + btoa(JSON.stringify(value)) + '.not-a-signature';
    const valid = token(claims);
    const get = (value: string | undefined) => (name: string) =>
      ({
        SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_synthetic_runtime',
        BARBEXA_IMAGE_MAINTENANCE_JWT: value,
      })[name as 'SUPABASE_SERVICE_ROLE_KEY' | 'BARBEXA_IMAGE_MAINTENANCE_JWT'];
    equal(select(get(valid), true), valid);
    for (const value of [
      undefined,
      '',
      'sb_secret_synthetic',
      'bad.!.signature',
      token(null),
      token([]),
      token('text'),
      token({}),
      token({ iss: 'supabase' }),
      token({ iss: 'supabase', ref: claims.ref }),
      token({ iss: 'supabase', ref: claims.ref, role: 'service_role' }),
      token({ ...claims, iss: 'other' }),
      token({ ...claims, ref: 'another-project' }),
      token({ ...claims, role: 'authenticated' }),
      token({ ...claims, exp: '4102444800' }),
      token({ ...claims, exp: 0 }),
      token({ ...claims, exp: 1.5 }),
    ])
      equal(select(get(value), true), undefined);
    equal(select(get(valid), false), 'sb_secret_synthetic_runtime');
    equal(
      select(
        (name) =>
          name === 'BARBERIA_SERVICE_SECRET_KEY'
            ? 'local-operator-key'
            : undefined,
        false,
      ),
      'local-operator-key',
    );
    equal(
      select(() => undefined, false),
      undefined,
    );
  },
);
Deno.test(
  'image runtime keeps LOCAL and pins Cloud without accepting another project',
  () => {
    const config = (base: string, enabled = 'true') =>
      imageRuntimeConfiguration(
        (name) =>
          (
            ({
              SUPABASE_URL: base,
              BARBEXA_IMAGE_ASSETS_ENABLED: enabled,
            }) as Record<string, string>
          )[name],
      );
    equal(config(cloud), { baseUrl: cloud, cloud: true });
    equal(config('http://kong:8000'), {
      baseUrl: 'http://kong:8000',
      cloud: false,
    });
    for (const base of [
      cloud + '/',
      cloud + '?x=1',
      'https://other.supabase.co',
      'http://127.0.0.1:54721',
      'http://evil.invalid',
    ])
      equal(config(base), null);
    equal(config(cloud, 'false'), null);
    equal(
      imageRuntimeConfiguration(() => undefined),
      null,
    );
  },
);
Deno.test(
  'scheduled cleanup requires server JWT plus a dedicated secret, never browser or user access',
  async () => {
    let calls = 0;
    const secret = 'synthetic-maintenance-secret-0123456789';
    const handler = createImageMaintenanceHandler({
      cloud: true,
      serviceToken: 'synthetic-service-jwt',
      secret,
      run: async () => {
        calls++;
        return { completed: 0, failed: 0 };
      },
    });
    function request(
      headers: Record<string, string> = {},
      body = '{"action":"cleanup"}',
      method = 'POST',
    ) {
      return new Request(cloud + '/functions/v1/image-command', {
        method,
        headers: {
          Authorization: 'Bearer synthetic-service-jwt',
          'X-Image-Maintenance': 'scheduled-cleanup',
          'X-Image-Maintenance-Secret': secret,
          ...headers,
        },
        ...(method === 'POST' ? { body } : {}),
      });
    }
    for (const req of [
      request({ Authorization: 'Bearer user-jwt' }),
      request({ 'X-Image-Maintenance-Secret': 'wrong' }),
      request({ Origin: 'https://barbexastyle.online' }),
      request({ 'X-Image-Maintenance': 'local-cleanup' }),
      request({}, '', 'GET'),
    ])
      equal((await handler(req)).status, 403);
    equal(calls, 0);
    equal(
      (await handler(request({}, '{"action":"cleanup","path":"other"}')))
        .status,
      400,
    );
    equal((await handler(request({}, 'x'.repeat(129)))).status, 413);
    equal((await handler(request())).status, 200);
    equal(calls, 1);
    equal(
      (
        await createImageMaintenanceHandler({
          cloud: true,
          serviceToken: 'synthetic-service-jwt',
          run: async () => {
            throw Error('MUST_NOT_RUN');
          },
        })(request())
      ).status,
      503,
    );
    equal(
      (
        await createImageMaintenanceHandler({
          cloud: true,
          serviceToken: 'synthetic-service-jwt',
          secret,
          run: async () => {
            throw Error('private provider failure');
          },
        })(request())
      ).status,
      503,
    );
  },
);
Deno.test(
  'LOCAL maintenance retains its existing private operator contract',
  async () => {
    const handler = createImageMaintenanceHandler({
      cloud: false,
      serviceToken: 'local-secret',
      run: async () => ({ completed: 0, failed: 0 }),
    });
    const response = await handler(
      new Request('http://kong:8000/functions/v1/image-command', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer local-secret',
          'X-Image-Maintenance': 'local-cleanup',
        },
        body: '{"action":"cleanup"}',
      }),
    );
    equal(response.status, 200);
    equal(response.headers.get('Cache-Control'), 'no-store');
  },
);
Deno.test(
  'cleanup deadline leaves remaining leased objects for recovery without deleting them',
  async () => {
    let removed = 0,
      recorded = 0;
    const cleanup = createImageCleanup(
      {
        claim: async () => [
          { id: '1', token: 'fence', bucket: 'image-assets', objectKey: 'key' },
          {
            id: '2',
            token: 'fence2',
            bucket: 'image-assets',
            objectKey: 'key2',
          },
        ],
        complete: async () => {
          recorded++;
        },
      },
      {
        remove: async () => {
          removed++;
        },
      },
    );
    equal(await cleanup(() => removed < 1), { completed: 1, failed: 0 });
    equal(removed, 1);
    equal(recorded, 1);
    equal(await cleanup(() => false), { completed: 0, failed: 0 });
    equal(removed, 1);
  },
);
