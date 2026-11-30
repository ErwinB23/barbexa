import { createContext, type ReactNode } from 'react';
export const ShopLocationContext = createContext<{
  render:
    ((shop: string, address: string, fallback: ReactNode) => ReactNode) | null;
  editor: ((shop: string) => ReactNode) | null;
}>({ render: null, editor: null });
