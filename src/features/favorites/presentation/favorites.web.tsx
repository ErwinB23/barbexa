import { UiIcon } from '../../../shared/ui/ui-icon.web';
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { Link } from 'expo-router';
import {
  createFavorites,
  type FavoritesGateway,
  type FavoritesApplication,
} from '../application/favorites';
import type { FavoriteShop } from '../domain/favorites';
import { ShopFavoritesContext } from '../../../shared/ui/shop-favorites-context';
import { ShopCarouselWeb } from '../../../shared/ui/shop-carousel.web';
export const favoriteStyles = `
.bx-favorite-button{display:inline-flex;align-items:center;justify-content:center;flex:0 0 48px;width:48px;height:48px;padding:0;border:1px solid #e0bd83;border-radius:14px;color:#f6e7c8;background:#1b150eb0;cursor:pointer;transition:background .16s,color .16s;}
.bx-favorite-button svg{width:23px;height:23px;stroke:currentColor;fill:transparent;stroke-width:1.8;}
.bx-favorite-button[aria-pressed=true]{color:#f1ba70;background:#674019;}.bx-favorite-button[aria-pressed=true] svg{fill:currentColor;animation:bx-favorite-pop .2s ease-out;}
.bx-favorite-button:disabled{cursor:wait;opacity:.6;}.bx-favorite-button:focus-visible,.bx-favorites-toggle:focus-visible{outline:3px solid #d2aa67;outline-offset:4px;}
.bx-detail-actions{display:flex;gap:14px;align-items:center;align-self:flex-end;margin-bottom:5px;flex-wrap:wrap;justify-content:flex-end;}
.bx-favorite-control{position:relative;}.bx-favorite-feedback{position:absolute;z-index:2;right:0;top:100%;width:min(270px,70vw);padding:10px 12px;margin:8px 0 0!important;color:#8c3521;background:#fff5e9;border:1px solid #dbb68d;border-radius:10px;font-size:12px!important;line-height:1.5;box-shadow:0 8px 20px #0002;}
.bx-favorites{min-width:0;margin-inline:-1px;padding:8px 12px;border:1px solid #e6d5bd;border-radius:18px;background:#fffdf9;box-shadow:0 3px 14px #69491d06;}
.bx-favorites-toggle{display:flex;align-items:center;justify-content:flex-start;gap:12px;width:100%;min-height:44px;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit;}
.bx-home-feed .bx-favorites-toggle h2,.bx-private .bx-home-feed .bx-favorites-toggle h2{margin:0;font-size:20px;}.bx-favorites-chevron{display:flex;flex:0 0 32px;align-items:center;justify-content:center;border:1px solid #e6d5bd;background:#fbf2e3;border-radius:10px;width:32px;height:32px;color:#946324;transform:rotate(0);transition:transform .2s;}.bx-favorites-chevron svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;}
.bx-favorites-toggle[aria-expanded=true] .bx-favorites-chevron{transform:rotate(180deg);}
.bx-favorites-body{display:grid;grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows .2s,visibility .2s;}
.bx-favorites-body.is-open{grid-template-rows:1fr;visibility:visible;}.bx-favorites-content{min-height:0;overflow:hidden;}.bx-favorites-content>.bx-shop-grid{padding-top:20px;}
.bx-favorites-state{padding:20px 0;color:#79664f;line-height:1.6;}.bx-favorites-state h3{font-size:18px;margin:0 0 5px;color:#392c20;}.bx-favorites-state p{margin:0 0 10px;}.bx-favorites-state a{color:#87581f;font-weight:600;}
@keyframes bx-favorite-pop{from{transform:scale(.85)}to{transform:scale(1)}}
@media(max-width:950px){.bx-detail-actions{width:100%;margin:0;flex-wrap:nowrap;}.bx-detail-actions>.bx-sd-primary{flex:1;justify-content:center;}.bx-favorite-button{flex-basis:44px;width:44px;height:44px;}}
@media(prefers-reduced-motion:reduce){.bx-favorite-button,.bx-favorite-button svg,.bx-favorites-chevron,.bx-favorites-body{animation:none!important;transition:none!important;}}
`;
const feedback = (code: string) =>
  code === 'NOT_AVAILABLE'
    ? 'Esta barbería todavía no está disponible para guardar.'
    : code === 'UNAUTHENTICATED'
      ? 'Vuelve a iniciar sesión para guardar favoritos.'
      : 'No se confirmó el cambio. Pulsa el corazón para reintentar.';
export function FavoriteHeart({
  app,
  shop,
}: {
  app: FavoritesApplication;
  shop: FavoriteShop;
}) {
  const view = useSyncExternalStore(
    app.subscribe,
    app.getSnapshot,
    app.getSnapshot,
  );
  const saved = view.shops.some((s) => s.barbershopId === shop.barbershopId),
    error = view.errors[shop.barbershopId];
  const pending = view.pending.includes(shop.barbershopId);
  return (
    <div className="bx-favorite-control">
      <style>{favoriteStyles}</style>
      <button
        type="button"
        className="bx-favorite-button"
        aria-label={
          error
            ? 'Reintentar cambio de favorito'
            : saved
              ? 'Retirar barbería de favoritos'
              : 'Agregar barbería a favoritos'
        }
        aria-pressed={saved}
        aria-busy={pending && !error}
        title={saved ? 'Retirar de favoritos' : 'Guardar en favoritos'}
        disabled={
          view.phase === 'idle' ||
          view.phase === 'loading' ||
          (pending && !error)
        }
        onClick={() => {
          void (view.phase === 'error' ? app.read() : app.toggle(shop));
        }}
      >
        <UiIcon name="heart" fill={saved ? 'currentColor' : 'none'} />
      </button>
      {(error || view.phase === 'error') && (
        <p className="bx-favorite-feedback" role="alert">
          {error
            ? feedback(error)
            : 'No se pudieron consultar tus favoritos. Pulsa el corazón para reintentar.'}
        </p>
      )}
    </div>
  );
}
export function FavoriteHome({
  app,
  renderCard,
  onOpen,
}: {
  app: FavoritesApplication;
  renderCard: (shop: FavoriteShop, onOpen: (id: string) => void) => ReactNode;
  onOpen: (id: string) => void;
}) {
  const view = useSyncExternalStore(
    app.subscribe,
    app.getSnapshot,
    app.getSnapshot,
  );
  const [open, setOpen] = useState(false);
  return (
    <section className="bx-favorites" aria-labelledby="bx-favorites-title">
      <style>{favoriteStyles}</style>
      <button
        type="button"
        className="bx-favorites-toggle"
        aria-expanded={open}
        aria-controls="bx-favorites-body"
        onClick={() => setOpen((v) => !v)}
      >
        <h2 id="bx-favorites-title">Tus barberías favoritas</h2>
        <span className="bx-favorites-chevron" aria-hidden="true">
          <UiIcon name="down" />
        </span>
      </button>
      <div
        id="bx-favorites-body"
        className={'bx-favorites-body' + (open ? ' is-open' : '')}
        inert={!open}
        aria-hidden={!open}
      >
        <div className="bx-favorites-content">
          {view.pending.some((id) => !!view.errors[id]) && (
            <p className="bx-favorites-state" role="alert">
              Hay un cambio pendiente de confirmar. Abre esa barbería y pulsa el
              corazón para reintentar.
            </p>
          )}
          {view.phase === 'loading' || view.phase === 'idle' ? (
            <p className="bx-favorites-state" role="status">
              Consultando tus favoritos…
            </p>
          ) : view.phase === 'error' ? (
            <div className="bx-favorites-state" role="alert">
              <p>No se pudieron consultar tus favoritos.</p>
              <button type="button" onClick={() => void app.read()}>
                Reintentar favoritos
              </button>
            </div>
          ) : view.shops.length ? (
            <ShopCarouselWeb enabled={open} label="Tus barberías favoritas">
              {view.shops.map((shop) => renderCard(shop, onOpen))}
            </ShopCarouselWeb>
          ) : (
            <div className="bx-favorites-state">
              <h3>Todavía no tienes barberías favoritas</h3>
              <p>
                Explora las barberías disponibles y guarda las que más te gusten
              </p>
              <Link href="/account?view=explore">Explorar barberías</Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
export function FavoritesWeb({
  gateway,
  scope,
  children,
  renderCard,
}: {
  gateway: FavoritesGateway;
  scope: () => string | null;
  children: ReactNode;
  renderCard: (shop: FavoriteShop, onOpen: (id: string) => void) => ReactNode;
}) {
  const app = useMemo(
    () => createFavorites({ gateway, scope, id: () => crypto.randomUUID() }),
    [gateway, scope],
  );
  useEffect(() => {
    void app.read();
    return () => app.invalidate();
  }, [app]);
  return (
    <ShopFavoritesContext.Provider
      value={{
        heart: (shop) => <FavoriteHeart app={app} shop={shop} />,
        home: (onOpen) => (
          <FavoriteHome app={app} renderCard={renderCard} onOpen={onOpen} />
        ),
      }}
    >
      {children}
    </ShopFavoritesContext.Provider>
  );
}
