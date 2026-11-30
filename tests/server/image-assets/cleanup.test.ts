import {
  createImageCleanup,
  type CleanupJob,
} from '../../../supabase/functions/_shared/image-assets/application/image-cleanup.ts';
function equal(a: unknown, b: unknown) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw Error('NOT_EQUAL');
}
Deno.test(
  'cleanup processes only registered leased keys and records each provider failure',
  async () => {
    const recorded: unknown[] = [];
    const jobs: CleanupJob[] = [
      {
        id: 'a',
        token: 'fence-a',
        bucket: 'image-assets',
        objectKey: 'known-a',
      },
      {
        id: 'b',
        token: 'fence-b',
        bucket: 'image-staging',
        objectKey: 'known-b',
      },
    ];
    const cleanup = createImageCleanup(
      {
        claim: async () => jobs,
        complete: async (job, ok) => {
          recorded.push([job.id, job.token, ok]);
        },
      },
      {
        remove: async (bucket, key) => {
          recorded.push([bucket, key]);
          if (key === 'known-b') throw Error('STORAGE_UNAVAILABLE');
        },
      },
    );
    equal(await cleanup(), { completed: 1, failed: 1 });
    equal(recorded, [
      ['image-assets', 'known-a'],
      ['a', 'fence-a', true],
      ['image-staging', 'known-b'],
      ['b', 'fence-b', false],
    ]);
  },
);
Deno.test('cleanup never expands a batch beyond twenty jobs', async () => {
  let deleted = 0;
  const cleanup = createImageCleanup(
    {
      claim: async () =>
        Array.from({ length: 21 }, (_, i) => ({
          id: String(i),
          token: 'token',
          bucket: 'image-assets',
          objectKey: 'key',
        })),
      complete: async () => {},
    },
    {
      remove: async () => {
        deleted++;
      },
    },
  );
  let failed = false;
  try {
    await cleanup();
  } catch {
    failed = true;
  }
  equal(failed, true);
  equal(deleted, 0);
});
