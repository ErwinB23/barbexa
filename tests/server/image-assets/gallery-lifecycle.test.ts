import { createImageReplacement } from '../../../supabase/functions/_shared/image-assets/application/lifecycle.ts';
import { imageCommand } from '../../../supabase/functions/_shared/image-assets/domain/types.ts';
const id = '11111111-1111-4111-8111-111111111111';
const command = {
  barbershopId: id,
  action: 'save-gallery-photo',
  requestId: id,
  expectedRevision: '0',
  photoChange: { kind: 'replace', uploadId: id },
};
Deno.test(
  'gallery commands never accept caller identities or tenant authority',
  () => {
    for (const extra of [
      { userId: id },
      { ownerId: id },
      { role: 'administrator' },
    ]) {
      let denied = false;
      try {
        imageCommand({ ...command, ...extra });
      } catch {
        denied = true;
      }
      if (!denied) throw Error('AUTHORITY_INJECTION');
    }
    for (const input of [
      {
        action: 'list-shop-gallery',
        barbershopId: id,
        context: 'administration',
      },
      {
        action: 'read-gallery-photo',
        barbershopId: id,
        context: 'catalog',
        imageId: id,
      },
      command,
    ])
      imageCommand(input);
  },
);
for (const size of [800, 1281])
  Deno.test(
    'shared lifecycle enforces photo-specific dimensions: ' + size,
    async () => {
      let published = false;
      const replace = createImageReplacement({
        objects: {
          readStaging: async () => new Uint8Array([1]),
          putCandidate: async () => {},
          verifyCandidate: async () => {},
        },
        validation: {
          validate: async () => ({
            bytes: new Uint8Array([2]),
            width: size,
            height: 1200,
            inputMime: 'image/png',
            inputSha256: 'a'.repeat(64),
            outputSha256: 'b'.repeat(64),
          }),
        },
        lifecycle: {
          begin: async () => ({
            kind: 'claim',
            claim: {
              uploadId: id,
              fence: id,
              source: 'owned-staging',
              candidate: 'owned.webp',
              expectedMime: 'image/png',
              expectedBytes: 1,
            },
          }),
          publish: async () => {
            published = true;
            return { revision: '1', photo: 'ready' };
          },
          fail: async () => {},
        },
      });
      try {
        await replace(id, command);
        if (size === 1281) throw Error('INVALID_PHOTO_ACCEPTED');
      } catch (error) {
        if (size !== 1281 || (error as Error).message !== 'INVALID_IMAGE')
          throw error;
      }
      if (published !== (size === 800)) throw Error('PUBLICATION_ORDER');
    },
  );
