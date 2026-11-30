import { createContext, type ReactNode } from 'react';
export interface FavoriteShopIdentity {
  barbershopId: string;
  name: string;
  address: string;
  publicContact: string;
  publicationState: 'published' | 'paused';
}
export const ShopFavoritesContext = createContext<{
  heart: ((shop: FavoriteShopIdentity) => ReactNode) | null;
  home: ((onOpen: (shop: string) => void) => ReactNode) | null;
}>({ heart: null, home: null });
