import { lazy, Suspense } from 'react';
import { Redirect, useRouter } from 'expo-router';

// Keep diagnostics available locally without retaining their module in Web
// production exports, including the route's platform fallback.
const DevelopmentTechnicalScreen = __DEV__
  ? lazy(() =>
      import('../features/foundation/presentation/technical-screen').then(
        (module) => ({ default: module.TechnicalScreen }),
      ),
    )
  : null;

export default function TechnicalRoute() {
  const router = useRouter();
  if (!DevelopmentTechnicalScreen) return <Redirect href="/" />;
  return (
    <Suspense fallback={null}>
      <DevelopmentTechnicalScreen
        onGoogleCheck={() => router.push('/auth/google-test')}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
      />
    </Suspense>
  );
}
