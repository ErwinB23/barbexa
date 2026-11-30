import { createImageObjects } from '../../../supabase/functions/_shared/image-assets/infrastructure/storage-object-adapter.ts';
const key =
  '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.png';
Deno.test(
  'the pinned Storage NoSuchKey envelope is idempotent deletion even when HTTP is 400',
  async () => {
    const storage = createImageObjects(
      'http://local',
      'synthetic',
      async () =>
        new Response(
          JSON.stringify({
            statusCode: '404',
            error: 'not_found',
            code: 'NoSuchKey',
            message: 'Object not found',
          }),
          { status: 400 },
        ),
    );
    await storage.remove('image-assets', key);
  },
);
Deno.test(
  'cleanup never swallows access failures or arbitrary provider errors',
  async () => {
    for (const [status, body] of [
      [403, { statusCode: '403', error: 'AccessDenied' }],
      [400, { statusCode: '400', code: 'InvalidRequest' }],
    ] as const) {
      const storage = createImageObjects(
        'http://local',
        'synthetic',
        async () => new Response(JSON.stringify(body), { status }),
      );
      let code = '';
      try {
        await storage.remove('image-assets', key);
      } catch (e) {
        code = (e as Error).message;
      }
      if (code !== 'STORAGE_UNAVAILABLE') throw Error('ERROR_SWALLOWED');
    }
  },
);
