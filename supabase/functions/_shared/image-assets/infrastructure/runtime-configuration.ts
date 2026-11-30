// Destination selection is infrastructure, never an authorization claim.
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
