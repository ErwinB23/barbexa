import {
  useContext,
  useMemo,
  useState,
  useEffect,
  type ReactNode,
} from 'react';
import { ImageContext } from '../features/image-assets/presentation/image-context';
import { createYapeImageSettings } from '../features/image-assets/application/yape-image-settings';
import { selectWebImage } from '../features/image-assets/infrastructure/image-selection.web';
import type { SelectedImage } from '../features/image-assets/application/image-upload';
import type { YapeImageSettingsGateway } from '../features/reservations/application/yape-image-settings';
type DraftChange =
  | { kind: 'keep' }
  | { kind: 'remove'; confirmed: true }
  | { kind: 'replace'; image: SelectedImage };
function createDraft() {
  let change: DraftChange = { kind: 'keep' },
    generation = 0;
  return {
    get: () => change,
    set: (next: DraftChange) => {
      change = next;
    },
    next: () => ++generation,
    isCurrent: (value: number) => value === generation,
  };
}
export function YapeImageBridge({
  barbershopId,
  children,
}: {
  barbershopId: string;
  children: (bridge: {
    gateway?: YapeImageSettingsGateway;
    editor?: (instructions: string) => ReactNode;
    preview?: string | null;
    discard?: () => void;
  }) => ReactNode;
}) {
  const api = useContext(ImageContext);
  const app = useMemo(
    () =>
      api
        ? createYapeImageSettings(api, barbershopId, () => crypto.randomUUID())
        : null,
    [api, barbershopId],
  );
  const [preview, setPreview] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [draft] = useState(createDraft);
  useEffect(
    () => () => {
      draft.next();
    },
    [app, draft],
  );
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);
  const gateway = useMemo<YapeImageSettingsGateway | undefined>(
    () =>
      app && api
        ? {
            async execute(input) {
              const current = draft.next();
              setBusy(true);
              setMessage('');
              try {
                const result =
                  input.command === 'settings'
                    ? await app.read()
                    : await app.save(
                        String(input.requestId),
                        {
                          noShowToleranceMin: Number(input.noShowToleranceMin),
                          yapeInstructions: input.yapeInstructions as
                            string | null,
                        },
                        draft.get(),
                      );
                if (!draft.isCurrent(current)) throw Error('STALE_CONTEXT');
                draft.set({ kind: 'keep' });
                const image = await api.read({
                  action: 'read-yape-qr',
                  context: 'administration',
                  barbershopId,
                });
                if (draft.isCurrent(current)) {
                  setPreview(
                    image.bytes
                      ? URL.createObjectURL(
                          new Blob([image.bytes as Uint8Array<ArrayBuffer>], {
                            type: 'image/png',
                          }),
                        )
                      : null,
                  );
                  setMessage(
                    input.command === 'settings'
                      ? 'QR guardado consultado.'
                      : 'Configuración guardada. La recepción del pago se confirma manualmente.',
                  );
                }
                return result;
              } catch (error) {
                const code =
                  error && typeof error === 'object' && 'code' in error
                    ? String(error.code)
                    : '';
                if (draft.isCurrent(current)) {
                  if (code === 'PAYMENT_CONTEXT_CHANGED') {
                    setMessage(
                      'Las instrucciones cambiaron. Sustituye el QR o confirma retirarlo antes de guardar.',
                    );
                    setConfirmRemove(true);
                  } else if (
                    ['UNAUTHENTICATED', 'FORBIDDEN', 'NOT_AVAILABLE'].includes(
                      code,
                    )
                  ) {
                    setPreview(null);
                    draft.set({ kind: 'keep' });
                    setMessage(
                      'Ya no tienes acceso a esta configuración. Vuelve a verificar tu sesión.',
                    );
                  } else if (code === 'UPLOAD_EXPIRED') {
                    setMessage(
                      'La subida no se completó. Tu QR anterior se conserva. Pulsa Guardar cambios para iniciar una nueva subida del archivo seleccionado.',
                    );
                  } else if (code === 'REVISION_CONFLICT') {
                    setMessage(
                      'La configuración cambió en otra sesión. Consulta la versión actual antes de guardar.',
                    );
                  } else {
                    setMessage(
                      'No se confirmó el QR. La imagen guardada se conserva; reintenta o consulta la configuración.',
                    );
                  }
                }
                throw error;
              } finally {
                if (draft.isCurrent(current)) setBusy(false);
              }
            },
          }
        : undefined,
    [api, app, barbershopId, draft],
  );
  async function select(file: File | undefined) {
    if (!file || busy) return;
    const current = draft.next();
    try {
      const image = await selectWebImage(file);
      if (!draft.isCurrent(current)) return;
      draft.set({ kind: 'replace', image });
      setPreview(URL.createObjectURL(file));
      setMessage(
        'Archivo seleccionado. Se validará y guardará al pulsar Guardar cambios.',
      );
    } catch {
      if (draft.isCurrent(current))
        setMessage('Selecciona un PNG, JPG o WebP estático de hasta 5 MiB.');
    }
  }
  return children({
    gateway,
    preview,
    discard: () => {
      if (!busy && gateway) {
        draft.set({ kind: 'keep' });
        void gateway
          .execute({ command: 'settings' })
          .catch(() =>
            setMessage(
              'No se pudo recuperar el QR guardado. Consulta la configuración para reintentar.',
            ),
          );
      }
    },
    editor: api
      ? () => (
          <>
            <div className="bx-yape-upload-row">
              <label className="bx-yape-upload">
                <strong>Sube el código QR de tu Yape</strong>
                <small>PNG, JPG o WebP · Máx. 5 MiB</small>
                <span>Seleccionar archivo</span>
                <input
                  type="file"
                  aria-label="Seleccionar código QR de Yape"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy}
                  onChange={(e) => {
                    void select(e.currentTarget.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
              {preview && (
                <div className="bx-yape-uploaded">
                  <img
                    src={preview}
                    alt="Código QR de Yape seleccionado o guardado"
                  />
                  <button
                    type="button"
                    aria-label="Retirar código QR"
                    disabled={busy}
                    onClick={() => setConfirmRemove(true)}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
            {confirmRemove && (
              <div role="group" aria-label="Confirmar retirada del QR">
                <p>
                  ¿Retirar el QR al guardar? Los datos de Yape se conservarán.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    draft.set({ kind: 'remove', confirmed: true });
                    setPreview(null);
                    setConfirmRemove(false);
                    setMessage('Retirada pendiente de guardar.');
                  }}
                >
                  Retirar al guardar
                </button>
                <button type="button" onClick={() => setConfirmRemove(false)}>
                  Conservar QR
                </button>
              </div>
            )}
            <p className="bx-pr-hint" role="status">
              {busy
                ? 'Guardando o consultando el QR…'
                : message ||
                  'El archivo se guarda de forma privada. Validar la imagen no acredita la titularidad de la cuenta Yape.'}
            </p>
          </>
        )
      : undefined,
  });
}
