import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import LandingPage from '../features/landing/LandingPage';

const OnboardingPage = lazy(() => import('../features/onboarding/OnboardingPage'));
const SchedulePage = lazy(() => import('../features/schedule/SchedulePage'));

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

/** Remonta el formulario en cada navegación para que "Empezar de nuevo" vuelva al paso 1. */
function OnboardingRoute() {
  const { key } = useLocation();
  return <OnboardingPage key={key} />;
}

const TITLES: Record<string, string> = {
  '/': 'Argumeter · Tu horario de Derecho 2027',
  '/empezar': 'Personaliza tu horario · Argumeter',
  '/horario': 'Mi horario 2027-1 · Argumeter',
};

function DocumentTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITLES[pathname] ?? TITLES['/'];
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
      <ScrollToTop />
      <DocumentTitle />
      <Suspense fallback={<div className="route-loading" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/empezar" element={<OnboardingRoute />} />
          <Route path="/horario" element={<SchedulePage />} />
          <Route path="*" element={<LandingPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
