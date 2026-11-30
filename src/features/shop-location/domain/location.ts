export class LocationError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
export interface Coordinates {
  readonly latitude: number;
  readonly longitude: number;
}
export interface LocationView {
  readonly point: Coordinates | null;
  readonly revision: number;
  readonly address: string;
}
export function coordinates(
  latitude: number | null,
  longitude: number | null,
): Coordinates | null {
  if (latitude === null && longitude === null) return null;
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  )
    throw new LocationError('INVALID_INPUT');
  return { latitude, longitude };
}
export function directions(point: Coordinates) {
  const valid = coordinates(point.latitude, point.longitude)!;
  return (
    'https://www.google.com/maps/dir/?api=1&destination=' +
    encodeURIComponent(valid.latitude + ',' + valid.longitude)
  );
}
export function locationView(raw: unknown): LocationView {
  if (!raw || typeof raw !== 'object')
    throw new LocationError('DEPENDENCY_UNAVAILABLE');
  const r = raw as Record<string, unknown>;
  if (
    typeof r.address !== 'string' ||
    !Number.isSafeInteger(r.revision) ||
    (r.revision as number) < 0
  )
    throw new LocationError('DEPENDENCY_UNAVAILABLE');
  const p = r.point as Coordinates | null;
  if (
    p !== null &&
    (!p || typeof p.latitude !== 'number' || typeof p.longitude !== 'number')
  )
    throw new LocationError('DEPENDENCY_UNAVAILABLE');
  return {
    address: r.address,
    revision: r.revision as number,
    point: p === null ? null : coordinates(p.latitude, p.longitude),
  };
}
