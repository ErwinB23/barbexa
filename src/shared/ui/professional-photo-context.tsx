import { createContext, type ReactNode } from 'react';
// Only a visible professional context, never an arbitrary account identifier.
export const ProfessionalPhotoContext = createContext<
  ((shopId: string, barberId: string, name: string) => ReactNode) | null
>(null);
