import { ReviewError, reviewId, reviewSnapshot } from '../domain/reviews';
import type { ReviewsGateway } from '../application/reviews';
export function createReviewsHttp(options: {
  baseUrl: string;
  publicKey: string;
  cloudEnabled?: boolean;
  getAccessToken: () => Promise<string | null>;
  scope: () => string | null;
  fetcher?: typeof fetch;
}): ReviewsGateway {
  const cloud = options.baseUrl === 'https://vuoncrtkkkquvddunrxx.supabase.co';
  if (
    options.publicKey.startsWith('sb_secret_') ||
    (options.baseUrl !== 'http://127.0.0.1:54421' &&
      !(
        cloud &&
        options.cloudEnabled === true &&
        /^sb_publishable_[A-Za-z0-9_-]{16,200}$/.test(options.publicKey)
      ))
  )
    throw new ReviewError('DEPENDENCY_UNAVAILABLE');
  async function rpc(
    name: string,
    body: Record<string, unknown>,
  ): Promise<unknown> {
    const scope = options.scope();
    if (!scope) throw new ReviewError('UNAUTHENTICATED');
    try {
      const token = await options.getAccessToken();
      if (!token || scope !== options.scope())
        throw new ReviewError('UNAUTHENTICATED');
      if (cloud) {
        try {
          const claims = JSON.parse(
            atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
          ) as { iss?: unknown; role?: unknown };
          if (
            claims.iss !== options.baseUrl + '/auth/v1' ||
            claims.role !== 'authenticated'
          )
            throw Error('TOKEN_TARGET');
        } catch {
          throw new ReviewError('UNAUTHENTICATED');
        }
      }
      const response = await (options.fetcher ?? fetch)(
        options.baseUrl + '/rest/v1/rpc/' + name,
        {
          method: 'POST',
          headers: {
            apikey: options.publicKey,
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
        },
      );
      const value: unknown = await response.json();
      if (scope !== options.scope()) throw new ReviewError('UNAUTHENTICATED');
      if (!response.ok) {
        const message =
          value && typeof value === 'object' && 'message' in value
            ? String(value.message)
            : '';
        throw new ReviewError(
          [
            'INVALID_INPUT',
            'NOT_AVAILABLE',
            'UNAUTHENTICATED',
            'PROFILE_REQUIRED',
            'REVIEW_NOT_ELIGIBLE',
            'REVIEW_CHANGED',
            'IDEMPOTENCY_CONFLICT',
          ].includes(message)
            ? message
            : 'DEPENDENCY_UNAVAILABLE',
        );
      }
      return value;
    } catch (error) {
      if (error instanceof ReviewError) throw error;
      throw new ReviewError('DEPENDENCY_UNAVAILABLE');
    }
  }
  function version(raw: unknown): number {
    if (typeof raw !== 'number' || !Number.isSafeInteger(raw) || raw < 1)
      throw new ReviewError('DEPENDENCY_UNAVAILABLE');
    return raw;
  }
  return {
    async list(shop, cursor) {
      reviewId(shop);
      if (cursor !== null) reviewId(cursor);
      const data = reviewSnapshot(
        await rpc('get_shop_reviews', {
          p_barbershop_id: shop,
          p_cursor: cursor,
        }),
      );
      if (data.barbershopId !== shop)
        throw new ReviewError('DEPENDENCY_UNAVAILABLE');
      return data;
    },
    async save(shop, draft) {
      reviewId(shop);
      reviewId(draft.requestId);
      const value = (await rpc('save_own_shop_review', {
        p_barbershop_id: shop,
        p_rating: draft.rating,
        p_comment: draft.comment,
        p_expected_revision: draft.expectedRevision,
        p_request_id: draft.requestId,
      })) as { revision?: unknown } | null;
      return { revision: version(value?.revision) };
    },
    async receipt(request) {
      reviewId(request);
      const value = (await rpc('get_own_shop_review_operation', {
        p_request_id: request,
      })) as { state?: unknown; revision?: unknown } | null;
      if (value?.state === 'not-found') return { state: 'not-found' };
      if (value?.state === 'committed')
        return { state: 'committed', revision: version(value.revision) };
      throw new ReviewError('DEPENDENCY_UNAVAILABLE');
    },
  };
}
