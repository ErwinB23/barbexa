import {
  FavoriteError,
  favoriteId,
  type FavoriteShop,
} from '../domain/favorites';
export interface FavoritesGateway {
  list(): Promise<readonly FavoriteShop[]>;
  set(
    shopId: string,
    saved: boolean,
    requestId: string,
  ): Promise<{ saved: boolean }>;
  receipt(
    requestId: string,
  ): Promise<{ state: 'not-found' | 'committed'; saved?: boolean }>;
}
export interface FavoritesView {
  readonly phase: 'idle' | 'loading' | 'ready' | 'error';
  readonly shops: readonly FavoriteShop[];
  readonly pending: readonly string[];
  readonly errors: Readonly<Record<string, string>>;
}
export function createFavorites(deps: {
  gateway: FavoritesGateway;
  scope: () => string | null;
  id: () => string;
}) {
  const initial = (): FavoritesView => ({
    phase: 'idle',
    shops: [],
    pending: [],
    errors: {},
  });
  let view = initial(),
    owner = deps.scope(),
    sequence = 0,
    readTicket = 0;
  const listeners = new Set<() => void>();
  const operations = new Map<
    string,
    {
      request: string;
      saved: boolean;
      before: boolean;
      shop: FavoriteShop;
      flight?: Promise<void>;
    }
  >();
  const publish = (patch: Partial<FavoritesView>) => {
    view = Object.freeze({
      ...view,
      ...patch,
      pending: [...operations.keys()],
    });
    for (const listener of listeners) listener();
  };
  const invalidate = () => {
    sequence++;
    owner = deps.scope();
    operations.clear();
    view = initial();
    for (const listener of listeners) listener();
  };
  const capture = () => {
    if (owner !== deps.scope()) invalidate();
    if (!owner) throw new FavoriteError('UNAUTHENTICATED');
    return sequence;
  };
  const current = (token: number) =>
    token === sequence && owner === deps.scope() && !!owner;
  const apply = (
    shops: readonly FavoriteShop[],
    shop: FavoriteShop,
    saved: boolean,
  ) =>
    saved
      ? [shop, ...shops.filter((s) => s.barbershopId !== shop.barbershopId)]
      : shops.filter((s) => s.barbershopId !== shop.barbershopId);
  return {
    getSnapshot: () => view,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    invalidate,
    async read() {
      const token = capture(),
        ticket = ++readTicket;
      publish({ phase: 'loading' });
      try {
        let shops = await deps.gateway.list();
        if (!current(token) || ticket !== readTicket) return;
        for (const op of operations.values())
          shops = apply(shops, op.shop, op.saved);
        publish({ phase: 'ready', shops });
      } catch {
        if (current(token) && ticket === readTicket)
          publish({ phase: 'error' });
      }
    },
    toggle(shop: FavoriteShop): Promise<void> {
      const token = capture(),
        key = favoriteId(shop.barbershopId);
      let op = operations.get(key);
      if (op?.flight) return op.flight;
      if (!op) {
        const before = view.shops.some((s) => s.barbershopId === key);
        op = { request: deps.id(), before, saved: !before, shop };
        operations.set(key, op);
      }
      const operation = op;
      publish({
        shops: apply(view.shops, shop, operation.saved),
        errors: { ...view.errors, [key]: '' },
      });
      // Defer transport one microtask so every synchronous repeated tap shares flight.
      const flight = Promise.resolve().then(async () => {
        try {
          let result: { saved: boolean };
          try {
            result = await deps.gateway.set(
              key,
              operation.saved,
              operation.request,
            );
          } catch (error) {
            if (
              error instanceof FavoriteError &&
              !['DEPENDENCY_UNAVAILABLE'].includes(error.code)
            )
              throw error;
            const receipt = await deps.gateway.receipt(operation.request);
            if (
              receipt.state !== 'committed' ||
              typeof receipt.saved !== 'boolean'
            )
              throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
            result = { saved: receipt.saved };
          }
          if (!current(token)) return;
          if (result.saved !== operation.saved)
            throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
          operations.delete(key);
          readTicket++;
          publish({
            shops: apply(view.shops, operation.shop, result.saved),
            phase: 'ready',
          });
        } catch (error) {
          if (!current(token)) return;
          const code =
            error instanceof FavoriteError
              ? error.code
              : 'DEPENDENCY_UNAVAILABLE';
          if (code !== 'DEPENDENCY_UNAVAILABLE') {
            operations.delete(key);
            readTicket++;
            publish({
              phase: 'ready',
              shops: apply(view.shops, operation.shop, operation.before),
              errors: { ...view.errors, [key]: code },
            });
          } else publish({ errors: { ...view.errors, [key]: code } });
        } finally {
          operation.flight = undefined;
        }
      });
      operation.flight = flight;
      return flight;
    },
  };
}
export type FavoritesApplication = ReturnType<typeof createFavorites>;
