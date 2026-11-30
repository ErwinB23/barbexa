import {
  ReviewError,
  reviewId,
  reviewInput,
  type ShopReviews,
} from '../domain/reviews';
export interface ReviewDraft {
  readonly rating: number;
  readonly comment: string;
  readonly expectedRevision: number;
  readonly requestId: string;
}
export interface ReviewsGateway {
  list(shop: string, cursor: string | null): Promise<ShopReviews>;
  save(shop: string, draft: ReviewDraft): Promise<{ revision: number }>;
  receipt(
    request: string,
  ): Promise<{ state: 'not-found' | 'committed'; revision?: number }>;
}
export interface ReviewsView {
  readonly phase: 'idle' | 'loading' | 'ready' | 'error';
  readonly data: ShopReviews | null;
  readonly rating: number;
  readonly comment: string;
  readonly dirty: boolean;
  readonly saving: boolean;
  readonly moreBusy: boolean;
  readonly uncertain: boolean;
  readonly error: string;
  readonly notice: string;
}
export function createReviews(deps: {
  shop: string;
  gateway: ReviewsGateway;
  scope: () => string | null;
  id: () => string;
}) {
  reviewId(deps.shop);
  const initial = (): ReviewsView => ({
    phase: 'idle',
    data: null,
    rating: 0,
    comment: '',
    dirty: false,
    saving: false,
    moreBusy: false,
    uncertain: false,
    error: '',
    notice: '',
  });
  let view = initial(),
    owner = deps.scope(),
    epoch = 0,
    ticket = 0,
    draftRevision = 0,
    pending: ReviewDraft | null = null,
    flight: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const publish = (patch: Partial<ReviewsView>) => {
    view = { ...view, ...patch };
    for (const fn of listeners) fn();
  };
  const invalidate = () => {
    epoch++;
    ticket++;
    owner = deps.scope();
    pending = null;
    draftRevision = 0;
    flight = null;
    view = initial();
    for (const fn of listeners) fn();
  };
  const capture = () => {
    if (owner !== deps.scope()) invalidate();
    if (!owner) throw new ReviewError('UNAUTHENTICATED');
    return epoch;
  };
  const current = (e: number) =>
    e === epoch && owner === deps.scope() && !!owner;
  async function read() {
    const e = capture(),
      t = ++ticket;
    publish({ phase: 'loading', moreBusy: false });
    try {
      const data = await deps.gateway.list(deps.shop, null);
      if (!current(e) || t !== ticket) return;
      if (!view.dirty && !pending) draftRevision = data.own?.revision ?? 0;
      publish({
        data,
        phase: 'ready',
        ...(!view.dirty && !pending
          ? { rating: data.own?.rating ?? 0, comment: data.own?.comment ?? '' }
          : {}),
      });
    } catch {
      if (current(e) && t === ticket) publish({ phase: 'error' });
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
    edit(rating: number, comment: string) {
      capture();
      if (view.saving || pending) return;
      publish({ rating, comment, dirty: true, error: '', notice: '' });
    },
    async more() {
      const e = capture(),
        t = ticket,
        data = view.data;
      if (view.moreBusy || !data?.nextCursor) return;
      publish({ moreBusy: true });
      try {
        const next = await deps.gateway.list(deps.shop, data.nextCursor);
        if (!current(e) || t !== ticket) return;
        const all = [...data.items, ...next.items];
        publish({
          data: {
            ...next,
            items: all.filter(
              (r, i) => all.findIndex((x) => x.id === r.id) === i,
            ),
          },
          moreBusy: false,
          error: '',
        });
      } catch {
        if (current(e) && t === ticket)
          publish({ moreBusy: false, error: 'DEPENDENCY_UNAVAILABLE' });
      }
    },
    save(): Promise<void> {
      const e = capture();
      if (flight) return flight;
      if (!pending) {
        try {
          if (!view.data?.canReview)
            throw new ReviewError('REVIEW_NOT_ELIGIBLE');
          const input = reviewInput(view.rating, view.comment);
          pending = {
            ...input,
            expectedRevision: draftRevision,
            requestId: deps.id(),
          };
        } catch (error) {
          publish({
            error: error instanceof ReviewError ? error.code : 'INVALID_INPUT',
          });
          return Promise.resolve();
        }
      }
      const op = pending;
      publish({ saving: true, error: '', notice: '' });
      const work = Promise.resolve().then(async () => {
        try {
          let result;
          try {
            result = await deps.gateway.save(deps.shop, op);
          } catch (error) {
            if (
              error instanceof ReviewError &&
              error.code !== 'DEPENDENCY_UNAVAILABLE'
            )
              throw error;
            const receipt = await deps.gateway.receipt(op.requestId);
            if (receipt.state !== 'committed')
              throw new ReviewError('DEPENDENCY_UNAVAILABLE');
            result = { revision: receipt.revision };
          }
          if (!current(e)) return;
          if (
            !Number.isSafeInteger(result.revision) ||
            result.revision !== op.expectedRevision + 1
          )
            throw new ReviewError('DEPENDENCY_UNAVAILABLE');
          pending = null;
          ticket++;
          publish({
            saving: false,
            uncertain: false,
            dirty: false,
            notice: 'Tu reseña se guardó correctamente.',
          });
          await read();
        } catch (error) {
          if (!current(e)) return;
          const code =
            error instanceof ReviewError
              ? error.code
              : 'DEPENDENCY_UNAVAILABLE';
          if (code === 'DEPENDENCY_UNAVAILABLE')
            publish({ saving: false, uncertain: true, error: code });
          else {
            pending = null;
            publish({ saving: false, uncertain: false, error: code });
            if (code === 'REVIEW_CHANGED') {
              await read();
              if (current(e)) {
                if (view.phase === 'ready')
                  draftRevision = view.data?.own?.revision ?? 0;
                publish({ error: code });
              }
            }
          }
        } finally {
          if (current(e)) {
            flight = null;
            publish({ saving: false });
          }
        }
      });
      flight = work;
      return work;
    },
  };
}
export type ReviewsApplication = ReturnType<typeof createReviews>;
