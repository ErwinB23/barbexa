import type { ImgHTMLAttributes } from 'react';

// Derived from the same originals, at the same intrinsic dimensions. This is only
// a delivery format choice: presentation remains owned by each existing surface.
const optimized: Record<string, string> = {
  '/images/barbexa-logo.png': '/images/barbexa-logo.webp',
  '/images/login-barbershop-1920x1080.generated.jpg':
    '/images/login-barbershop-1920x1080.generated.webp',
};
export function StaticImageWeb({
  src,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const webp = src ? optimized[src] : undefined;
  return webp ? (
    <picture style={{ display: 'contents' }}>
      <source type="image/webp" srcSet={webp} style={{ display: 'none' }} />
      <img {...props} src={src} />
    </picture>
  ) : (
    <img {...props} src={src} />
  );
}
