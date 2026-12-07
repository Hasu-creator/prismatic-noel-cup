import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Footer from './components/layout/Footer';
import Home from './pages/Home';
import Leaderboard from './pages/Leaderboard';
import LuckyWheel from './pages/LuckyWheel';
import Admin from './pages/Admin';

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-[#0b2724] text-white/92">
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/bang-diem" element={<Leaderboard />} />
            <Route path="/vong-quay" element={<LuckyWheel />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <Footer />
      </div>
    </BrowserRouter>
  );
}
