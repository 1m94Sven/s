import { Suspense, lazy } from 'react';
import { FEATURES } from '@/config/features';

const Banner = lazy(() => import('./DuelBanner').then((m) => ({ default: m.DuelBanner })));

/** The online library (~200 kB) is only loaded when the friends area is switched on. */
export function DuelBanner() {
  if (!FEATURES.social) return null;
  return (
    <Suspense fallback={null}>
      <Banner />
    </Suspense>
  );
}
