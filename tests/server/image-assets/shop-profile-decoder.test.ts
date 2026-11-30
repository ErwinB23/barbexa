import { createShopProfileImageValidator } from '../../../supabase/functions/_shared/image-assets/infrastructure/image-validation-adapter.ts';
// @deno-types="../../../supabase/functions/_shared/image-assets/infrastructure/magick-edge.d.ts"
import {
  ImageMagick,
  MagickFormat,
  Gravity,
} from '../../../supabase/functions/_shared/image-assets/infrastructure/vendor/magick/index.js';
Deno.test(
  'shop profile fits without crop, padding stays transparent and logo pixels are preserved',
  async () => {
    const input = await Deno.readFile(
      new URL('../../fixtures/image-assets/synthetic-qr.png', import.meta.url),
    );
    await createShopProfileImageValidator().validate(input);
    for (const [width, height] of [
      [128, 222],
      [222, 128],
    ]) {
      const rectangle = ImageMagick.read(input, MagickFormat.Png, (image) => {
        image.crop(width, height, Gravity.Center);
        return image.write(MagickFormat.Png, (b) => new Uint8Array(b));
      });
      const result =
        await createShopProfileImageValidator().validate(rectangle);
      if (
        result.width !== 222 ||
        result.height !== 222 ||
        result.bytes.length > 1048576
      )
        throw Error('SQUARE_PROFILE_LIMITS');
      const original = ImageMagick.read(rectangle, MagickFormat.Png, (image) =>
        image.getPixels((p) => p.toByteArray(0, 0, width, height, 'RGBA')),
      );
      const full = ImageMagick.read(result.bytes, MagickFormat.WebP, (image) =>
        image.getPixels((p) => p.toByteArray(0, 0, 222, 222, 'RGBA')),
      );
      if (!original || !full || full[3] !== 0)
        throw Error('TRANSPARENT_PADDING');
      const left = Math.floor((222 - width) / 2),
        top = Math.floor((222 - height) / 2);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
          for (let c = 0; c < 4; c++)
            if (
              original[(y * width + x) * 4 + c] !==
              full[((y + top) * 222 + x + left) * 4 + c]
            )
              throw Error('LOGO_PIXELS_CHANGED');
    }
  },
);
Deno.test('large profile fits 512 square', async () => {
  const bytes = await Deno.readFile(
    new URL('../../fixtures/image-assets/synthetic-2048.png', import.meta.url),
  );
  const image = await createShopProfileImageValidator().validate(bytes);
  if (image.width !== 512 || image.height !== 512)
    throw Error('PROFILE_DIMENSIONS');
});
for (const file of [
  'synthetic-qr.jpg',
  'synthetic-qr.webp',
  'synthetic-animated.png',
  'synthetic-truncated.jpg',
  'synthetic-unsupported.gif',
])
  Deno.test('shop profile validates real format: ' + file, async () => {
    const bytes = await Deno.readFile(
      new URL('../../fixtures/image-assets/' + file, import.meta.url),
    );
    if (file === 'synthetic-qr.jpg' || file === 'synthetic-qr.webp') {
      const output = await createShopProfileImageValidator().validate(bytes);
      if (output.width !== output.height) throw Error('SQUARE');
    } else {
      let error = '';
      try {
        await createShopProfileImageValidator().validate(bytes);
      } catch (e) {
        error = (e as Error).message;
      }
      if (!['INVALID_IMAGE', 'UNSUPPORTED_IMAGE'].includes(error))
        throw Error('UNSAFE_LOGO_ACCEPTED');
    }
  });
