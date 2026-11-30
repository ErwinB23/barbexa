import { useCallback, type ReactNode } from 'react';
import { useAuth } from '../features/authentication/presentation/use-auth';
import type { FavoritesGateway } from '../features/favorites/application/favorites';
import { FavoritesWeb } from '../features/favorites/presentation/favorites.web';
import { ShopCardWeb } from '../features/reservations/presentation/shop-card.web';
export function FavoritesComposition({
  gateway,
  children,
}: {
  gateway?: FavoritesGateway;
  children: ReactNode;
}) {
  const auth = useAuth();
  const identity =
    auth.kind === 'ready' ? auth.identity.userId + ':' + auth.generation : null;
  const scope = useCallback(() => identity, [identity]);
  return gateway && identity ? (
    <FavoritesWeb
      key={identity}
      gateway={gateway}
      scope={scope}
      renderCard={(shop, onOpen) => (
        <ShopCardWeb key={shop.barbershopId} shop={shop} onOpen={onOpen} />
      )}
    >
      {children}
    </FavoritesWeb>
  ) : (
    children
  );
}
