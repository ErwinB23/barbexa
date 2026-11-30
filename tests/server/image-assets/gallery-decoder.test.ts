import { createGalleryImageValidator } from '../../../supabase/functions/_shared/image-assets/infrastructure/image-validation-adapter.ts';
// @deno-types="../../../supabase/functions/_shared/image-assets/infrastructure/magick-edge.d.ts"
import {
  ImageMagick,
  MagickFormat,
  Gravity,
} from '../../../supabase/functions/_shared/image-assets/infrastructure/vendor/magick/index.js';
for (const file of ['synthetic-qr.jpg', 'synthetic-2048.png'])
  Deno.test(
    'gallery preserves aspect ratio without enlargement: ' + file,
    async () => {
      const input = await Deno.readFile(
        new URL('../../fixtures/image-assets/' + file, import.meta.url),
      );
      const image = await createGalleryImageValidator().validate(input);
      const size = file.includes('2048') ? 1280 : 222;
      if (
        image.width !== size ||
        image.height !== size ||
        image.bytes.length > 1048576 ||
        String.fromCharCode(...image.bytes.subarray(8, 12)) !== 'WEBP'
      )
        throw Error('GALLERY_DIMENSIONS');
    },
  );
Deno.test(
  'gallery accepts portrait and landscape without a forced crop or enlargement',
  async () => {
    const bytes = await Deno.readFile(
      new URL('../../fixtures/image-assets/synthetic-qr.png', import.meta.url),
    );
    await createGalleryImageValidator().validate(bytes);
    for (const [width, height] of [
      [128, 222],
      [222, 128],
    ]) {
      const rectangle = ImageMagick.read(bytes, MagickFormat.Png, (image) => {
        image.crop(width, height, Gravity.Center);
        return image.write(MagickFormat.Png, (data) => new Uint8Array(data));
      });
      const result = await createGalleryImageValidator().validate(rectangle);
      if (result.width !== width || result.height !== height)
        throw Error('PHOTO_ASPECT_RATIO_CHANGED');
    }
  },
);
for (const file of [
  'synthetic-qr.webp',
  'synthetic-animated.png',
  'synthetic-truncated.jpg',
  'synthetic-unsupported.gif',
])
  Deno.test('gallery real-format validation: ' + file, async () => {
    const bytes = await Deno.readFile(
      new URL('../../fixtures/image-assets/' + file, import.meta.url),
    );
    let result = null,
      error = '';
    try {
      result = await createGalleryImageValidator().validate(bytes);
    } catch (e) {
      error = (e as Error).message;
    }
    if (
      file === 'synthetic-qr.webp'
        ? !result
        : !['INVALID_IMAGE', 'UNSUPPORTED_IMAGE'].includes(error)
    )
      throw Error('FORMAT_POLICY');
  });
