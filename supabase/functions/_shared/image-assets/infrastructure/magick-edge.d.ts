// Narrow byte-only declaration for the pinned 0.0.46 distribution. No browser
// Canvas globals or SDK types are introduced into domain/application.
interface Pixels {
  toByteArray(
    x: number,
    y: number,
    width: number,
    height: number,
    mapping: string,
  ): Uint8Array | null;
}
interface Image {
  readonly width: number;
  readonly height: number;
  onWarning?: (event: { message: string }) => void;
  autoOrient(): void;
  strip(): void;
  quality: number;
  resize(width: number, height: number): void;
  crop(width: number, height: number, gravity: number): void;
  extent(width: number, height: number, gravity: number): void;
  backgroundColor: object;
  readonly settings: {
    setDefine(format: string, name: string, value: boolean): void;
  };
  getPixels<T>(read: (pixels: Pixels) => T): T;
  write<T>(format: string, read: (bytes: Uint8Array) => T): T;
}
export declare const MagickFormat: { Png: string; Jpeg: string; WebP: string };
export declare const Gravity: { Center: number };
export declare const MagickColors: { readonly Transparent: object };
export declare const ConfigurationFiles: {
  readonly default: { policy: { data: string } };
};
export declare function initializeImageMagick(
  bytes: Uint8Array,
  configuration: { policy: { data: string } },
): Promise<void>;
export declare const ResourceLimits: {
  memory: bigint;
  disk: bigint;
  area: bigint;
  width: bigint;
  height: bigint;
  listLength: bigint;
  time: bigint;
};
export declare const MagickImageInfo: {
  create(bytes: Uint8Array): { width: number; height: number };
};
export declare const ImageMagick: {
  readCollection<T>(
    bytes: Uint8Array,
    format: string,
    read: (images: readonly Image[]) => T,
  ): T;
  read<T>(bytes: Uint8Array, format: string, read: (image: Image) => T): T;
};
