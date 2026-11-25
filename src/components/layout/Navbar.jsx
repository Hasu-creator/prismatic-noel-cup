import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Sparkles, X } from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Trang chủ', to: '/', end: true },
  { label: 'Bảng điểm', to: '/bang-diem', end: false },
  { label: 'Vòng quay may mắn', to: '/vong-quay', end: false },
];

export default function Navbar({ onOpenRegister }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleOpenRegister = () => {
    setMobileMenuOpen(false);
    onOpenRegister?.();
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-purple-500/20 bg-slate-950/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="group flex items-center gap-2.5 text-lg font-extrabold tracking-wider"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-purple-400/40 bg-gradient-to-br from-purple-600/30 to-cyan-500/30 text-cyan-300 shadow-[0_0_15px_rgba(168,85,247,0.35)] transition group-hover:shadow-[0_0_20px_rgba(34,211,238,0.5)]">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="bg-gradient-to-r from-purple-300 via-violet-200 to-cyan-300 bg-clip-text text-transparent">
            PRISMATIC NOEL
          </span>
        </Link>

        {/* Desktop navigation tabs */}
        <div className="hidden items-center gap-2 md:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'border border-cyan-400/50 bg-gradient-to-r from-purple-600/30 to-cyan-500/25 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.25)]'
                    : 'border border-transparent text-slate-300 hover:border-purple-500/30 hover:bg-purple-500/10 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        {/* Desktop CTA + Mobile Hamburger */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleOpenRegister}
            className="hidden cursor-pointer rounded-lg bg-gradient-to-r from-purple-600 via-violet-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white shadow-[0_0_20px_rgba(168,85,247,0.45)] transition hover:brightness-110 hover:shadow-[0_0_25px_rgba(34,211,238,0.55)] md:inline-flex"
          >
            Đăng ký ngay
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-purple-500/30 bg-slate-900/80 p-2 text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-300 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-purple-500/20 bg-slate-950/95 px-4 py-4 backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-2">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-4 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'border border-cyan-400/50 bg-gradient-to-r from-purple-600/30 to-cyan-500/25 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                      : 'border border-transparent text-slate-300 hover:border-purple-500/30 hover:bg-purple-500/10 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            <button
              type="button"
              onClick={handleOpenRegister}
              className="mt-2 w-full cursor-pointer rounded-lg bg-gradient-to-r from-purple-600 via-violet-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_0_20px_rgba(168,85,247,0.4)] transition hover:brightness-110"
            >
              Đăng ký ngay
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
