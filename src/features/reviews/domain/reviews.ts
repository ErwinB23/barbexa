export class ReviewError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
export function reviewId(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
      value,
    )
  )
    throw new ReviewError('INVALID_INPUT');
  return value;
}
export function reviewInput(rating: number, comment: string) {
  const text = comment.trim();
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    !text ||
    text.length > 1000
  )
    throw new ReviewError('INVALID_INPUT');
  return { rating, comment: text };
}
export interface OwnReview {
  readonly rating: number;
  readonly comment: string;
  readonly revision: number;
  readonly updatedAt: string;
}
export interface PublishedReview {
  readonly id: string;
  readonly rating: number;
  readonly comment: string;
  readonly author: string;
  readonly mine: boolean;
  readonly updatedAt: string;
}
export interface ShopReviews {
  readonly barbershopId: string;
  readonly count: number;
  readonly average: number | null;
  readonly items: readonly PublishedReview[];
  readonly own: OwnReview | null;
  readonly canReview: boolean;
  readonly nextCursor: string | null;
}
export function reviewSnapshot(raw: unknown): ShopReviews {
  const fail = (): never => {
    throw new ReviewError('DEPENDENCY_UNAVAILABLE');
  };
  if (!raw || typeof raw !== 'object') return fail();
  const d = raw as Record<string, unknown>;
  const text = (v: unknown): string =>
    typeof v === 'string' && v.trim() ? v : fail();
  const stamp = (v: unknown): string =>
    typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : fail();
  const integer = (v: unknown, min: number): number =>
    typeof v === 'number' && Number.isSafeInteger(v) && v >= min ? v : fail();
  const fields = (v: unknown) => {
    if (!v || typeof v !== 'object') return fail();
    const r = v as Record<string, unknown>;
    if (typeof r.rating !== 'number' || typeof r.comment !== 'string')
      return fail();
    let input;
    try {
      input = reviewInput(r.rating, r.comment);
    } catch {
      return fail();
    }
    return { ...input, updatedAt: stamp(r.updatedAt) };
  };
  if (
    !Array.isArray(d.items) ||
    d.items.length > 20 ||
    typeof d.canReview !== 'boolean'
  )
    return fail();
  const count = integer(d.count, 0);
  if (
    count === 0
      ? d.average !== null
      : typeof d.average !== 'number' ||
        !Number.isFinite(d.average) ||
        d.average < 1 ||
        d.average > 5
  )
    return fail();
  const items = d.items.map((v: unknown) => {
    const f = fields(v),
      r = v as Record<string, unknown>;
    if (typeof r.mine !== 'boolean') return fail();
    return { ...f, id: reviewId(r.id), author: text(r.author), mine: r.mine };
  });
  if (
    items.length > count ||
    new Set(items.map((r) => r.id)).size !== items.length
  )
    return fail();
  const own =
    d.own === null
      ? null
      : {
          ...fields(d.own),
          revision: integer((d.own as Record<string, unknown>).revision, 1),
        };
  return {
    barbershopId: reviewId(d.barbershopId),
    count,
    average: d.average as number | null,
    items,
    own,
    canReview: d.canReview,
    nextCursor: d.nextCursor === null ? null : reviewId(d.nextCursor),
  };
}
