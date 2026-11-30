import { imageDeclaration } from '../domain/types';
import type { SelectedImage } from '../application/image-upload';
export async function selectWebImage(file: File): Promise<SelectedImage> {
  const declaration = imageDeclaration({ mime: file.type, bytes: file.size });
  const bytes = new Uint8Array(await file.arrayBuffer());
  return { declaration, bytes };
}
