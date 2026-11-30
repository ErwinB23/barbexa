import { UiIcon } from '../../../shared/ui/ui-icon.web';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  createLocationEditor,
  type LocationGateway,
  type GeolocationPort,
} from '../application/location';
import { directions, type LocationView } from '../domain/location';
import { LocationMap } from './map.web';
export const locationStyles = `
.bx-map-frame .maplibregl-ctrl-group{border-radius:9px;overflow:hidden;box-shadow:0 2px 8px #30271930;}
.bx-map-frame .maplibregl-ctrl-group button{box-sizing:border-box;width:36px;height:36px;min-height:36px;padding:0;margin:0;border:0;border-radius:0;background-color:#fff;color:#333;display:block;}
.bx-map-frame .maplibregl-ctrl-group button+button{border-top:1px solid #ddd;}
.bx-map-frame .maplibregl-ctrl-group button:hover{background-color:#f5f2eb;}
.bx-map-frame .maplibregl-ctrl-group button .maplibregl-ctrl-icon{display:block;width:100%;height:100%;padding:0;margin:0;background-repeat:no-repeat;background-position:center;}
.bx-map-frame .maplibregl-ctrl-attrib{font:11px/20px Arial,sans-serif;color:#333;background-color:#ffffffeb;border-radius:6px;box-shadow:0 1px 5px #0002;}
.bx-map-frame .maplibregl-ctrl-attrib a{display:inline;width:auto;min-height:0;padding:0;margin:0;border:0;border-radius:0;background:none;color:#333;text-decoration:none;font:inherit;box-shadow:none;}
.bx-map-frame .maplibregl-ctrl-attrib a:hover{text-decoration:underline;}
.bx-map-frame .maplibregl-ctrl-attrib-button{box-sizing:border-box;width:24px;height:24px;min-height:0;padding:0;margin:0;border:0;border-radius:50%;background-color:transparent;}
.bx-map-frame .maplibregl-ctrl button:focus-visible,.bx-map-frame .maplibregl-ctrl a:focus-visible{outline:2px solid #946324;outline-offset:-2px;}
.bx-map-frame{position:relative;width:100%;height:100%;min-height:86px;overflow:hidden;border-radius:12px;background:#f7f0e4;}.bx-map-canvas{position:absolute;inset:0;}.bx-map-state{position:absolute;top:8px;left:8px;max-width:85%;padding:6px 9px;border-radius:8px;background:#fffdf4eb;font-size:12px;color:#795422;display:flex;gap:8px;align-items:center;}.bx-map-state button{cursor:pointer;}.bx-location-preview{height:86px;margin:15px 0;}.bx-map-editor{max-width:1000px;padding:22px;border:1px solid #e8dac6;border-radius:18px;background:#fffdfa;}.bx-map-editor h2{margin:0 0 8px;font-size:22px;}.bx-map-editor p{line-height:1.6;color:#796b58;}.bx-map-editor-map{height:360px;margin:16px 0;}.bx-map-tools{display:flex;gap:10px;flex-wrap:wrap;align-items:center;}.bx-map-tools button,.bx-map-modal>footer>a,.bx-map-modal>header>button{font:inherit;cursor:pointer;border:1px solid #dac3a1;border-radius:10px;padding:10px 16px;min-height:44px;background:#fffaf1;color:#805620;}.bx-map-tools .bx-map-save,.bx-map-modal>footer>a{background:#805620;color:#fffaf1;border-color:#805620;}.bx-map-tools button:disabled{opacity:.6;cursor:default;}.bx-map-tools button:focus-visible,.bx-map-modal :focus-visible{outline:3px solid #c49747;outline-offset:3px;}.bx-map-notice{padding:10px 14px;border-radius:10px;background:#edf4e7;color:#3d5a30!important;}.bx-map-error{padding:10px 14px;border-radius:10px;background:#fff1e8;color:#953d25!important;}.bx-map-modal{box-sizing:border-box;border:1px solid #795e38;padding:0;border-radius:20px;width:min(1000px,94vw);max-width:94vw;background:#fffaf2;color:#30281e;box-shadow:0 24px 100px #0008;overflow:hidden;}.bx-map-modal::backdrop{background:#000b;backdrop-filter:blur(4px);}.bx-map-modal[open]{animation:bx-map-enter .18s ease-out;}.bx-map-modal.is-closing{opacity:0;transform:translateY(6px);transition:opacity .16s,transform .16s;}.bx-map-modal header{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;gap:16px;}.bx-map-modal h2{font-size:20px;margin:0;}.bx-map-modal header button{padding:8px;width:44px;height:44px;display:grid;place-items:center;}.bx-map-modal header svg{width:20px;height:20px;}.bx-map-modal-map{height:min(60vh,550px);min-height:240px;}.bx-map-modal footer{padding:14px 18px;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;}.bx-map-modal footer p{margin:0;max-width:65%;font-size:14px;}.bx-map-modal>footer>a{text-decoration:none;}@keyframes bx-map-enter{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@media(max-width:600px){.bx-map-editor{padding:16px;}.bx-map-editor-map{height:300px;}.bx-map-modal footer p{max-width:100%;}}@media(prefers-reduced-motion:reduce){.bx-map-modal[open],.bx-map-modal.is-closing{animation:none;transition:none;}}
`;
const errorMessage = (code: string) =>
  ({
    FORBIDDEN: 'No tienes permisos vigentes para modificar esta barbería.',
    LOCATION_CHANGED:
      'La ubicación cambió en otra sesión. Se cargó la versión actual; vuelve a seleccionar el punto.',
    GEO_DENIED:
      'No concediste acceso a tu ubicación. Puedes seleccionar el punto manualmente.',
    GEO_UNAVAILABLE:
      'No pudimos obtener tu ubicación. Selecciona el punto en el mapa.',
  })[code] ??
  'No se confirmó la operación. Reintenta para recuperar el resultado.';
export function LocationEditorWeb({
  gateway,
  shop,
  geolocation,
  onSaved,
}: {
  gateway: LocationGateway;
  shop: string;
  geolocation: GeolocationPort;
  onSaved: () => void;
}) {
  const app = useMemo(
      () => createLocationEditor(gateway, shop, () => crypto.randomUUID()),
      [gateway, shop],
    ),
    view = useSyncExternalStore(
      app.subscribe,
      app.getSnapshot,
      app.getSnapshot,
    );
  const [geoBusy, setGeoBusy] = useState(false),
    [geoError, setGeoError] = useState(''),
    geoTicket = useRef(0);
  useEffect(() => {
    void app.read();
    return () => {
      // This is an operation generation counter, not a DOM ref to capture.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      geoTicket.current++;
      app.invalidate();
    };
  }, [app]);
  const locked = view.busy || view.uncertain;
  async function locate() {
    const scope = gateway.scope(),
      ticket = ++geoTicket.current;
    setGeoBusy(true);
    setGeoError('');
    try {
      const p = await geolocation.locate();
      if (ticket === geoTicket.current && scope === gateway.scope())
        app.select(p);
    } catch (error) {
      if (ticket === geoTicket.current && scope === gateway.scope())
        setGeoError(
          errorMessage((error as { code?: string }).code ?? 'GEO_UNAVAILABLE'),
        );
    } finally {
      if (ticket === geoTicket.current) setGeoBusy(false);
    }
  }
  return (
    <section className="bx-map-editor">
      <style>{locationStyles}</style>
      <h2>Mapa y ubicación</h2>
      {view.phase === 'error' ? (
        <>
          <p role="alert">No pudimos consultar la ubicación.</p>
          <button onClick={() => void app.read()}>Reintentar</button>
        </>
      ) : !view.data ? (
        <p role="status">Consultando ubicación…</p>
      ) : (
        <>
          <p>
            <strong>Dirección pública:</strong>{' '}
            {view.data.address ||
              'Registra la dirección en la pestaña Barbería.'}
          </p>
          <p>
            Selecciona el punto en el mapa o arrastra el marcador. Tu ubicación
            actual solo se propone; guarda para confirmarla.
          </p>
          <div className="bx-map-editor-map">
            <LocationMap
              point={view.draft}
              select={
                locked
                  ? undefined
                  : (p) => {
                      geoTicket.current++;
                      setGeoBusy(false);
                      app.select(p);
                    }
              }
            />
          </div>
          <div className="bx-map-tools">
            <button
              type="button"
              disabled={locked || geoBusy}
              onClick={() => void locate()}
            >
              {geoBusy ? 'Obteniendo ubicación…' : 'Usar mi ubicación actual'}
            </button>
            <span>
              {view.draft
                ? `${view.draft.latitude.toFixed(6)}, ${view.draft.longitude.toFixed(6)}`
                : 'Ubicación no registrada'}
            </span>
          </div>
          {geoError && (
            <p role="alert" className="bx-map-error">
              {geoError}
            </p>
          )}
          {view.error && (
            <p role="alert" className="bx-map-error">
              {errorMessage(view.error)}
            </p>
          )}
          {view.notice && (
            <p role="status" className="bx-map-notice">
              {view.notice}
            </p>
          )}
          <div className="bx-map-tools" style={{ marginTop: 18 }}>
            <button
              className="bx-map-save"
              disabled={view.busy || (!view.dirty && !view.uncertain)}
              onClick={() => {
                geoTicket.current++;
                setGeoBusy(false);
                void app.save().then(() => {
                  if (app.getSnapshot().notice) onSaved();
                });
              }}
            >
              {view.busy
                ? 'Guardando…'
                : view.uncertain
                  ? 'Reintentar guardado'
                  : 'Guardar ubicación'}
            </button>
            <button
              disabled={locked || !view.dirty}
              onClick={() => {
                geoTicket.current++;
                setGeoBusy(false);
                app.cancel();
              }}
            >
              Cancelar
            </button>
            <button
              disabled={locked || (!view.draft && !view.data.point)}
              onClick={() => {
                geoTicket.current++;
                setGeoBusy(false);
                app.select(null);
              }}
            >
              Retirar ubicación
            </button>
          </div>
        </>
      )}
    </section>
  );
}
export function LocationPublicWeb({
  gateway,
  shop,
  address,
  fallback,
}: {
  gateway: LocationGateway;
  shop: string;
  address: string;
  fallback: React.ReactNode;
}) {
  const [data, setData] = useState<LocationView | null>(null),
    [failed, setFailed] = useState(false),
    [refresh, setRefresh] = useState(0),
    [open, setOpen] = useState(false),
    [closing, setClosing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let active = true;
    const scope = gateway.scope();
    void gateway
      .read(shop, false)
      .then((r) => {
        if (active && scope === gateway.scope()) {
          setData(r);
          setFailed(false);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [gateway, shop, refresh]);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  function close() {
    if (closing) return;
    setClosing(true);
    timer.current = setTimeout(
      () => {
        dialog.current?.close();
        setOpen(false);
        setClosing(false);
        trigger.current?.focus({ preventScroll: true });
      },
      globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ? 0
        : 160,
    );
  }
  if (!data?.point)
    return (
      <>
        {fallback}
        {failed && (
          <p className="bx-sd-caption" role="alert">
            No se pudo consultar la ubicación exacta.{' '}
            <button onClick={() => setRefresh((v) => v + 1)}>Reintentar</button>
          </p>
        )}
      </>
    );
  const point = data.point;
  return (
    <>
      <style>{locationStyles}</style>
      <div className="bx-location-preview">
        <LocationMap point={point} interactive={false} />
      </div>
      <button
        ref={trigger}
        type="button"
        className="bx-sd-outline"
        onClick={() => setOpen(true)}
      >
        Ver en el mapa
      </button>
      {open && (
        <dialog
          ref={dialog}
          className={'bx-map-modal' + (closing ? ' is-closing' : '')}
          aria-labelledby="bx-map-title"
          aria-modal="true"
          onCancel={(e) => {
            e.preventDefault();
            close();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              const b = e.currentTarget.getBoundingClientRect();
              if (
                e.clientX < b.left ||
                e.clientX > b.right ||
                e.clientY < b.top ||
                e.clientY > b.bottom
              )
                close();
            }
          }}
          onClose={() => {
            setOpen(false);
            setClosing(false);
            trigger.current?.focus({ preventScroll: true });
          }}
        >
          <header>
            <h2 id="bx-map-title">Ubicación de la barbería</h2>
            <button
              autoFocus
              type="button"
              aria-label="Cerrar mapa"
              onClick={close}
            >
              <UiIcon name="close" />
            </button>
          </header>
          <div className="bx-map-modal-map">
            <LocationMap point={point} />
          </div>
          <footer>
            <p>{address}</p>
            <a
              href={directions(point)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Cómo llegar
            </a>
          </footer>
        </dialog>
      )}
    </>
  );
}
