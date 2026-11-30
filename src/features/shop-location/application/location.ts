import {
  coordinates,
  LocationError,
  type Coordinates,
  type LocationView,
} from '../domain/location';
export interface LocationGateway {
  read(shop: string, manage: boolean): Promise<LocationView>;
  save(
    shop: string,
    point: Coordinates | null,
    revision: number,
    request: string,
  ): Promise<{ revision: number }>;
  receipt(
    request: string,
  ): Promise<{ state: 'not-found' | 'committed'; revision?: number }>;
  scope(): string | null;
}
export interface GeolocationPort {
  locate(): Promise<Coordinates>;
}
export function createLocationEditor(
  gateway: LocationGateway,
  shop: string,
  id: () => string,
) {
  let view = {
    data: null as LocationView | null,
    draft: null as Coordinates | null,
    phase: 'idle' as 'idle' | 'loading' | 'ready' | 'error',
    busy: false,
    dirty: false,
    uncertain: false,
    error: '',
    notice: '',
  };
  let owner = gateway.scope(),
    epoch = 0,
    ticket = 0,
    flight: Promise<void> | null = null,
    pending: null | {
      point: Coordinates | null;
      revision: number;
      request: string;
    } = null;
  const listeners = new Set<() => void>();
  const emit = (patch: Partial<typeof view>) => {
    view = { ...view, ...patch };
    for (const fn of listeners) fn();
  };
  const invalidate = () => {
    epoch++;
    ticket++;
    pending = null;
    flight = null;
    owner = gateway.scope();
    view = {
      data: null,
      draft: null,
      phase: 'idle',
      busy: false,
      dirty: false,
      uncertain: false,
      error: '',
      notice: '',
    };
  };
  const capture = () => {
    if (owner !== gateway.scope()) invalidate();
    if (!owner) throw new LocationError('UNAUTHENTICATED');
    return epoch;
  };
  const current = (e: number) =>
    e === epoch && owner === gateway.scope() && !!owner;
  async function read() {
    const e = capture(),
      t = ++ticket;
    emit({ phase: 'loading' });
    try {
      const data = await gateway.read(shop, true);
      if (current(e) && t === ticket)
        emit({
          data,
          draft: data.point,
          phase: 'ready',
          dirty: false,
          error: '',
        });
    } catch {
      if (current(e) && t === ticket)
        emit({ phase: 'error', error: 'DEPENDENCY_UNAVAILABLE' });
    }
  }
  return {
    getSnapshot: () => view,
    subscribe: (fn: () => void) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    invalidate,
    read,
    select(point: Coordinates | null) {
      capture();
      if (view.busy || pending) return;
      emit({
        draft:
          point === null ? null : coordinates(point.latitude, point.longitude),
        dirty: true,
        notice: '',
        error: '',
      });
    },
    cancel() {
      capture();
      if (!view.busy && !pending)
        emit({
          draft: view.data?.point ?? null,
          dirty: false,
          error: '',
          notice: '',
        });
    },
    save() {
      const e = capture();
      if (flight) return flight;
      if (!view.data) return Promise.resolve();
      pending ??= {
        point: view.draft,
        revision: view.data.revision,
        request: id(),
      };
      const op = pending;
      emit({ busy: true, error: '', notice: '' });
      const work = Promise.resolve().then(async () => {
        try {
          let result;
          try {
            result = await gateway.save(
              shop,
              op.point,
              op.revision,
              op.request,
            );
          } catch (error) {
            if (
              error instanceof LocationError &&
              error.code !== 'DEPENDENCY_UNAVAILABLE'
            )
              throw error;
            const receipt = await gateway.receipt(op.request);
            if (receipt.state !== 'committed')
              throw new LocationError('DEPENDENCY_UNAVAILABLE');
            result = receipt;
          }
          if (!current(e)) return;
          if (result.revision !== op.revision + 1)
            throw new LocationError('DEPENDENCY_UNAVAILABLE');
          pending = null;
          await read();
          if (current(e))
            emit({ uncertain: false, notice: 'Ubicación actualizada.' });
        } catch (error) {
          if (!current(e)) return;
          const code =
            error instanceof LocationError
              ? error.code
              : 'DEPENDENCY_UNAVAILABLE';
          if (code === 'DEPENDENCY_UNAVAILABLE')
            emit({ uncertain: true, error: code });
          else {
            pending = null;
            emit({ uncertain: false, error: code });
            if (code === 'LOCATION_CHANGED') {
              await read();
              if (current(e)) emit({ error: code });
            }
          }
        } finally {
          if (current(e)) {
            flight = null;
            emit({ busy: false });
          }
        }
      });
      flight = work;
      return work;
    },
  };
}
export type LocationEditor = ReturnType<typeof createLocationEditor>;
