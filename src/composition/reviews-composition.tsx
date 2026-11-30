import { useCallback, type ReactNode } from 'react';
import { Link } from 'expo-router';
import { useAuth } from '../features/authentication/presentation/use-auth';
import type { ReviewsGateway } from '../features/reviews/application/reviews';
import {
  ShopReviewsWeb,
  reviewStyles,
} from '../features/reviews/presentation/reviews.web';
import { ShopReviewsContext } from '../shared/ui/shop-reviews-context';
export function ReviewsComposition({
  gateway,
  children,
}: {
  gateway?: ReviewsGateway;
  children: ReactNode;
}) {
  const auth = useAuth(),
    identity =
      auth.kind === 'ready'
        ? auth.identity.userId + ':' + auth.generation
        : null;
  const scope = useCallback(() => identity, [identity]);
  return (
    <ShopReviewsContext.Provider
      value={{
        render:
          gateway && identity
            ? (shop) => (
                <ShopReviewsWeb
                  key={identity + ':' + shop}
                  gateway={gateway}
                  scope={scope}
                  shop={shop}
                />
              )
            : null,
        invite:
          gateway && identity
            ? (shop) => (
                <>
                  <style>{reviewStyles}</style>
                  <Link
                    className="bx-review-invite"
                    href={`/account?view=shop&shop=${encodeURIComponent(shop)}#bx-shop-reviews`}
                  >
                    Valorar esta barbería
                  </Link>
                </>
              )
            : null,
      }}
    >
      {children}
    </ShopReviewsContext.Provider>
  );
}
