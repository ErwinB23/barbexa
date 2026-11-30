import { FavoriteError, favoriteId, favoriteShops } from '../domain/favorites';
import type { FavoritesGateway } from '../application/favorites';
export function createFavoritesHttp(options: {
  baseUrl: string;
  publicKey: string;
  cloudEnabled?: boolean;
  getAccessToken: () => Promise<string | null>;
  scope: () => string | null;
  fetcher?: typeof fetch;
}): FavoritesGateway {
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
    throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
  async function rpc(
    name: string,
    data: Record<string, unknown>,
  ): Promise<unknown> {
    const scope = options.scope();
    if (!scope) throw new FavoriteError('UNAUTHENTICATED');
    try {
      const token = await options.getAccessToken();
      if (!token || scope !== options.scope())
        throw new FavoriteError('UNAUTHENTICATED');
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
          throw new FavoriteError('UNAUTHENTICATED');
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
          body: JSON.stringify(data),
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
        },
      );
      const value: unknown = await response.json();
      if (scope !== options.scope()) throw new FavoriteError('UNAUTHENTICATED');
      if (!response.ok) {
        const message =
          value && typeof value === 'object' && 'message' in value
            ? String(value.message)
            : '';
        throw new FavoriteError(
          [
            'INVALID_INPUT',
            'NOT_AVAILABLE',
            'IDEMPOTENCY_CONFLICT',
            'UNAUTHENTICATED',
            'PROFILE_REQUIRED',
          ].includes(message)
            ? message
            : 'DEPENDENCY_UNAVAILABLE',
        );
      }
      return value;
    } catch (error) {
      if (error instanceof FavoriteError) throw error;
      throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
    }
  }
  return {
    list: async () => favoriteShops(await rpc('list_own_shop_favorites', {})),
    async set(shop, saved, request) {
      favoriteId(shop);
      favoriteId(request);
      const result = (await rpc('set_own_shop_favorite', {
        p_barbershop_id: shop,
        p_saved: saved,
        p_request_id: request,
      })) as { saved?: unknown } | null;
      if (typeof result?.saved !== 'boolean')
        throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
      return { saved: result.saved };
    },
    async receipt(request) {
      favoriteId(request);
      const result = (await rpc('get_own_favorite_operation', {
        p_request_id: request,
      })) as { state?: unknown; saved?: unknown } | null;
      if (result?.state === 'not-found') return { state: 'not-found' };
      if (result?.state === 'committed' && typeof result.saved === 'boolean')
        return { state: 'committed', saved: result.saved };
      throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
    },
  };
}
