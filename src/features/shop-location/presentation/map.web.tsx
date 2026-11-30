import { useEffect, useRef, useState, useContext } from 'react';
import type { Coordinates } from '../domain/location';
import { MapRuntimeContext, type MapMount } from './map-runtime-context';
export function LocationMap({
  point,
  select,
  interactive = true,
}: {
  point: Coordinates | null;
  select?: (p: Coordinates) => void;
  interactive?: boolean;
}) {
  const mountMap = useContext(MapRuntimeContext);
  const container = useRef<HTMLDivElement>(null),
    latest = useRef({ point, select }),
    handle = useRef<Awaited<ReturnType<MapMount>> | null>(null);
  const [status, setStatus] = useState('loading'),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    latest.current = { point, select };
  }, [point, select]);
  useEffect(() => {
    handle.current?.update(point);
  }, [point]);
  useEffect(() => {
    if (!mountMap) return;
    let active = true;
    const element = container.current!;
    void mountMap(element, {
      point: latest.current.point,
      interactive,
      select: latest.current.select
        ? (p) => latest.current.select?.(p)
        : undefined,
      ready: () => {
        if (active) setStatus('ready');
      },
      error: () => {
        if (active) setStatus('error');
      },
    })
      .then((map) => {
        if (!active) {
          map.remove();
          return;
        }
        handle.current = map;
        map.update(latest.current.point);
      })
      .catch(() => {
        if (active) setStatus('error');
      });
    return () => {
      active = false;
      handle.current?.remove();
      handle.current = null;
    };
  }, [interactive, attempt, mountMap]);
  return (
    <div className="bx-map-frame">
      <div
        className="bx-map-canvas"
        ref={container}
        aria-label={
          select
            ? 'Seleccionar ubicación de la barbería'
            : 'Mapa de la barbería'
        }
      />
      {status !== 'ready' && (
        <div
          className="bx-map-state"
          role={status === 'error' ? 'alert' : 'status'}
        >
          {status === 'error' ? (
            <>
              <span>No se pudo cargar el mapa.</span>
              <button
                type="button"
                onClick={() => {
                  setStatus('loading');
                  setAttempt((v) => v + 1);
                }}
              >
                Reintentar mapa
              </button>
            </>
          ) : (
            'Cargando mapa…'
          )}
        </div>
      )}
    </div>
  );
}
