import { createImageValidator } from '../../../supabase/functions/_shared/image-assets/infrastructure/image-validation-adapter.ts';
function expect(value: unknown, message: string): asserts value {
  if (!value) throw Error(message);
}
const validator = createImageValidator();
Deno.test(
  'a JPEG followed by appended data and a forged final EOI is rejected',
  async () => {
    const original = await Deno.readFile(
      new URL('../../fixtures/image-assets/synthetic-qr.jpg', import.meta.url),
    );
    const bytes = new Uint8Array(original.length + 6);
    bytes.set(original);
    bytes.set([65, 66, 67, 68, 255, 217], original.length);
    let message = '';
    try {
      await validator.validate(bytes);
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message === 'INVALID_IMAGE', 'APPENDED_DATA_ACCEPTED');
  },
);
for (const [file, mime] of [
  ['synthetic-qr.png', 'image/png'],
  ['synthetic-qr.jpg', 'image/jpeg'],
  ['synthetic-qr.webp', 'image/webp'],
  ['synthetic-2048.png', 'image/png'],
])
  Deno.test(
    `the real decoder canonicalizes ${file} without reducing pixels`,
    async () => {
      const bytes = await Deno.readFile(
        new URL(`../../fixtures/image-assets/${file}`, import.meta.url),
      );
      const result = await validator.validate(bytes);
      expect(result.inputMime === mime, 'REAL_FORMAT');
      expect(result.bytes.length > 0, 'OUTPUT');
      expect(result.width === (file.includes('2048') ? 2048 : 222), 'WIDTH');
      expect(result.height === result.width, 'HEIGHT');
      expect(/^[a-f0-9]{64}$/.test(result.outputSha256), 'SHA256');
      expect(
        result.bytes[0] === 137 && result.bytes[1] === 80,
        'PNG_SIGNATURE',
      );
    },
  );
for (const file of [
  'synthetic-truncated.jpg',
  'synthetic-animated.png',
  'synthetic-unsupported.gif',
])
  Deno.test(`the real decoder rejects ${file}`, async () => {
    const bytes = await Deno.readFile(
      new URL(`../../fixtures/image-assets/${file}`, import.meta.url),
    );
    let message = '';
    try {
      await validator.validate(bytes);
    } catch (e) {
      message = (e as Error).message;
    }
    expect(
      ['INVALID_IMAGE', 'UNSUPPORTED_IMAGE'].includes(message),
      'SAFE_REJECTION: ' + message,
    );
  });
Deno.test(
  'empty and oversized input is rejected before initialization or decoding',
  async () => {
    for (const bytes of [new Uint8Array(), new Uint8Array(5242881)]) {
      let message = '';
      try {
        await validator.validate(bytes);
      } catch (e) {
        message = (e as Error).message;
      }
      expect(
        ['INVALID_IMAGE', 'IMAGE_TOO_LARGE'].includes(message),
        'BYTE_LIMIT: ' + message,
      );
    }
  },
);
