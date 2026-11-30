import { createContext, type ReactNode } from 'react';
export const PaymentQrSlot = createContext<
  ((reservationId: string) => ReactNode) | null
>(null);
