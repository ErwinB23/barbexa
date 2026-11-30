import type { ImageGateway } from './image-gateway';
import type { SelectedImage } from './image-upload';
import { ImageError, imageDeclaration } from '../domain/types';
export interface YapeSettings {
  readonly noShowToleranceMin: number;
  readonly yapeInstructions: string | null;
}
export interface YapeImageConfiguration extends YapeSettings {
  readonly barbershopId: string;
  readonly revision: string;
  readonly qr: 'ready' | 'absent';
}
export function createYapeImageSettings(
  gateway: ImageGateway,
  shop: string,
  id: () => string,
) {
  let configuration: YapeImageConfiguration | null = null;
  let pending: {
    id: string;
    scope: string;
    command: Record<string, unknown>;
    prepare: Record<string, unknown> | null;
    image: SelectedImage | null;
    uploadAttempted: boolean;
  } | null = null;
  function parse(raw: unknown): YapeImageConfiguration {
    if (!raw || typeof raw !== 'object')
      throw new ImageError('STORAGE_UNAVAILABLE');
    const d = raw as Record<string, unknown>;
    if (
      d.barbershopId !== shop ||
      typeof d.revision !== 'string' ||
      !/^(0|[1-9][0-9]{0,17})$/.test(d.revision) ||
      !Number.isInteger(d.noShowToleranceMin) ||
      Number(d.noShowToleranceMin) < 0 ||
      Number(d.noShowToleranceMin) > 1440 ||
      !(
        d.yapeInstructions === null || typeof d.yapeInstructions === 'string'
      ) ||
      !['ready', 'absent'].includes(String(d.qr))
    )
      throw new ImageError('STORAGE_UNAVAILABLE');
    return {
      barbershopId: shop,
      revision: d.revision,
      noShowToleranceMin: Number(d.noShowToleranceMin),
      yapeInstructions: d.yapeInstructions as string | null,
      qr: d.qr as 'ready' | 'absent',
    };
  }
  return {
    async read(): Promise<YapeImageConfiguration> {
      configuration = parse(
        await gateway.control({
          action: 'get-yape-configuration',
          barbershopId: shop,
        }),
      );
      return configuration;
    },
    async save(
      requestId: string,
      settings: YapeSettings,
      change:
        | { kind: 'keep' }
        | { kind: 'remove'; confirmed: true }
        | { kind: 'replace'; image: SelectedImage },
    ): Promise<YapeImageConfiguration> {
      const scope = gateway.identityScope();
      if (!scope) throw new ImageError('UNAUTHENTICATED');
      if (!configuration) throw new ImageError('CONFIGURATION_REQUIRED');
      if (!pending || pending.id !== requestId) {
        const values = {
          noShowToleranceMin: settings.noShowToleranceMin,
          yapeInstructions: settings.yapeInstructions,
        };
        if (change.kind === 'replace') {
          const file = imageDeclaration(change.image.declaration);
          if (change.image.bytes.length !== file.bytes)
            throw new ImageError('INVALID_IMAGE');
        }
        pending = {
          id: requestId,
          scope,
          command: {
            action: 'save-yape-configuration',
            barbershopId: shop,
            requestId,
            expectedRevision: configuration.revision,
            settings: values,
            qrChange: change.kind === 'replace' ? null : change,
          },
          image: change.kind === 'replace' ? change.image : null,
          uploadAttempted: false,
          prepare:
            change.kind === 'replace'
              ? {
                  action: 'prepare-upload',
                  barbershopId: shop,
                  requestId: id(),
                  expectedRevision: configuration.revision,
                  proposedSettings: values,
                  declaredFile: change.image.declaration,
                }
              : null,
        };
      }
      const operation = pending;
      if (operation.scope !== scope) throw new ImageError('UNAUTHENTICATED');
      if (operation.prepare && operation.image) {
        const raw = await gateway.control(operation.prepare);
        if (
          !raw ||
          typeof raw !== 'object' ||
          !('uploadId' in raw) ||
          typeof raw.uploadId !== 'string' ||
          !('transfer' in raw)
        )
          throw new ImageError('STORAGE_UNAVAILABLE');
        operation.command.qrChange = {
          kind: 'replace',
          uploadId: raw.uploadId,
        };
        operation.prepare = null;
        if (!operation.uploadAttempted) {
          operation.uploadAttempted = true;
          await gateway.upload(
            raw.transfer,
            operation.image.bytes,
            operation.image.declaration.mime,
          );
        }
      }
      let raw: unknown;
      try {
        raw = await gateway.control(operation.command);
      } catch (error) {
        if (
          !(error instanceof ImageError) ||
          !['STORAGE_UNAVAILABLE', 'VALIDATION_UNAVAILABLE'].includes(
            error.code,
          )
        )
          throw error;
        let receipt: unknown,
          terminal = false;
        try {
          const state = await gateway.control({
            action: 'get-operation-state',
            barbershopId: shop,
            requestId: operation.id,
          });
          if (state && typeof state === 'object' && 'state' in state) {
            if (state.state === 'committed' && 'result' in state)
              receipt = state.result;
            else if (
              ['pending', 'not-found'].includes(String(state.state)) &&
              operation.image
            ) {
              const upload = await gateway.control({
                action: 'get-upload-state',
                uploadId: (operation.command.qrChange as { uploadId: string })
                  .uploadId,
              });
              terminal =
                !!upload &&
                typeof upload === 'object' &&
                'state' in upload &&
                ['rejected', 'expired', 'cancelled'].includes(
                  String(upload.state),
                );
            }
          }
        } catch {
          // An unavailable status lookup cannot prove failure or justify a new PUT.
          throw error;
        }
        if (gateway.identityScope() !== scope)
          throw new ImageError('UNAUTHENTICATED');
        if (terminal) throw new ImageError('UPLOAD_EXPIRED');
        if (receipt === undefined) throw error;
        raw = receipt;
      }
      const result = parse(raw);
      if (gateway.identityScope() !== scope)
        throw new ImageError('UNAUTHENTICATED');
      configuration = result;
      return result;
    },
  };
}
