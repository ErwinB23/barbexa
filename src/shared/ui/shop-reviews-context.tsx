import { createContext, type ReactNode } from 'react';
export const ShopReviewsContext = createContext<{
  render: ((shop: string) => ReactNode) | null;
  invite: ((shop: string) => ReactNode) | null;
}>({ render: null, invite: null });
