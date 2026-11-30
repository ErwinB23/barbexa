import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useContext } from 'react';
import { Platform } from 'react-native';
import { BookingContext } from '../features/reservations/presentation/booking-context';
import { useRegistration } from '../features/authentication/presentation/use-registration';
import { BookingScreen } from '../features/reservations/presentation/booking-screen';
import { MyReservationsScreen } from '../features/reservations/presentation/my-reservations-screen';
export function BookingRoute({
  page,
}: {
  page: 'booking' | 'my-reservations';
}) {
  const router = useRouter(),
    { state, configured, callbackError } = useRegistration();
  const application = useContext(BookingContext);
  const params = useLocalSearchParams();
  const shopId = typeof params.shop === 'string' ? params.shop : '';
  const professionalId =
    typeof params.professional === 'string' ? params.professional : null;
  const ready = configured && !callbackError && state.kind === 'ready';
  useFocusEffect(
    useCallback(() => {
      if (page !== 'booking' || Platform.OS !== 'web' || !application || !ready)
        return;
      const clearCompleted = () => {
        if (!application.getSnapshot().result) return;
        const scope = application.getScope();
        application.resetCompleted();
        if (application.getSnapshot().result || !scope) return;
        try {
          sessionStorage.removeItem(
            `barbexa:confirmation:${scope.userId}:${scope.contextKey}`,
          );
        } catch {
          // Optional recovery bookmark; persisted reservations remain untouched.
        }
      };
      clearCompleted();
      try {
        const scope = application.getScope();
        if (
          scope &&
          sessionStorage.getItem(
            `barbexa:confirmation:${scope.userId}:${scope.contextKey}`,
          )
        )
          return clearCompleted;
      } catch {
        /* Optional bookmark storage can be unavailable. */
      }
      const draft = application.getSnapshot();
      if (!draft.uncertain && draft.phase !== 'confirming' && !draft.result) {
        if (shopId) {
          if (
            draft.offer?.barbershopId !== shopId ||
            (professionalId && draft.barberId !== professionalId)
          )
            void application.chooseShop(shopId, professionalId);
        } else if (!draft.offer) {
          router.replace('/account?view=explore');
        }
      }
      return clearCompleted;
    }, [application, page, shopId, professionalId, ready, router]),
  );
  // A retained/hidden route can mount before the runtime's effect creates its ports.
  // Keep its navigator entry, but never mount private consumers before verification.
  if (!configured || callbackError || state.kind !== 'ready' || !application)
    return null;
  const key =
    state.kind === 'ready'
      ? `${state.identity.userId}:${state.generation}:${state.context.kind === 'selected' ? `${state.context.context.barbershopId}:${state.context.context.role}` : state.context.kind}`
      : 'unavailable';
  return page === 'booking' ? (
    <BookingScreen
      key={key}
      shopId={shopId}
      professionalId={professionalId}
      onExplore={() => router.push('/account?view=explore')}
      onOwn={() => router.push('/my-reservations')}
    />
  ) : (
    <MyReservationsScreen
      key={key}
      onBook={() =>
        router.push(
          Platform.OS === 'web' ? '/account?view=explore' : '/booking',
        )
      }
    />
  );
}
