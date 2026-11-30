export class FavoriteError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
export interface FavoriteShop {
  readonly barbershopId: string;
  readonly name: string;
  readonly address: string;
  readonly publicContact: string;
  readonly publicationState: 'published' | 'paused';
}
export function favoriteId(value: unknown): string {
  if (
    typeof value !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
      value,
    )
  )
    throw new FavoriteError('INVALID_INPUT');
  return value;
}
export function favoriteShops(raw: unknown): readonly FavoriteShop[] {
  if (!Array.isArray(raw)) throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
  const shops = raw.map((value) => {
    if (
      !value ||
      typeof value !== 'object' ||
      typeof value.name !== 'string' ||
      !value.name.trim() ||
      typeof value.address !== 'string' ||
      typeof value.publicContact !== 'string' ||
      !['published', 'paused'].includes(value.publicationState)
    )
      throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
    return {
      barbershopId: favoriteId(value.barbershopId),
      name: value.name,
      address: value.address,
      publicContact: value.publicContact,
      publicationState: value.publicationState as 'published' | 'paused',
    };
  });
  if (new Set(shops.map((shop) => shop.barbershopId)).size !== shops.length)
    throw new FavoriteError('DEPENDENCY_UNAVAILABLE');
  return shops;
}
