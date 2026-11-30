import { createContext } from 'react';
import type { ImageGateway } from '../application/image-gateway';
export const ImageContext = createContext<ImageGateway | null>(null);
