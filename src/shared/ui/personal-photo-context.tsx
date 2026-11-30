import { createContext, type ReactNode } from 'react';
// Composition supplies the private personal image; UI never receives credentials.
export const PersonalPhotoContext = createContext<{
  url: string | null;
  editor: ReactNode;
}>({ url: null, editor: null });
