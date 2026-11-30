import {
  imageDeclaration,
  ImageError,
  type ImageDeclaration,
} from '../domain/types';
export interface SelectedImage {
  readonly declaration: ImageDeclaration;
  readonly bytes: Uint8Array;
}
export interface ImageSelectionGateway {
  select(): Promise<SelectedImage | null>;
}
export interface ImageTransferGateway {
  prepare(declaration: ImageDeclaration): Promise<{ uploadId: string }>;
  upload(uploadId: string, bytes: Uint8Array): Promise<void>;
  cancel(uploadId: string): Promise<void>;
}
export interface UploadSnapshot {
  readonly phase:
    'idle' | 'selecting' | 'selected' | 'uploading' | 'uploaded' | 'error';
  readonly selection: SelectedImage | null;
  readonly uploadId: string | null;
  readonly error: string | null;
}
export function createImageUpload(ports: {
  selection: ImageSelectionGateway;
  transfer: ImageTransferGateway;
}) {
  const idle = (): UploadSnapshot => ({
    phase: 'idle',
    selection: null,
    uploadId: null,
    error: null,
  });
  let state = idle(),
    generation = 0;
  const safeCancel = async (uploadId: string) => {
    // Expiry and the durable server cleanup queue cover a failed cancellation.
    try {
      await ports.transfer.cancel(uploadId);
    } catch {
      /* never report a failed cancellation as a save */
    }
  };
  return {
    snapshot: (): UploadSnapshot => state,
    async select(): Promise<void> {
      const attempt = ++generation;
      const previous = state.uploadId;
      state = { ...idle(), phase: 'selecting' };
      if (previous) await safeCancel(previous);
      if (attempt !== generation) return;
      try {
        const selection = await ports.selection.select();
        if (attempt !== generation) return;
        if (!selection) {
          state = idle();
          return;
        }
        const declaration = imageDeclaration(selection.declaration);
        if (selection.bytes.length !== declaration.bytes)
          throw new ImageError('INVALID_IMAGE');
        state = { ...idle(), phase: 'selected', selection };
      } catch (error) {
        if (attempt === generation)
          state = {
            ...idle(),
            phase: 'error',
            error:
              error instanceof ImageError ? error.message : 'SELECTION_FAILED',
          };
      }
    },
    async upload(): Promise<string | null> {
      if (!state.selection || state.phase !== 'selected') return null;
      const attempt = generation,
        selection = state.selection;
      state = { ...state, phase: 'uploading', error: null };
      try {
        const { uploadId } = await ports.transfer.prepare(
          selection.declaration,
        );
        if (attempt !== generation) {
          await safeCancel(uploadId);
          return null;
        }
        state = { ...state, uploadId };
        await ports.transfer.upload(uploadId, selection.bytes);
        if (attempt !== generation) {
          await safeCancel(uploadId);
          return null;
        }
        state = { ...state, phase: 'uploaded' };
        return uploadId;
      } catch {
        if (attempt === generation)
          state = { ...state, phase: 'error', error: 'UPLOAD_UNCERTAIN' };
        return null;
      }
    },
    async cancel(): Promise<void> {
      ++generation;
      const previous = state.uploadId;
      state = idle();
      if (previous) await safeCancel(previous);
    },
  };
}
