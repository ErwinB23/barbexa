import { UiIcon } from '../../../shared/ui/ui-icon.web';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  createReviews,
  type ReviewsApplication,
  type ReviewsGateway,
} from '../application/reviews';
export const reviewStyles = `
.bx-reviews-summary{display:flex;align-items:center;gap:18px;padding:16px 18px;background:#fbf3e5;border:1px solid #ebd9ba;border-radius:14px;margin-bottom:18px;}.bx-reviews-summary strong{font-size:30px;line-height:1.1;color:#79521f;font-variant-numeric:tabular-nums;}.bx-reviews-summary p{margin:4px 0 0;color:#796b59;font-size:13px;}.bx-review-stars{display:inline-flex;gap:3px;color:#a56c20;}.bx-review-stars svg{width:18px;height:18px;stroke:currentColor;stroke-width:1.8;}.bx-review-list{list-style:none;padding:0;margin:0;}.bx-review-list>li{padding:16px 0;border-bottom:1px solid #eee3d4;}.bx-review-meta{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}.bx-review-meta strong{font-size:14px;}.bx-review-meta time{color:#7e715f;font-size:12px;}.bx-review-list p{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px;line-height:1.65;margin:8px 0 0;}.bx-review-list .bx-review-stars{margin-top:8px;}.bx-review-form{border-top:1px solid #e9dcc9;margin-top:20px;padding-top:18px;}.bx-review-form h3{font-size:17px;margin:0 0 6px;}.bx-review-help{font-size:13px!important;line-height:1.5;color:#7a6b56;margin:0 0 12px;}.bx-review-form fieldset{margin:0 0 14px;padding:0;border:0;}.bx-review-form legend,.bx-review-form label[for]{font-size:13px;font-weight:600;margin-bottom:8px;display:block;}.bx-review-rating{display:flex;gap:4px;flex-wrap:wrap;}.bx-review-choice{position:relative;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;cursor:pointer;border-radius:10px;border:1px solid #e7d8c1;background:#fffdf8;color:#a56c20;}.bx-review-choice input{position:absolute;opacity:0;width:1px;height:1px;}.bx-review-choice:has(input:focus-visible){outline:3px solid #b98635;outline-offset:3px;}.bx-review-choice:has(input:checked){background:#f7e7c8;border-color:#b98635;}.bx-review-choice .bx-review-stars svg{width:25px;height:25px;}.bx-review-form textarea{width:100%;min-height:100px;resize:vertical;box-sizing:border-box;padding:12px 14px;border:1px solid #d9c6aa;border-radius:12px;background:#fffdfa;color:inherit;font:inherit;font-size:14px;line-height:1.6;}.bx-review-form textarea:focus-visible{outline:2px solid #b98635;outline-offset:2px;}.bx-review-form textarea:disabled,.bx-review-form fieldset:disabled{opacity:.65;}.bx-review-footer{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;margin-top:10px;}.bx-review-footer small{font-size:12px;color:#7a6b56;}.bx-review-submit,.bx-review-more{min-height:44px;border-radius:11px;padding:10px 18px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;}.bx-review-submit{border:1px solid #80551f;color:#fffaf2;background:#80551f;}.bx-review-more{margin-top:14px;border:1px solid #ddc6a3;color:#80551f;background:#fffaf2;}.bx-review-submit:disabled{opacity:.6;cursor:wait;}.bx-review-submit:focus-visible,.bx-review-more:focus-visible{outline:3px solid #b98635;outline-offset:3px;}.bx-review-feedback{font-size:13px;line-height:1.6;padding:10px 12px;border-radius:10px;margin:12px 0;}.bx-review-feedback[role=alert]{background:#fff0e8;color:#943e24;}.bx-review-feedback[role=status]{background:#eaf2e3;color:#38552a;}.bx-review-eligibility{margin-top:18px!important;padding-top:14px;border-top:1px solid #e9dcc9;}.bx-review-invite{display:inline-flex;align-items:center;min-height:44px;padding:6px 0;color:#80551f;font-weight:600;font-size:14px;text-decoration:underline;text-underline-offset:3px;}
`;
function Star({ filled }: { filled: boolean }) {
  return <UiIcon name="star" fill={filled ? 'currentColor' : 'none'} />;
}
export function ReviewStars({ rating }: { rating: number }) {
  return (
    <span
      className="bx-review-stars"
      role="img"
      aria-label={`${rating} de 5 estrellas`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} filled={i <= Math.round(rating)} />
      ))}
    </span>
  );
}
const message = (code: string) =>
  ({
    INVALID_INPUT:
      'Selecciona de 1 a 5 estrellas y escribe un comentario de hasta 1000 caracteres.',
    REVIEW_NOT_ELIGIBLE:
      'Podrás publicar cuando tengas una atención completada en esta barbería.',
    NOT_AVAILABLE: 'Esta barbería ya no está disponible para reseñas.',
    UNAUTHENTICATED: 'Vuelve a iniciar sesión para publicar tu reseña.',
    REVIEW_CHANGED:
      'Tu reseña cambió en otra sesión. Revisa la versión publicada antes de guardar tus cambios.',
  })[code] ??
  'No se pudo confirmar el cambio. Reintenta la misma publicación para recuperar su resultado.';
export function ReviewsContent({
  app,
  shop,
}: {
  app: ReviewsApplication;
  shop: string;
}) {
  const view = useSyncExternalStore(
      app.subscribe,
      app.getSnapshot,
      app.getSnapshot,
    ),
    data = view.data;
  if (view.phase === 'idle' || view.phase === 'loading')
    return <p role="status">Consultando reseñas…</p>;
  if (view.phase === 'error' || !data)
    return (
      <div role="alert">
        <p>No se pudieron consultar las reseñas.</p>
        <button className="bx-review-more" onClick={() => void app.read()}>
          Reintentar reseñas
        </button>
      </div>
    );
  const locked = view.saving || view.uncertain;
  return (
    <div className="bx-reviews-content">
      <style>{reviewStyles}</style>
      {view.notice && (
        <p className="bx-review-feedback" role="status">
          {view.notice}
        </p>
      )}
      {data.count > 0 ? (
        <>
          <div className="bx-reviews-summary">
            <strong>
              {data.average?.toLocaleString('es-PE', {
                maximumFractionDigits: 2,
              })}
            </strong>
            <div>
              <ReviewStars rating={data.average ?? 0} />
              <p>
                {data.count}{' '}
                {data.count === 1
                  ? 'reseña de clientes'
                  : 'reseñas de clientes'}
              </p>
            </div>
          </div>
          <ol className="bx-review-list">
            {data.items.map((r) => (
              <li key={r.id}>
                <article>
                  <div className="bx-review-meta">
                    <strong>{r.mine ? 'Tu reseña' : r.author}</strong>
                    <time dateTime={r.updatedAt}>
                      {new Intl.DateTimeFormat('es-PE', {
                        dateStyle: 'medium',
                      }).format(new Date(r.updatedAt))}
                    </time>
                  </div>
                  <ReviewStars rating={r.rating} />
                  <p>{r.comment}</p>
                </article>
              </li>
            ))}
          </ol>
          {data.nextCursor && (
            <button
              className="bx-review-more"
              type="button"
              disabled={view.moreBusy}
              onClick={() => void app.more()}
            >
              {view.moreBusy ? 'Consultando…' : 'Ver más reseñas'}
            </button>
          )}
        </>
      ) : (
        <div className="bx-sd-reviews-empty">
          <span className="bx-sd-review-star">
            <Star filled={false} />
          </span>
          <div>
            <h3>Todavía no hay reseñas</h3>
            <p>
              Cuando haya opiniones disponibles de esta barbería, aparecerán
              aquí.
            </p>
          </div>
        </div>
      )}
      {view.error && (
        <p className="bx-review-feedback" role="alert">
          {message(view.error)}
        </p>
      )}
      {data.canReview ? (
        <form
          className="bx-review-form"
          onSubmit={(event) => {
            event.preventDefault();
            void app.save();
          }}
        >
          <h3>
            {data.own ? 'Actualiza tu reseña' : 'Comparte tu experiencia'}
          </h3>
          <p className="bx-review-help">
            Una valoración por barbería. Tu opinión se mostrará con una inicial,
            sin tus datos de contacto.
          </p>
          <fieldset disabled={locked}>
            <legend>Tu valoración</legend>
            <div className="bx-review-rating">
              {[1, 2, 3, 4, 5].map((value) => (
                <label
                  className="bx-review-choice"
                  key={value}
                  title={`${value} ${value === 1 ? 'estrella' : 'estrellas'}`}
                >
                  <input
                    type="radio"
                    name={`review-rating-${shop}`}
                    value={value}
                    checked={view.rating === value}
                    onChange={() => app.edit(value, view.comment)}
                    aria-label={`${value} ${value === 1 ? 'estrella' : 'estrellas'}`}
                  />
                  <span className="bx-review-stars">
                    <Star filled={value <= view.rating} />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor={`review-comment-${shop}`}>Tu comentario</label>
          <textarea
            id={`review-comment-${shop}`}
            rows={3}
            maxLength={1000}
            value={view.comment}
            disabled={locked}
            placeholder="Cuéntanos cómo fue tu experiencia"
            onChange={(event) =>
              app.edit(view.rating, event.currentTarget.value)
            }
          />
          <div className="bx-review-footer">
            <small>{view.comment.length}/1000 caracteres</small>
            <button
              className="bx-review-submit"
              type="submit"
              disabled={view.saving || (!view.uncertain && !view.dirty)}
            >
              {view.saving
                ? 'Guardando…'
                : view.uncertain
                  ? 'Reintentar publicación'
                  : data.own
                    ? 'Guardar cambios'
                    : 'Publicar reseña'}
            </button>
          </div>
        </form>
      ) : (
        <p className="bx-review-help bx-review-eligibility">
          Podrás compartir tu opinión cuando tengas una atención completada en
          esta barbería.
        </p>
      )}
    </div>
  );
}
export function ShopReviewsWeb({
  gateway,
  scope,
  shop,
}: {
  gateway: ReviewsGateway;
  scope: () => string | null;
  shop: string;
}) {
  const app = useMemo(
    () =>
      createReviews({ gateway, scope, shop, id: () => crypto.randomUUID() }),
    [gateway, scope, shop],
  );
  useEffect(() => {
    void app.read();
    return () => app.invalidate();
  }, [app]);
  return <ReviewsContent app={app} shop={shop} />;
}
