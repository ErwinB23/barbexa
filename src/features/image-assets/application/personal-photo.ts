import type { ImageGateway } from './image-gateway';
import type { SelectedImage } from './image-upload';
import { ImageError, imageDeclaration } from '../domain/types';
export interface PersonalPhotoConfiguration {
  readonly revision: string;
  readonly photo: 'ready' | 'absent';
}
export type PersonalPhotoChange =
  | { kind: 'remove'; confirmed: true }
  | { kind: 'replace'; image: SelectedImage };
function configuration(raw: unknown): PersonalPhotoConfiguration {
  const d = raw as Partial<PersonalPhotoConfiguration> | null;
  if (
    !d ||
    typeof d.revision !== 'string' ||
    !/^(0|[1-9][0-9]{0,17})$/.test(d.revision) ||
    !['ready', 'absent'].includes(String(d.photo))
  )
    throw new ImageError('STORAGE_UNAVAILABLE');
  return { revision: d.revision, photo: d.photo as 'ready' | 'absent' };
}
export function createPersonalPhoto(gateway: ImageGateway, id: () => string) {
  let pending: {
    scope: string;
    command: Record<string, unknown>;
    prepare: Record<string, unknown> | null;
    image: SelectedImage | null;
  } | null = null;
  const transient = (e: unknown) =>
    e instanceof ImageError &&
    ['STORAGE_UNAVAILABLE', 'VALIDATION_UNAVAILABLE'].includes(e.code);
  return {
    isPending: () => pending !== null,
    async read() {
      return configuration(
        await gateway.control({ action: 'get-personal-configuration' }),
      );
    },
    async save(
      revision: string,
      change: PersonalPhotoChange,
    ): Promise<PersonalPhotoConfiguration> {
      const scope = gateway.identityScope();
      if (!scope) throw new ImageError('UNAUTHENTICATED');
      if (!pending) {
        if (change.kind === 'replace') {
          const file = imageDeclaration(change.image.declaration);
          if (change.image.bytes.length !== file.bytes)
            throw new ImageError('INVALID_IMAGE');
        }
        pending = {
          scope,
          command: {
            action: 'save-personal-photo',
            requestId: id(),
            expectedRevision: revision,
            photoChange: change.kind === 'replace' ? null : change,
          },
          prepare:
            change.kind === 'replace'
              ? {
                  action: 'prepare-personal-upload',
                  requestId: id(),
                  expectedRevision: revision,
                  declaredFile: change.image.declaration,
                }
              : null,
          image: change.kind === 'replace' ? change.image : null,
        };
      }
      const operation = pending;
      if (operation.scope !== scope) throw new ImageError('UNAUTHENTICATED');
      try {
        if (operation.prepare && operation.image) {
          const raw = (await gateway.control(operation.prepare)) as {
            uploadId?: unknown;
            transfer?: unknown;
          } | null;
          if (!raw || typeof raw.uploadId !== 'string' || !raw.transfer)
            throw new ImageError('STORAGE_UNAVAILABLE');
          operation.command.photoChange = {
            kind: 'replace',
            uploadId: raw.uploadId,
          };
          operation.prepare = null;
          await gateway.upload(
            raw.transfer,
            operation.image.bytes,
            operation.image.declaration.mime,
          );
        }
        let raw: unknown;
        try {
          raw = await gateway.control(operation.command);
        } catch (error) {
          if (!transient(error)) throw error;
          let state: { state?: unknown; result?: unknown } | null;
          try {
            state = (await gateway.control({
              action: 'get-personal-operation',
              requestId: operation.command.requestId,
            })) as typeof state;
          } catch {
            throw error;
          }
          if (state?.state === 'committed') raw = state.result;
          else {
            if (operation.image) {
              let upload: { state?: unknown } | null;
              try {
                upload = (await gateway.control({
                  action: 'get-upload-state',
                  uploadId: (
                    operation.command.photoChange as { uploadId: string }
                  ).uploadId,
                })) as typeof upload;
              } catch {
                throw error;
              }
              if (
                upload &&
                ['rejected', 'expired', 'cancelled'].includes(
                  String(upload.state),
                )
              )
                throw new ImageError('UPLOAD_EXPIRED');
            }
            throw error;
          }
        }
        if (gateway.identityScope() !== scope)
          throw new ImageError('UNAUTHENTICATED');
        const result = configuration(raw);
        pending = null;
        return result;
      } catch (error) {
        if (!transient(error)) pending = null;
        throw error;
      }
    },
  };
}
