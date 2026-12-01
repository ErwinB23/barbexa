import { useContext } from 'react';
import { ShopPhotoContext } from '../../../shared/ui/shop-photo-context';
import { WorkspaceIcon } from '../../../shared/ui/workspace-icon.web';
import type { VisibleBookingShop } from '../application/booking-offer-gateway';
import { StaticImageWeb } from '../../../shared/ui/static-image.web';
const illustration = '/images/login-barbershop-1920x1080.generated.jpg';
export function ShopCardWeb({
  shop,
  onOpen,
}: {
  shop: VisibleBookingShop;
  onOpen: (shop: string) => void;
}) {
  const shopPhoto = useContext(ShopPhotoContext);
  return (
    <article className="bx-shop-card">
      <div className="bx-shop-picture">
        {shopPhoto.render?.(shop.barbershopId, shop.name) ?? (
          <>
            <StaticImageWeb
              src={illustration}
              alt=""
              loading="lazy"
              decoding="async"
              width={1920}
              height={1080}
            />
            <span>Imagen ilustrativa</span>
          </>
        )}
      </div>
      <div className="bx-shop-info">
        <div>
          <h3>{shop.name}</h3>
          <p>
            <WorkspaceIcon name="pin" />
            {shop.address || 'Dirección no indicada'}
          </p>
          <span className="bx-shop-status">
            {shop.publicationState === 'paused'
              ? 'Reservas pausadas'
              : 'Consulta servicios y horarios'}
          </span>
        </div>
        <button
          className="bx-card-button"
          type="button"
          onClick={() => onOpen(shop.barbershopId)}
          aria-label={`Ver barbería ${shop.name}`}
        >
          Ver barbería <WorkspaceIcon name="chevron" />
        </button>
      </div>
    </article>
  );
}
