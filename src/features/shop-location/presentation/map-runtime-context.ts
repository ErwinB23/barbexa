import { createContext } from 'react';
import type { Coordinates } from '../domain/location';
export type MapMount = (
  container: HTMLElement,
  options: {
    point: Coordinates | null;
    interactive: boolean;
    select?: (point: Coordinates) => void;
    ready: () => void;
    error: () => void;
  },
) => Promise<{ update(point: Coordinates | null): void; remove(): void }>;
export const MapRuntimeContext = createContext<MapMount | null>(null);
