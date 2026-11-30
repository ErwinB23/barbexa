import { createContext, type ReactNode } from 'react';
export const ShopPhotoContext = createContext<{
  render: ((shopId: string, name: string) => ReactNode) | null;
  profile: ((shopId: string, name: string) => ReactNode) | null;
  editor: ((shopId: string) => ReactNode) | null;
}>({ render: null, profile: null, editor: null });
