import { createContext, type ReactNode } from 'react';
export const GalleryContext = createContext<{
  render: ((shopId: string, name: string) => ReactNode) | null;
  editor: ((shopId: string) => ReactNode) | null;
}>({ render: null, editor: null });
