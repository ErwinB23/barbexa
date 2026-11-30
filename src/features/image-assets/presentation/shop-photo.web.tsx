import { useEffect, useState } from 'react';
import type { ImageGateway } from '../application/image-gateway';
import { SiteIcon } from '../../../shared/ui/site-icon.web';
import { frameShopProfile } from './profile-framing.web';
export function ShopPhotoWeb({
  gateway,
  shopId,
  name,
  purpose = 'cover',
}: {
  gateway: ImageGateway;
  shopId: string;
  name: string;
  purpose?: 'cover' | 'profile';
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true,
      objectUrl: string | null = null;
    void gateway
      .read({
        action:
          purpose === 'profile' ? 'read-shop-profile-photo' : 'read-shop-photo',
        barbershopId: shopId,
        context: 'catalog',
      })
      .then(async (result) => {
        if (!active || !result.bytes) return;
        const blob = new Blob([result.bytes as Uint8Array<ArrayBuffer>], {
          type: 'image/webp',
        });
        const framed =
          purpose === 'profile' ? await frameShopProfile(blob) : blob;
        if (!active) return;
        objectUrl = URL.createObjectURL(framed);
        setUrl(objectUrl);
      })
      .catch(() => {
        /* An unavailable or unauthorized cover keeps the fallback. */
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [gateway, shopId, purpose]);
  if (purpose === 'profile')
    return url ? (
      <img
        className="bx-shop-profile-image"
        src={url}
        alt={`Perfil de ${name}`}
        onError={() => setUrl(null)}
      />
    ) : (
      <SiteIcon name="scissors" />
    );
  return (
    <>
      <img
        src={url || '/images/login-barbershop-1920x1080.generated.jpg'}
        alt={url ? `Fotografía de ${name}` : `Imagen alternativa de ${name}`}
        loading="lazy"
        onError={() => setUrl(null)}
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
      />
      {!url && (
        <span className="bx-shop-photo-alternative">Imagen ilustrativa</span>
      )}
    </>
  );
}
