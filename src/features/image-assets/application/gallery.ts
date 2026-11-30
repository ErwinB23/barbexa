import type { ImageGateway } from './image-gateway';
import type { SelectedImage } from './image-upload';
import { createPersonalPhoto } from './personal-photo';
import { ImageError } from '../domain/types';
export interface GalleryImage {
  readonly imageId: string;
  readonly width: number;
  readonly height: number;
}
export interface GalleryConfiguration {
  readonly revision: string;
  readonly photo: 'ready' | 'absent';
  readonly images: readonly GalleryImage[];
}
export type GalleryChange =
  | { kind: 'remove'; imageId: string }
  | { kind: 'reorder'; imageIds: readonly string[] };
export type GalleryStage =
  'preparing' | 'uploading' | 'processing' | 'recovering';
const uuid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
    value,
  );
export function galleryConfiguration(raw: unknown): GalleryConfiguration {
  const d = raw as Partial<GalleryConfiguration> | null;
  if (
    !d ||
    typeof d.revision !== 'string' ||
    !/^(0|[1-9][0-9]{0,17})$/.test(d.revision) ||
    !Array.isArray(d.images) ||
    d.images.length > 12 ||
    new Set(d.images.map((x) => x?.imageId)).size !== d.images.length ||
    d.images.some(
      (x) =>
        !x ||
        !uuid(x.imageId) ||
        !Number.isInteger(x.width) ||
        !Number.isInteger(x.height) ||
        x.width < 1 ||
        x.height < 1 ||
        x.width > 1280 ||
        x.height > 1280,
    ) ||
    d.photo !== (d.images.length ? 'ready' : 'absent')
  )
    throw new ImageError('STORAGE_UNAVAILABLE');
  return d as GalleryConfiguration;
}
export function galleryMove(
  ids: readonly string[],
  from: number,
  to: number,
): string[] {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    to < 0 ||
    from >= ids.length ||
    to >= ids.length
  )
    throw new ImageError('INVALID_INPUT');
  const result = [...ids],
    [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}
export function createGallery(
  gateway: ImageGateway,
  shopId: string,
  id: () => string,
) {
  let progress: ((stage: GalleryStage) => void) | undefined,
    busy = false;
  const aliases: Record<string, string> = {
    'prepare-personal-upload': 'prepare-gallery-upload',
    'save-personal-photo': 'save-gallery-photo',
    'get-personal-operation': 'get-gallery-operation',
  };
  const uploader = createPersonalPhoto(
    {
      identityScope: gateway.identityScope.bind(gateway),
      read: gateway.read.bind(gateway),
      upload: (descriptor, bytes, mime) => {
        progress?.('uploading');
        return gateway.upload(descriptor, bytes, mime);
      },
      control: (command) => {
        const action = aliases[String(command.action)];
        if (command.action === 'prepare-personal-upload')
          progress?.('preparing');
        if (command.action === 'save-personal-photo') progress?.('processing');
        if (command.action === 'get-personal-operation')
          progress?.('recovering');
        return gateway.control(
          action ? { ...command, action, barbershopId: shopId } : command,
        );
      },
    },
    id,
  );
  let pending: { scope: string; command: Record<string, unknown> } | null =
    null;
  const transient = (error: unknown) =>
    error instanceof ImageError &&
    ['STORAGE_UNAVAILABLE', 'VALIDATION_UNAVAILABLE'].includes(error.code);
  return {
    isPending: () => uploader.isPending() || pending !== null,
    async read(
      context: 'administration' | 'catalog',
    ): Promise<GalleryConfiguration> {
      return galleryConfiguration(
        await gateway.control({
          action: 'list-shop-gallery',
          barbershopId: shopId,
          context,
        }),
      );
    },
    async add(
      revision: string,
      image: SelectedImage,
      onStage?: (stage: GalleryStage) => void,
    ) {
      if (busy || pending) throw new ImageError('CONFLICT');
      busy = true;
      progress = onStage;
      try {
        return await uploader.save(revision, { kind: 'replace', image });
      } finally {
        busy = false;
        progress = undefined;
      }
    },
    async change(
      revision: string,
      change: GalleryChange,
    ): Promise<GalleryConfiguration> {
      if (busy || uploader.isPending()) throw new ImageError('CONFLICT');
      const scope = gateway.identityScope();
      if (!scope) throw new ImageError('UNAUTHENTICATED');
      if (!pending) {
        if (
          change.kind === 'remove'
            ? !uuid(change.imageId)
            : change.imageIds.length > 12 ||
              new Set(change.imageIds).size !== change.imageIds.length ||
              change.imageIds.some((value) => !uuid(value))
        )
          throw new ImageError('INVALID_INPUT');
        pending = {
          scope,
          command: {
            action: 'update-shop-gallery',
            barbershopId: shopId,
            requestId: id(),
            expectedRevision: revision,
            change,
          },
        };
      }
      busy = true;
      const operation = pending;
      try {
        if (operation.scope !== scope) throw new ImageError('UNAUTHENTICATED');
        let result: unknown;
        try {
          result = await gateway.control(operation.command);
        } catch (error) {
          if (!transient(error)) throw error;
          const receipt = (await gateway.control({
            action: 'get-gallery-operation',
            barbershopId: shopId,
            requestId: operation.command.requestId,
          })) as { state?: string; result?: unknown } | null;
          if (receipt?.state !== 'committed') throw error;
          result = receipt.result;
        }
        if (gateway.identityScope() !== scope)
          throw new ImageError('UNAUTHENTICATED');
        const config = galleryConfiguration(result);
        pending = null;
        return config;
      } catch (error) {
        if (!transient(error)) pending = null;
        throw error;
      } finally {
        busy = false;
      }
    },
  };
}
