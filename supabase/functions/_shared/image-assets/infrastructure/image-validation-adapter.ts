import type { ImageValidationGateway } from '../application/lifecycle.ts';
import { ImageError, type ImageMime } from '../domain/types.ts';
// Edge uses the byte-only surface; upstream also declares browser Canvas APIs.
// @deno-types="./magick-edge.d.ts"
import {
  ConfigurationFiles,
  Gravity,
  ImageMagick,
  initializeImageMagick,
  MagickFormat,
  MagickColors,
  MagickImageInfo,
  ResourceLimits,
} from './vendor/magick/index.js';

let initialization: Promise<void> | null = null;
let busy = false;
const digest = async (bytes: Uint8Array) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>),
    ),
    (v) => v.toString(16).padStart(2, '0'),
  ).join('');
const label = (bytes: Uint8Array, start: number) =>
  String.fromCharCode(...bytes.subarray(start, start + 4));
interface PixelImage {
  readonly width: number;
  readonly height: number;
  getPixels<T>(
    read: (pixels: {
      toByteArray(
        x: number,
        y: number,
        width: number,
        height: number,
        mapping: string,
      ): Uint8Array | null;
    }) => T,
  ): T;
}
async function pixelDigest(image: PixelImage) {
  const pixels = image.getPixels((p) =>
    p.toByteArray(0, 0, image.width, image.height, 'RGBA'),
  );
  if (!pixels) throw new ImageError('INVALID_IMAGE');
  return digest(pixels);
}
// ImageMagick can legally ignore bytes after JPEG EOI. Our upload contract
// accepts exactly one complete file, so parse marker boundaries first. Bytes
// inside metadata/entropy are never mistaken for an EOI or a second image.
function completeJpeg(bytes: Uint8Array): boolean {
  let offset = 2,
    entropy = false,
    scan = false;
  while (offset < bytes.length) {
    if (entropy) {
      while (offset < bytes.length && bytes[offset] !== 255) offset++;
    }
    if (offset >= bytes.length || bytes[offset++] !== 255) return false;
    while (offset < bytes.length && bytes[offset] === 255) offset++;
    if (offset >= bytes.length) return false;
    const marker = bytes[offset++];
    if (marker === 0) {
      if (!entropy) return false;
      continue;
    }
    if (marker >= 208 && marker <= 215) {
      if (!entropy) return false;
      continue;
    }
    if (marker === 217) return scan && offset === bytes.length;
    if (marker === 216) return false;
    if (marker === 1) continue;
    if (offset + 2 > bytes.length) return false;
    const length = (bytes[offset] << 8) | bytes[offset + 1];
    if (length < 2 || offset + length > bytes.length) return false;
    if (marker === 218) {
      scan = true;
      entropy = true;
    } else if (marker !== 220) entropy = false;
    offset += length;
  }
  return false;
}
function formatOf(bytes: Uint8Array): ImageMime {
  if (
    bytes.length >= 33 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)
  ) {
    let offset = 8,
      end = false;
    while (offset + 12 <= bytes.length) {
      const size = new DataView(
        bytes.buffer,
        bytes.byteOffset + offset,
        4,
      ).getUint32(0);
      if (size > bytes.length - offset - 12)
        throw new ImageError('INVALID_IMAGE');
      const name = label(bytes, offset + 4);
      if ((offset === 8 && (name !== 'IHDR' || size !== 13)) || name === 'acTL')
        throw new ImageError('INVALID_IMAGE');
      offset += size + 12;
      if (name === 'IEND') {
        end = size === 0;
        break;
      }
    }
    if (!end || offset !== bytes.length) throw new ImageError('INVALID_IMAGE');
    return 'image/png';
  }
  if (bytes[0] === 255 && bytes[1] === 216) {
    if (bytes.length < 4 || !completeJpeg(bytes))
      throw new ImageError('INVALID_IMAGE');
    return 'image/jpeg';
  }
  if (
    bytes.length >= 20 &&
    label(bytes, 0) === 'RIFF' &&
    label(bytes, 8) === 'WEBP'
  ) {
    if (
      new DataView(bytes.buffer, bytes.byteOffset + 4, 4).getUint32(0, true) !==
      bytes.length - 8
    )
      throw new ImageError('INVALID_IMAGE');
    let offset = 12;
    while (offset + 8 <= bytes.length) {
      const name = label(bytes, offset);
      const size = new DataView(
        bytes.buffer,
        bytes.byteOffset + offset + 4,
        4,
      ).getUint32(0, true);
      if (
        name === 'ANIM' ||
        name === 'ANMF' ||
        (name === 'VP8X' && (bytes[offset + 8] & 2) !== 0)
      )
        throw new ImageError('INVALID_IMAGE');
      offset += 8 + size + (size % 2);
      if (offset > bytes.length) throw new ImageError('INVALID_IMAGE');
    }
    if (offset !== bytes.length) throw new ImageError('INVALID_IMAGE');
    return 'image/webp';
  }
  throw new ImageError('UNSUPPORTED_IMAGE');
}
function dimensions(width: number, height: number) {
  if (
    width < 128 ||
    height < 128 ||
    width > 4096 ||
    height > 4096 ||
    width * height > 4194304
  )
    throw new ImageError('IMAGE_LIMITS_EXCEEDED');
}
function initialize() {
  if (!initialization)
    initialization = (async () => {
      const files = ConfigurationFiles.default;
      files.policy.data = `<?xml version="1.0"?><policymap>
<policy domain="delegate" rights="none" pattern="*"/>
<policy domain="coder" rights="none" pattern="*"/>
<policy domain="coder" rights="read|write" pattern="{PNG,JPEG,WEBP}"/>
<policy domain="resource" name="memory" value="192MiB"/>
<policy domain="resource" name="map" value="0"/><policy domain="resource" name="disk" value="0"/>
<policy domain="resource" name="width" value="4097"/><policy domain="resource" name="height" value="4097"/>
<policy domain="resource" name="list-length" value="4"/><policy domain="resource" name="time" value="2"/>
</policymap>`;
      await initializeImageMagick(
        await Deno.readFile(
          new URL('./vendor/magick/magick.wasm', import.meta.url),
        ),
        files,
      );
      ResourceLimits.memory = 192n * 1024n * 1024n;
      ResourceLimits.disk = 0n;
      ResourceLimits.area = 4194305n;
      ResourceLimits.width = 4097n;
      ResourceLimits.height = 4097n;
      ResourceLimits.listLength = 4n;
      ResourceLimits.time = 2n;
    })().catch(() => {
      initialization = null;
      throw new ImageError('VALIDATION_UNAVAILABLE');
    });
  return initialization;
}
export function createImageValidator(): ImageValidationGateway {
  return {
    async validate(bytes) {
      if (bytes.length === 0) throw new ImageError('INVALID_IMAGE');
      if (bytes.length > 5242880) throw new ImageError('IMAGE_TOO_LARGE');
      const inputMime = formatOf(bytes);
      if (busy) throw new ImageError('VALIDATION_UNAVAILABLE');
      busy = true;
      try {
        await initialize();
        const info = MagickImageInfo.create(bytes);
        dimensions(info.width, info.height);
        const format =
          inputMime === 'image/png'
            ? MagickFormat.Png
            : inputMime === 'image/jpeg'
              ? MagickFormat.Jpeg
              : MagickFormat.WebP;
        let encoded: Uint8Array | null = null,
          width = 0,
          height = 0,
          pixelsBefore = '';
        await ImageMagick.readCollection(bytes, format, async (images) => {
          if (images.length !== 1) throw new ImageError('INVALID_IMAGE');
          const image = images[0];
          image.onWarning = () => {
            throw new ImageError('INVALID_IMAGE');
          };
          image.autoOrient();
          width = image.width;
          height = image.height;
          dimensions(width, height);
          // The RGBA view leaves this helper's scope before PNG encoding starts.
          pixelsBefore = await pixelDigest(image);
          image.strip();
          encoded = image.write(
            MagickFormat.Png,
            (output) => new Uint8Array(output),
          );
        });
        if (!encoded) throw new ImageError('INVALID_IMAGE');
        const output: Uint8Array = encoded;
        if (output.length > 5242880) throw new ImageError('IMAGE_TOO_LARGE');
        const pixelsAfter = await ImageMagick.read(
          output,
          MagickFormat.Png,
          async (image) => {
            if (image.width !== width || image.height !== height)
              throw new ImageError('INVALID_IMAGE');
            return pixelDigest(image);
          },
        );
        if (pixelsAfter !== pixelsBefore) throw new ImageError('INVALID_IMAGE');
        return {
          bytes: output,
          width,
          height,
          inputMime,
          inputSha256: await digest(bytes),
          outputSha256: await digest(output),
        };
      } catch (error) {
        if (error instanceof ImageError) throw error;
        throw new ImageError('INVALID_IMAGE');
      } finally {
        busy = false;
      }
    },
  };
}

// Reuse the complete, bounded decoder and metadata removal of 019. Photos may
// be resized/compressed; the QR validator above keeps its lossless semantics.
export function createPersonalImageValidator(): ImageValidationGateway {
  const source = createImageValidator();
  return {
    async validate(bytes) {
      const validated = await source.validate(bytes);
      const output = ImageMagick.read(
        validated.bytes,
        MagickFormat.Png,
        (image) => {
          const scale = Math.min(1, 512 / image.width, 512 / image.height);
          image.resize(
            Math.max(1, Math.floor(image.width * scale)),
            Math.max(1, Math.floor(image.height * scale)),
          );
          image.quality = 80;
          image.strip();
          return image.write(MagickFormat.WebP, (data) => new Uint8Array(data));
        },
      );
      const info = MagickImageInfo.create(output);
      if (
        info.width < 1 ||
        info.height < 1 ||
        info.width > 512 ||
        info.height > 512 ||
        output.length < 1 ||
        output.length > 524288
      )
        throw new ImageError('IMAGE_LIMITS_EXCEEDED');
      return {
        ...validated,
        bytes: output,
        width: info.width,
        height: info.height,
        outputSha256: await digest(output),
      };
    },
  };
}

export function createShopImageValidator(): ImageValidationGateway {
  return createCommercialImageValidator(false);
}
export function createGalleryImageValidator(): ImageValidationGateway {
  return createCommercialImageValidator(true);
}
export function createShopProfileImageValidator(): ImageValidationGateway {
  return createCommercialImageValidator(false, true);
}
function createCommercialImageValidator(
  gallery: boolean,
  profile = false,
): ImageValidationGateway {
  return {
    async validate(bytes) {
      if (!bytes.length) throw new ImageError('INVALID_IMAGE');
      if (bytes.length > 5242880) throw new ImageError('IMAGE_TOO_LARGE');
      const inputMime = formatOf(bytes);
      if (busy) throw new ImageError('VALIDATION_UNAVAILABLE');
      busy = true;
      try {
        await initialize();
        const info = MagickImageInfo.create(bytes);
        dimensions(info.width, info.height);
        const format =
          inputMime === 'image/png'
            ? MagickFormat.Png
            : inputMime === 'image/jpeg'
              ? MagickFormat.Jpeg
              : MagickFormat.WebP;
        let width = 0,
          height = 0;
        const output = ImageMagick.readCollection(bytes, format, (images) => {
          if (images.length !== 1) throw new ImageError('INVALID_IMAGE');
          const image = images[0];
          image.onWarning = () => {
            throw new ImageError('INVALID_IMAGE');
          };
          image.autoOrient();
          dimensions(image.width, image.height);
          if (profile) {
            const scale = Math.min(1, 512 / image.width, 512 / image.height);
            image.resize(
              Math.max(1, Math.floor(image.width * scale)),
              Math.max(1, Math.floor(image.height * scale)),
            );
            const side = Math.max(image.width, image.height);
            image.backgroundColor = MagickColors.Transparent;
            image.extent(side, side, Gravity.Center);
            image.settings.setDefine(MagickFormat.WebP, 'lossless', true);
            image.settings.setDefine(MagickFormat.WebP, 'exact', true);
          } else if (gallery) {
            const scale = Math.min(1, 1280 / image.width, 1280 / image.height);
            image.resize(
              Math.max(1, Math.floor(image.width * scale)),
              Math.max(1, Math.floor(image.height * scale)),
            );
          } else {
            const units = Math.floor(
              Math.min(image.width / 16, image.height / 9),
            );
            image.crop(units * 16, units * 9, Gravity.Center);
            const target = Math.min(units, 80);
            image.resize(target * 16, target * 9);
          }
          width = image.width;
          height = image.height;
          image.quality = 80;
          image.strip();
          return image.write(MagickFormat.WebP, (data) => new Uint8Array(data));
        });
        if (
          (!gallery && !profile && width * 9 !== height * 16) ||
          (profile && width !== height) ||
          width > (profile ? 512 : 1280) ||
          height > (profile ? 512 : gallery ? 1280 : 720) ||
          width < (gallery || profile ? 1 : 16) ||
          output.length < 1 ||
          output.length > 1048576
        )
          throw new ImageError('IMAGE_LIMITS_EXCEEDED');
        return {
          bytes: output,
          width,
          height,
          inputMime,
          inputSha256: await digest(bytes),
          outputSha256: await digest(output),
        };
      } catch (error) {
        if (error instanceof ImageError) throw error;
        throw new ImageError('INVALID_IMAGE');
      } finally {
        busy = false;
      }
    },
  };
}
