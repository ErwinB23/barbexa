import { useEffect, useState } from 'react';
import type { ImageGateway } from '../application/image-gateway';
export function ProfessionalPhotoWeb({
  gateway,
  shopId,
  barberId,
  name,
}: {
  gateway: ImageGateway;
  shopId: string;
  barberId: string;
  name: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true,
      objectUrl: string | null = null;
    void gateway
      .read({
        action: 'read-professional-photo',
        barbershopId: shopId,
        barberId,
      })
      .then((result) => {
        if (!active) return;
        if (result.bytes) {
          objectUrl = URL.createObjectURL(
            new Blob([result.bytes as Uint8Array<ArrayBuffer>], {
              type: 'image/webp',
            }),
          );
          setUrl(objectUrl);
        }
      })
      .catch(() => {
        /* The existing initials remain; no private failure details. */
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [gateway, shopId, barberId]);
  return url ? (
    <img
      src={url}
      alt={`Fotografía de ${name}`}
      style={{
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        borderRadius: '50%',
      }}
    />
  ) : (
    <span aria-label={`Sin fotografía disponible de ${name}`}>
      {Array.from(name.trim())[0]?.toLocaleUpperCase('es') || 'B'}
    </span>
  );
}
