import { mapProvider } from './map-provider.web';
import type { Coordinates } from '../domain/location';
export async function mountMap(
  container: HTMLElement,
  options: {
    point: Coordinates | null;
    interactive: boolean;
    select?: (point: Coordinates) => void;
    ready: () => void;
    error: () => void;
  },
) {
  const lib = await import('maplibre-gl');
  lib.setWorkerUrl(mapProvider.worker);
  const map = new lib.Map({
    container,
    style: mapProvider.style,
    center: options.point
      ? [options.point.longitude, options.point.latitude]
      : [0, 0],
    zoom: options.point ? 15 : 1,
    interactive: options.interactive,
    attributionControl: false,
    renderWorldCopies: false,
  });
  try {
    map.addControl(
      new lib.AttributionControl({
        compact: true,
      }),
      'bottom-right',
    );
    if (options.interactive)
      map.addControl(
        new lib.NavigationControl({ showCompass: false }),
        'top-right',
      );
    let marker: InstanceType<typeof lib.Marker> | null = null,
      removed = false;
    const point = (p: Coordinates | null) => {
      if (removed) return;
      if (!p) {
        marker?.remove();
        marker = null;
        return;
      }
      if (!marker) {
        marker = new lib.Marker({
          color: '#956325',
          draggable: !!options.select,
        })
          .setLngLat([p.longitude, p.latitude])
          .addTo(map);
        marker.on('dragend', () => {
          const at = marker!.getLngLat();
          options.select?.({ latitude: at.lat, longitude: at.lng });
        });
      } else marker.setLngLat([p.longitude, p.latitude]);
    };
    point(options.point);
    let loaded = false;
    map.on('load', () => {
      loaded = true;
      options.ready();
    });
    let fallbackUsed = false;
    map.on('error', () => {
      // Fallback only for initial style-load failure; tile errors after load do
      // not reset the selected style or viewport.
      if (!fallbackUsed && !loaded) {
        fallbackUsed = true;
        map.setStyle(mapProvider.fallbackStyle);
      } else options.error();
    });
    if (options.select)
      map.on('click', (event) =>
        options.select?.({
          latitude: event.lngLat.lat,
          longitude: event.lngLat.lng,
        }),
      );
    const resize = new ResizeObserver(() => map.resize());
    resize.observe(container);
    return {
      update(p: Coordinates | null) {
        point(p);
        if (p)
          map.jumpTo({
            center: [p.longitude, p.latitude],
            zoom: Math.max(15, map.getZoom()),
          });
      },
      remove() {
        if (removed) return;
        removed = true;
        resize.disconnect();
        marker?.remove();
        map.remove();
      },
    };
  } catch (error) {
    map.remove();
    throw error;
  }
}
