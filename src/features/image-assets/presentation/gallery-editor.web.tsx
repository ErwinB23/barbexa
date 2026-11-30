import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ImageGateway } from '../application/image-gateway';
import type { SelectedImage } from '../application/image-upload';
import {
  createGallery,
  galleryMove,
  type GalleryChange,
  type GalleryConfiguration,
  type GalleryStage,
} from '../application/gallery';
import { useGalleryImages } from './gallery-images.web';
import { galleryStyles } from './gallery-styles.web';
import { GalleryIcon } from './gallery-view.web';
interface Draft {
  id: string;
  file: File;
  url: string;
  status: 'selected' | 'working' | 'done' | 'error';
  stage?: GalleryStage;
  error?: string;
}
const stages = {
  preparing: 'Preparando carga…',
  uploading: 'Subiendo archivo…',
  processing: 'Validando y guardando…',
  recovering: 'Comprobando el resultado…',
};
function errorText(error: unknown) {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String(error.code)
      : '';
  if (code === 'REVISION_CONFLICT')
    return 'La galería cambió en otra sesión. Consulta el orden actual y reintenta.';
  if (code === 'GALLERY_LIMIT_REACHED')
    return 'La galería admite hasta 12 fotografías. Retira una antes de agregar otra.';
  if (
    [
      'INVALID_IMAGE',
      'IMAGE_LIMITS_EXCEEDED',
      'IMAGE_TOO_LARGE',
      'UNSUPPORTED_IMAGE',
    ].includes(code)
  )
    return 'Usa PNG, JPEG o WebP estático: hasta 5 MiB y 4,19 megapíxeles, lados de 128 a 4096 píxeles.';
  if (['FORBIDDEN', 'UNAUTHENTICATED'].includes(code))
    return 'No se pudo verificar tu autorización. Revisa tu sesión y la barbería seleccionada.';
  return 'No se confirmó la operación. Las fotografías guardadas se conservan; puedes reintentar.';
}
export function GalleryEditorWeb({
  gateway,
  shopId,
  select,
  onSaved,
}: {
  gateway: ImageGateway;
  shopId: string;
  select: (file: File) => Promise<SelectedImage>;
  onSaved: () => void;
}) {
  const app = useMemo(
    () => createGallery(gateway, shopId, () => crypto.randomUUID()),
    [gateway, shopId],
  );
  const [refresh, setRefresh] = useState(0),
    [queue, setQueue] = useState<Draft[]>([]),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [removal, setRemoval] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState<string | null>(null);
  const [lastChange, setLastChange] = useState<GalleryChange | null>(null);
  const state = useGalleryImages(gateway, shopId, 'administration', refresh);
  const [committed, setCommitted] = useState<{
    app: typeof app;
    source: GalleryConfiguration | null;
    config: GalleryConfiguration;
  } | null>(null);
  const config =
    committed?.app === app && committed.source === state.config
      ? committed.config
      : state.config;
  const [optimistic, setOptimistic] = useState<{
    source: GalleryConfiguration | null;
    ids: readonly string[];
  } | null>(null);
  const [dragged, setDragged] = useState<string | null>(null),
    [dropTarget, setDropTarget] = useState<string | null>(null);
  const baseImages = config?.images ?? [];
  const images =
    optimistic && optimistic.source === config
      ? optimistic.ids.flatMap((id) =>
          baseImages.filter((image) => image.imageId === id),
        )
      : baseImages;
  const orderKey = images.map((image) => image.imageId).join(':');
  const grid = useRef<HTMLDivElement>(null),
    positions = useRef(new Map<string, DOMRect>());
  const capturePositions = () => {
    positions.current.clear();
    grid.current
      ?.querySelectorAll<HTMLElement>('[data-image-id]')
      .forEach((node) => {
        positions.current.set(
          node.dataset.imageId!,
          node.getBoundingClientRect(),
        );
      });
  };
  useLayoutEffect(() => {
    const before = positions.current;
    positions.current = new Map();
    if (
      typeof window === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    grid.current
      ?.querySelectorAll<HTMLElement>('[data-image-id]')
      .forEach((node) => {
        const old = before.get(node.dataset.imageId!);
        if (!old) return;
        const next = node.getBoundingClientRect(),
          x = old.left - next.left,
          y = old.top - next.top;
        if (x || y)
          node.animate?.(
            [
              { transform: `translate(${x}px, ${y}px)` },
              { transform: 'translate(0, 0)' },
            ],
            { duration: 180, easing: 'ease-out' },
          );
      });
  }, [orderKey]);
  const life = useRef({ active: true, busy: false }),
    previews = useRef(new Map<string, string>()),
    drag = useRef<string | null>(null),
    confirm = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const current = life.current;
    current.active = true;
    const urls = previews.current;
    return () => {
      current.active = false;
      for (const url of urls.values()) URL.revokeObjectURL(url);
      urls.clear();
    };
  }, []);
  useEffect(() => {
    if (removal) confirm.current?.showModal();
    else confirm.current?.close();
  }, [removal]);
  const reload = () => {
    if (life.current.active) {
      setRefresh((v) => v + 1);
      onSaved();
    }
  };
  const patch = (id: string, change: Partial<Draft>) => {
    if (life.current.active)
      setQueue((rows) =>
        rows.map((row) => (row.id === id ? { ...row, ...change } : row)),
      );
  };
  const upload = async (only?: string) => {
    if (life.current.busy || (lastChange && app.isPending())) return;
    const work = queue.filter(
      (row) =>
        row.status !== 'done' &&
        (!only || row.id === only) &&
        (!pendingUpload || row.id === pendingUpload),
    );
    if (!work.length) return;
    life.current.busy = true;
    setBusy(true);
    setMessage('');
    let successes = 0,
      failures = 0;
    try {
      let revision = (await app.read('administration')).revision;
      for (const row of work) {
        if (!life.current.active) break;
        patch(row.id, {
          status: 'working',
          stage: 'preparing',
          error: undefined,
        });
        try {
          const image = await select(row.file);
          const result = await app.add(revision, image, (stage) =>
            patch(row.id, { stage }),
          );
          revision = result.revision;
          successes++;
          setPendingUpload(null);
          patch(row.id, { status: 'done', stage: undefined });
        } catch (error) {
          failures++;
          patch(row.id, { status: 'error', error: errorText(error) });
          if (app.isPending()) {
            setPendingUpload(row.id);
            break;
          }
          setPendingUpload(null);
          try {
            revision = (await app.read('administration')).revision;
          } catch {
            break;
          }
        }
      }
      if (life.current.active)
        setMessage(
          `${successes} fotografía(s) guardada(s)${failures ? `; ${failures} con error. Reintenta las cargas indicadas.` : '.'}`,
        );
    } catch (error) {
      if (life.current.active) setMessage(errorText(error));
    } finally {
      life.current.busy = false;
      if (life.current.active) {
        setBusy(false);
        reload();
      }
    }
  };
  const change = async (value: GalleryChange) => {
    if (life.current.busy || pendingUpload) return;
    if (!config && !app.isPending()) return;
    life.current.busy = true;
    setBusy(true);
    setMessage(
      value.kind === 'reorder' ? 'Guardando orden…' : 'Retirando fotografía…',
    );
    if (!app.isPending()) setLastChange(value);
    if (value.kind === 'reorder') {
      capturePositions();
      setOptimistic({ source: config, ids: value.imageIds });
    }
    try {
      const result = await app.change(config?.revision ?? '0', value);
      if (life.current.active) {
        setCommitted({ app, source: state.config, config: result });
        setOptimistic(null);
        setLastChange(null);
        setMessage(
          value.kind === 'remove' ? 'Fotografía retirada.' : 'Orden guardado.',
        );
        onSaved();
      }
    } catch (error) {
      if (life.current.active) {
        capturePositions();
        setOptimistic(null);
        setMessage(errorText(error));
        if (!app.isPending()) setLastChange(null);
      }
    } finally {
      life.current.busy = false;
      if (life.current.active) {
        setBusy(false);
      }
    }
  };
  const move = (from: number, to: number) => {
    if (
      life.current.busy ||
      app.isPending() ||
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= images.length ||
      to >= images.length
    )
      return;
    void change({
      kind: 'reorder',
      imageIds: galleryMove(
        images.map((image) => image.imageId),
        from,
        to,
      ),
    });
  };
  const dismiss = (row: Draft) => {
    if (busy || pendingUpload === row.id) return;
    const url = previews.current.get(row.id);
    if (url) URL.revokeObjectURL(url);
    previews.current.delete(row.id);
    setQueue((rows) => rows.filter((value) => value.id !== row.id));
  };
  return (
    <div className="bx-gallery bx-gallery-editor" aria-busy={busy}>
      <style>{galleryStyles}</style>
      <section className="bx-gallery-panel">
        <div className="bx-gallery-head">
          <div>
            <h2>Galería de tu barbería</h2>
            <p>
              Comparte tu espacio y tus trabajos. Hasta 12 fotografías; la
              portada se administra por separado.
            </p>
          </div>
          <span>{images.length} / 12</span>
        </div>
        <label className="bx-gallery-upload">
          <strong>Seleccionar fotografías</strong>
          <small>
            Una o varias · PNG, JPEG o WebP · Hasta 5 MiB por archivo
          </small>
          <small>Se conservan las proporciones, sin recortar ni ampliar.</small>
          <input
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            aria-label="Seleccionar fotografías para la galería"
            disabled={busy || app.isPending() || !state.config}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              event.currentTarget.value = '';
              const available = Math.max(
                0,
                12 -
                  images.length -
                  queue.filter((row) => row.status !== 'done').length,
              );
              const drafts = files.slice(0, available).map((file) => {
                const id = crypto.randomUUID(),
                  url = URL.createObjectURL(file);
                previews.current.set(id, url);
                return { id, file, url, status: 'selected' as const };
              });
              setQueue((rows) => [...rows, ...drafts]);
              setMessage(
                files.length > available
                  ? `Solo se añadieron ${drafts.length} archivos. La galería admite hasta 12 fotografías.`
                  : 'Vista previa: las fotografías todavía no están guardadas.',
              );
            }}
          />
        </label>
        {!!queue.length && (
          <ul className="bx-gallery-queue">
            {queue.map((row) => (
              <li key={row.id}>
                <img src={row.url} alt={`Vista previa de ${row.file.name}`} />
                <div className="bx-gallery-queue-info">
                  <strong>{row.file.name}</strong>
                  <span
                    className={
                      row.status === 'error' ? 'bx-gallery-error' : undefined
                    }
                  >
                    {row.status === 'done'
                      ? 'Guardada'
                      : row.status === 'working'
                        ? stages[row.stage ?? 'preparing']
                        : row.status === 'error'
                          ? row.error
                          : 'Lista para guardar'}
                  </span>
                  {row.status === 'working' && (
                    <progress aria-label={`Progreso de ${row.file.name}`} />
                  )}
                </div>
                {row.status === 'error' && (
                  <button
                    type="button"
                    className="bx-gallery-button"
                    disabled={
                      busy ||
                      (!!pendingUpload && pendingUpload !== row.id) ||
                      !!lastChange
                    }
                    onClick={() => void upload(row.id)}
                  >
                    Reintentar
                  </button>
                )}
                <button
                  type="button"
                  className="bx-gallery-icon"
                  aria-label={`Quitar ${row.file.name} de la selección`}
                  disabled={busy || pendingUpload === row.id}
                  onClick={() => dismiss(row)}
                >
                  <GalleryIcon name="close" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="bx-gallery-controls" style={{ marginTop: 16 }}>
          <button
            type="button"
            className="bx-gallery-button is-primary"
            disabled={
              busy ||
              !queue.some((row) => row.status !== 'done') ||
              !state.config ||
              !!lastChange
            }
            onClick={() => void upload()}
          >
            {busy && !lastChange
              ? 'Guardando…'
              : pendingUpload
                ? 'Comprobar carga pendiente'
                : 'Guardar seleccionadas'}
          </button>
          <button
            type="button"
            className="bx-gallery-button"
            disabled={busy || app.isPending()}
            onClick={() => setRefresh((v) => v + 1)}
          >
            Actualizar galería
          </button>
          {lastChange && app.isPending() && (
            <button
              type="button"
              className="bx-gallery-button"
              disabled={busy}
              onClick={() => void change(lastChange!)}
            >
              Reintentar operación pendiente
            </button>
          )}
        </div>
        <p className="bx-gallery-notice" role="status">
          {message ||
            'Cada fotografía se guarda por separado. Un archivo con error no elimina los que ya se guardaron.'}
        </p>
      </section>
      <section className="bx-gallery-panel" aria-label="Fotografías guardadas">
        <div className="bx-gallery-head">
          <div>
            <h2>Fotografías guardadas</h2>
            <p>
              Arrastra para ordenar o utiliza las flechas. Los cambios se
              guardan al realizarlos.
            </p>
          </div>
        </div>
        {state.phase === 'loading' && (
          <p role="status">Consultando fotografías…</p>
        )}
        {state.phase === 'error' && (
          <p role="alert">
            No se pudo consultar la galería. Pulsa Actualizar galería.
          </p>
        )}
        {state.phase === 'ready' && !images.length && (
          <p className="bx-gallery-notice">
            Todavía no hay fotografías. Selecciona las primeras para mostrar tu
            barbería.
          </p>
        )}
        <div
          ref={grid}
          className="bx-gallery-grid"
          onDragLeave={(event) => {
            if (
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            )
              setDropTarget(null);
          }}
        >
          {images.map((image, index) => (
            <article
              className="bx-gallery-item"
              key={image.imageId}
              data-image-id={image.imageId}
              data-dragging={dragged === image.imageId || undefined}
              data-drop-target={dropTarget === image.imageId || undefined}
              data-drop-label={`Colocar aquí · Posición ${index + 1}`}
              draggable={!busy && !app.isPending()}
              onDragStart={(event) => {
                if (
                  life.current.busy ||
                  app.isPending() ||
                  (event.target as HTMLElement).closest?.('button')
                ) {
                  event.preventDefault();
                  return;
                }
                drag.current = image.imageId;
                setDragged(image.imageId);
                setDropTarget(null);
                event.dataTransfer.setData('text/plain', image.imageId);
                event.dataTransfer.effectAllowed = 'move';
              }}
              onDragEnd={() => {
                drag.current = null;
                setDragged(null);
                setDropTarget(null);
              }}
              onDragOver={(event) => {
                if (drag.current && !life.current.busy && !app.isPending()) {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  setDropTarget(
                    drag.current === image.imageId ? null : image.imageId,
                  );
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (
                  !life.current.busy &&
                  !app.isPending() &&
                  drag.current &&
                  event.dataTransfer.getData('text/plain') === drag.current
                )
                  move(
                    images.findIndex((value) => value.imageId === drag.current),
                    index,
                  );
                drag.current = null;
                setDragged(null);
                setDropTarget(null);
              }}
            >
              {state.urls[image.imageId] ? (
                <img
                  src={state.urls[image.imageId]}
                  draggable={false}
                  alt={`Fotografía ${index + 1} de la galería`}
                />
              ) : (
                <div className="bx-gallery-placeholder" style={{ height: 150 }}>
                  {state.failed.includes(image.imageId)
                    ? 'Fotografía no disponible'
                    : 'Cargando fotografía…'}
                </div>
              )}
              <div className="bx-gallery-item-footer">
                <strong>Fotografía {index + 1}</strong>
                <div className="bx-gallery-controls">
                  <button
                    type="button"
                    className="bx-gallery-icon"
                    disabled={busy || app.isPending() || index === 0}
                    aria-label={`Mover fotografía ${index + 1} antes`}
                    onClick={() => move(index, index - 1)}
                  >
                    <GalleryIcon name="previous" />
                  </button>
                  <button
                    type="button"
                    className="bx-gallery-icon"
                    disabled={
                      busy || app.isPending() || index === images.length - 1
                    }
                    aria-label={`Mover fotografía ${index + 1} después`}
                    onClick={() => move(index, index + 1)}
                  >
                    <GalleryIcon name="next" />
                  </button>
                  <button
                    type="button"
                    className="bx-gallery-icon"
                    disabled={busy || app.isPending()}
                    aria-label={`Retirar fotografía ${index + 1}`}
                    onClick={() => setRemoval(image.imageId)}
                  >
                    <GalleryIcon name="trash" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <dialog
        ref={confirm}
        className="bx-gallery bx-gallery-confirm"
        aria-modal="true"
        aria-labelledby="bx-gallery-remove-title"
        onCancel={() => setRemoval(null)}
        onClose={() => setRemoval(null)}
      >
        <h3 id="bx-gallery-remove-title">¿Retirar esta fotografía?</h3>
        <p>
          Dejará de mostrarse en la galería. Las demás fotografías y la portada
          se conservarán.
        </p>
        <div className="bx-gallery-controls">
          <button
            type="button"
            className="bx-gallery-button"
            onClick={() => setRemoval(null)}
          >
            Conservar
          </button>
          <button
            type="button"
            className="bx-gallery-button is-primary"
            onClick={() => {
              const id = removal;
              setRemoval(null);
              if (id) void change({ kind: 'remove', imageId: id });
            }}
          >
            Retirar fotografía
          </button>
        </div>
      </dialog>
    </div>
  );
}
