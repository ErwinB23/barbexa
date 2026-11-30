import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { imageDeclaration, ImageError } from '../domain/types';
import type { ImageSelectionGateway } from '../application/image-upload';
export function createNativeImageSelection(): ImageSelectionGateway {
  return {
    async select() {
      const selection = await DocumentPicker.getDocumentAsync({
        type: ['image/png', 'image/jpeg', 'image/webp'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (selection.canceled) return null;
      const asset = selection.assets[0];
      const file = new File(asset.uri);
      try {
        const declaration = imageDeclaration({
          mime: asset.mimeType,
          bytes: file.size,
        });
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (bytes.length !== declaration.bytes)
          throw new ImageError('INVALID_IMAGE');
        return { declaration, bytes };
      } finally {
        // Delete only DocumentPicker's disposable copy, never a source/provider file.
        const cache = Paths.cache.uri.replace(/\/$/, '') + '/DocumentPicker/';
        if (file.uri.startsWith(cache) && file.exists) file.delete();
      }
    },
  };
}
