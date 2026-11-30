export class ImageError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
export type ImageMime = 'image/png' | 'image/jpeg' | 'image/webp';
export interface ImageDeclaration {
  readonly mime: ImageMime;
  readonly bytes: number;
}
export function imageDeclaration(value: unknown): ImageDeclaration {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new ImageError('INVALID_IMAGE');
  const d = value as Record<string, unknown>;
  if (
    Object.keys(d).length !== 2 ||
    typeof d.mime !== 'string' ||
    !['image/png', 'image/jpeg', 'image/webp'].includes(d.mime) ||
    !Number.isInteger(d.bytes) ||
    Number(d.bytes) < 1 ||
    Number(d.bytes) > 5242880
  )
    throw new ImageError('INVALID_IMAGE');
  return Object.freeze({ mime: d.mime as ImageMime, bytes: Number(d.bytes) });
}
