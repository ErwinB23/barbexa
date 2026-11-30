import { useEffect, useState } from 'react';
import type { ImageGateway } from '../application/image-gateway';
import {
  galleryConfiguration,
  type GalleryConfiguration,
} from '../application/gallery';
export function useGalleryImages(
  gateway: ImageGateway,
  shopId: string,
  context: 'administration' | 'catalog',
  revision: number,
) {
  const [state, setState] = useState<{
    epoch: number;
    phase: 'loading' | 'ready' | 'error';
    config: GalleryConfiguration | null;
    urls: Record<string, string>;
    failed: string[];
  }>({ epoch: revision, phase: 'loading', config: null, urls: {}, failed: [] });
  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    void (async () => {
      const config = galleryConfiguration(
        await gateway.control({
          action: 'list-shop-gallery',
          barbershopId: shopId,
          context,
        }),
      );
      if (!active) return;
      setState({
        epoch: revision,
        phase: 'ready',
        config,
        urls: {},
        failed: [],
      });
      // Bounded gallery; sequential downloads keep memory/network use predictable.
      for (const image of config.images) {
        if (!active) return;
        try {
          const result = await gateway.read({
            action: 'read-gallery-photo',
            barbershopId: shopId,
            context,
            imageId: image.imageId,
          });
          if (!active) return;
          if (!result.bytes) throw Error('PHOTO_UNAVAILABLE');
          const url = URL.createObjectURL(
            new Blob([result.bytes as Uint8Array<ArrayBuffer>], {
              type: 'image/webp',
            }),
          );
          urls.push(url);
          setState((previous) => ({
            ...previous,
            urls: { ...previous.urls, [image.imageId]: url },
          }));
        } catch {
          if (active)
            setState((previous) => ({
              ...previous,
              failed: [...previous.failed, image.imageId],
            }));
        }
      }
    })().catch(() => {
      if (active)
        setState({
          epoch: revision,
          phase: 'error',
          config: null,
          urls: {},
          failed: [],
        });
    });
    return () => {
      active = false;
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, [gateway, shopId, context, revision]);
  return state.epoch === revision
    ? state
    : {
        phase: 'loading' as const,
        config: null,
        urls: {} as Record<string, string>,
        failed: [] as string[],
      };
}
