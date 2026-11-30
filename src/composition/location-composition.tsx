import { useState, type ReactNode } from 'react';
import { ShopLocationContext } from '../shared/ui/shop-location-context';
import {
  LocationEditorWeb,
  LocationPublicWeb,
} from '../features/shop-location/presentation/location.web';
import { browserGeolocation } from '../features/shop-location/infrastructure/geolocation.web';
import type { LocationGateway } from '../features/shop-location/application/location';
import { useAuth } from '../features/authentication/presentation/use-auth';
import { MapRuntimeContext } from '../features/shop-location/presentation/map-runtime-context';
import { mountMap } from '../features/shop-location/infrastructure/maplibre.web';
export function LocationComposition({
  gateway,
  children,
}: {
  gateway?: LocationGateway;
  children: ReactNode;
}) {
  const auth = useAuth(),
    [version, setVersion] = useState(0),
    scope =
      auth.kind === 'ready'
        ? auth.identity.userId + ':' + auth.generation
        : null;
  return (
    <MapRuntimeContext.Provider value={mountMap}>
      {gateway && (
        <link rel="stylesheet" href="/vendor/maplibre-gl-6.20.0.css" />
      )}
      <ShopLocationContext.Provider
        value={{
          editor:
            gateway && scope
              ? (shop) => (
                  <LocationEditorWeb
                    key={scope + shop}
                    gateway={gateway}
                    shop={shop}
                    geolocation={browserGeolocation}
                    onSaved={() => setVersion((v) => v + 1)}
                  />
                )
              : null,
          render:
            gateway && scope
              ? (shop, address, fallback) => (
                  <LocationPublicWeb
                    key={scope + shop + version}
                    gateway={gateway}
                    shop={shop}
                    address={address}
                    fallback={fallback}
                  />
                )
              : null,
        }}
      >
        {children}
      </ShopLocationContext.Provider>
    </MapRuntimeContext.Provider>
  );
}
