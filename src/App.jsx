import { lazy, Suspense, useLayoutEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Footer from './components/layout/Footer';
import ScrollToTopButton from './components/layout/ScrollToTopButton';
import Home from './pages/Home';

const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const LuckyWheel = lazy(() => import('./pages/LuckyWheel'));
const Admin = lazy(() => import('./pages/Admin'));

function AppShell() {
  const { pathname, hash } = useLocation();
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  const hideChrome = ['/admin', '/vong-quay', '/bang-diem'].includes(normalizedPath);

  useLayoutEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [pathname, hash]);

  return (
    <div className="flex min-h-screen flex-col bg-[#0b2724] text-white/92">
      <main className="flex-1">
        <Suspense fallback={<div className="min-h-screen bg-[#0b2724]" aria-hidden="true" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/bang-diem" element={<Leaderboard />} />
            <Route path="/vong-quay" element={<LuckyWheel />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>

      {!hideChrome && <Footer />}
      {!hideChrome && <ScrollToTopButton />}
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
