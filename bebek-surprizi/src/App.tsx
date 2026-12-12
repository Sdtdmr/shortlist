import { lazy, Suspense } from 'react';
import { Spinner } from './components/ui';
import { Scenery } from './components/Art';
import { Home } from './screens/Home';

// Ebeveyn paneli ayrı bir parça: misafirler bu kodu hiç indirmez.
const ParentApp = lazy(() => import('./screens/parent/ParentApp'));

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '');
  return (
    <>
    <Scenery />
    <div className="app">
      {path === '/ebeveyn' ? (
        <Suspense fallback={<Spinner />}>
          <ParentApp />
        </Suspense>
      ) : (
        <Home />
      )}
    </div>
    </>
  );
}
