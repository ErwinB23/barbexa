import { createPersonalImageValidator } from '../../../supabase/functions/_shared/image-assets/infrastructure/image-validation-adapter.ts';
for (const name of ['synthetic-qr.jpg', 'synthetic-2048.png'])
  Deno.test('personal WebP is bounded and decodable: ' + name, async () => {
    const bytes = await Deno.readFile(
      new URL('../../fixtures/image-assets/' + name, import.meta.url),
    );
    const result = await createPersonalImageValidator().validate(bytes);
    if (
      result.width > 512 ||
      result.height > 512 ||
      result.bytes.length > 524288 ||
      String.fromCharCode(...result.bytes.subarray(8, 12)) !== 'WEBP'
    )
      throw Error('PHOTO_LIMITS');
    if (name.includes('qr') && result.width !== 222) throw Error('UPSCALED');
    if (!/^[a-f0-9]{64}$/.test(result.outputSha256)) throw Error('DIGEST');
  });
