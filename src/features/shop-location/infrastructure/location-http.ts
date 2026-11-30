import {
  LocationError,
  locationView,
  type Coordinates,
} from '../domain/location';
import type { LocationGateway } from '../application/location';
export function createLocationHttp(options: {
  baseUrl: string;
  publicKey: string;
  cloudEnabled?: boolean;
  getAccessToken: () => Promise<string | null>;
  scope: () => string | null;
  fetcher?: typeof fetch;
}): LocationGateway {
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
    throw new LocationError('DEPENDENCY_UNAVAILABLE');
  async function rpc(
    name: string,
    body: Record<string, unknown>,
  ): Promise<unknown> {
    const scope = options.scope();
    if (!scope) throw new LocationError('UNAUTHENTICATED');
    try {
      const token = await options.getAccessToken();
      if (!token || scope !== options.scope())
        throw new LocationError('UNAUTHENTICATED');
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
          throw new LocationError('UNAUTHENTICATED');
        }
      }
      const r = await (options.fetcher ?? fetch)(
        options.baseUrl + '/rest/v1/rpc/' + name,
        {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(15000),
          headers: {
            apikey: options.publicKey,
            Authorization: 'Bearer ' + token,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        },
      );
      const raw: unknown = await r.json();
      if (scope !== options.scope()) throw new LocationError('UNAUTHENTICATED');
      if (!r.ok) {
        const code =
          raw && typeof raw === 'object' && 'message' in raw
            ? String(raw.message)
            : '';
        throw new LocationError(
          [
            'FORBIDDEN',
            'UNAUTHENTICATED',
            'NOT_AVAILABLE',
            'INVALID_INPUT',
            'LOCATION_CHANGED',
            'IDEMPOTENCY_CONFLICT',
          ].includes(code)
            ? code
            : 'DEPENDENCY_UNAVAILABLE',
        );
      }
      return raw;
    } catch (e) {
      if (e instanceof LocationError) throw e;
      throw new LocationError('DEPENDENCY_UNAVAILABLE');
    }
  }
  const version = (raw: unknown) => {
    const r = raw as { revision?: unknown } | null;
    if (
      typeof r?.revision !== 'number' ||
      !Number.isSafeInteger(r.revision) ||
      r.revision < 1
    )
      throw new LocationError('DEPENDENCY_UNAVAILABLE');
    return { revision: r.revision };
  };
  return {
    scope: options.scope,
    read: async (shop, manage) =>
      locationView(
        await rpc('get_shop_location', {
          p_barbershop_id: shop,
          p_manage: manage,
        }),
      ),
    save: async (
      shop: string,
      point: Coordinates | null,
      revision: number,
      request: string,
    ) =>
      version(
        await rpc('save_shop_location', {
          p_barbershop_id: shop,
          p_latitude: point?.latitude ?? null,
          p_longitude: point?.longitude ?? null,
          p_expected_revision: revision,
          p_request_id: request,
        }),
      ),
    receipt: async (request) => {
      const raw = (await rpc('get_own_location_operation', {
        p_request_id: request,
      })) as { state?: unknown } | null;
      if (raw?.state === 'not-found') return { state: 'not-found' };
      if (raw?.state === 'committed')
        return { state: 'committed', ...version(raw) };
      throw new LocationError('DEPENDENCY_UNAVAILABLE');
    },
  };
}
