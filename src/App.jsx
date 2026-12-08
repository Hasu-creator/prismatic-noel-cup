import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Footer from './components/layout/Footer';
import ScrollToTopButton from './components/layout/ScrollToTopButton';
import Home from './pages/Home';

const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const LuckyWheel = lazy(() => import('./pages/LuckyWheel'));
const Admin = lazy(() => import('./pages/Admin'));

export default function App() {
  return (
    <BrowserRouter>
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

        <Footer />
        <ScrollToTopButton />
      </div>
    </BrowserRouter>
  );
}
