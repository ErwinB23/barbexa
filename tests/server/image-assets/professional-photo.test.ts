import { imageCommand } from '../../../supabase/functions/_shared/image-assets/domain/types.ts';
import { createImageHandler } from '../../../supabase/functions/_shared/image-assets/presentation/image-handler.ts';
const id = '11111111-1111-4111-8111-111111111111';
const command = {
  action: 'read-professional-photo',
  barbershopId: id,
  barberId: id,
};
Deno.test(
  'professional photo reads have a closed contextual contract without user identity',
  () => {
    imageCommand(command);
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
      if (!denied) throw Error('IDENTITY_PARAMETER_ACCEPTED');
    }
  },
);
Deno.test(
  'professional image handler emits private WebP and passes verified actor only',
  async () => {
    const handler = createImageHandler({
      verify: async () => ({ userId: id }),
      allowedOrigins: [],
      execute: async () => {
        throw Error('CONTROL_PATH');
      },
      read: async (actor, input) => {
        if (actor !== id || input.barberId !== id) throw Error('CONTEXT');
        return { state: 'ready', bytes: new Uint8Array([1]), revision: '1' };
      },
    });
    const response = await handler(
      new Request('http://local', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer synthetic',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
      }),
    );
    if (
      response.status !== 200 ||
      response.headers.get('Content-Type') !== 'image/webp' ||
      response.headers.get('Cache-Control') !== 'no-store'
    )
      throw Error('PRIVATE_RESPONSE');
  },
);
