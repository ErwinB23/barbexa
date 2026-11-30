import { coordinates, LocationError } from '../domain/location';
import type { GeolocationPort } from '../application/location';
export const browserGeolocation: GeolocationPort = {
  locate: () =>
    new Promise((resolve, reject) => {
      if (!globalThis.navigator?.geolocation) {
        reject(new LocationError('GEO_UNAVAILABLE'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) => {
          try {
            resolve(
              coordinates(position.coords.latitude, position.coords.longitude)!,
            );
          } catch {
            reject(new LocationError('GEO_UNAVAILABLE'));
          }
        },
        (error) =>
          reject(
            new LocationError(
              error.code === 1 ? 'GEO_DENIED' : 'GEO_UNAVAILABLE',
            ),
          ),
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
      );
    }),
};
