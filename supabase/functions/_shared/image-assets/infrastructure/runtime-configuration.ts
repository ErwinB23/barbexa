// Destination selection is infrastructure, never an authorization claim.
export function imageMaintenanceToken(
  get: (name: string) => string | undefined,
  cloud: boolean,
): string | undefined {
  if (!cloud)
    return (
      get('BARBERIA_SERVICE_SECRET_KEY') ?? get('SUPABASE_SERVICE_ROLE_KEY')
    );
  const token = get('BARBEXA_IMAGE_MAINTENANCE_JWT');
  if (!token) return undefined;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return undefined;
    const claims: unknown = JSON.parse(
      atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')),
    );
    if (
      !claims ||
      typeof claims !== 'object' ||
      Array.isArray(claims) ||
      !('iss' in claims) ||
      claims.iss !== 'supabase' ||
      !('ref' in claims) ||
      claims.ref !== 'vuoncrtkkkquvddunrxx' ||
      !('role' in claims) ||
      claims.role !== 'service_role' ||
      !('exp' in claims) ||
      !Number.isSafeInteger(claims.exp) ||
      Number(claims.exp) <= Math.floor(Date.now() / 1000)
    )
      return undefined;
    // Configuration guard only. The gateway verifies the signature; the handler
    // checks the exact configured credential plus the independent secret.
    return token;
  } catch {
    return undefined;
  }
}
export function imageRuntimeConfiguration(
  get: (name: string) => string | undefined,
) {
  const baseUrl = get('SUPABASE_URL') ?? '';
  const cloud = baseUrl === 'https://vuoncrtkkkquvddunrxx.supabase.co';
  if (
    get('BARBEXA_IMAGE_ASSETS_ENABLED') !== 'true' ||
    (!cloud &&
      !/^http:\/\/(?:kong|supabase_kong_app-barberia-002-local|127\.0\.0\.1)(?::(?:8000|54421))?$/.test(
        baseUrl,
      ))
  )
    return null;
  return { baseUrl, cloud };
}
