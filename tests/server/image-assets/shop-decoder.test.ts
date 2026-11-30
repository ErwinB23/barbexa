import { createShopImageValidator } from '../../../supabase/functions/_shared/image-assets/infrastructure/image-validation-adapter.ts';
for (const name of ['synthetic-qr.jpg', 'synthetic-2048.png'])
  Deno.test(
    'shop cover is horizontal WebP without enlargement: ' + name,
    async () => {
      const bytes = await Deno.readFile(
        new URL('../../fixtures/image-assets/' + name, import.meta.url),
      );
      const image = await createShopImageValidator().validate(bytes);
      if (
        image.width * 9 !== image.height * 16 ||
        image.width > 1280 ||
        image.height > 720 ||
        image.bytes.length > 1048576 ||
        String.fromCharCode(...image.bytes.subarray(8, 12)) !== 'WEBP'
      )
        throw Error('COVER_LIMITS');
      if (name.includes('qr') && image.width > 222) throw Error('UPSCALED');
    },
  );

for (const file of [
  'synthetic-truncated.jpg',
  'synthetic-animated.png',
  'synthetic-unsupported.gif',
])
  Deno.test('shop decoder rejects ' + file, async () => {
    const bytes = await Deno.readFile(
      new URL('../../fixtures/image-assets/' + file, import.meta.url),
    );
    let rejected = false;
    try {
      await createShopImageValidator().validate(bytes);
    } catch (e) {
      rejected = ['INVALID_IMAGE', 'UNSUPPORTED_IMAGE'].includes(
        (e as Error).message,
      );
    }
    if (!rejected) throw Error('UNSAFE_COVER_ACCEPTED');
  });
