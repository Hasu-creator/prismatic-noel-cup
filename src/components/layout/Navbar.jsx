import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Sparkles, X } from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Trang chủ', to: '/', end: true },
  { label: 'Bảng điểm', to: '/bang-diem', end: false },
  { label: 'Rút thăm trúng thưởng', to: '/vong-quay', end: false },
];

export default function Navbar({ onOpenRegister }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleOpenRegister = () => {
    setMobileMenuOpen(false);
    onOpenRegister?.();
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-[#e9c27a]/25 bg-[#0b2724]/88 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="group flex items-center gap-2.5 text-base font-bold tracking-wider sm:text-lg"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e9c27a]/55 bg-gradient-to-br from-[#d9452b]/35 to-[#e9c27a]/20 text-[#fbefd2] shadow-[0_0_15px_rgba(233,194,122,0.25)] transition group-hover:shadow-[0_0_20px_rgba(233,194,122,0.45)]">
            <Sparkles className="h-5 w-5 text-[#e9c27a]" />
          </span>
          <span className="bg-gradient-to-r from-[#fffdf7] via-[#fbefd2] to-[#e9c27a] bg-clip-text font-['Chonburi','Maitree',serif] font-normal text-transparent">
            THỊNH YẾN HỢP BÍCH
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
                    ? 'border border-[#e9c27a]/55 bg-gradient-to-r from-[#d9452b]/25 to-[#e9c27a]/20 text-[#fbefd2] shadow-[0_0_16px_rgba(233,194,122,0.2)]'
                    : 'border border-transparent text-white/75 hover:border-[#e9c27a]/30 hover:bg-[#13403b]/70 hover:text-[#fbefd2]'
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
            className="hidden cursor-pointer rounded-lg border border-[#e9c27a]/70 bg-gradient-to-b from-[#e0473a] via-[#b52b20] to-[#7e1810] px-4 py-2 text-sm font-semibold text-[#ffe9b0] shadow-[0_0_18px_rgba(233,194,122,0.3)] transition hover:brightness-110 hover:shadow-[0_0_24px_rgba(233,194,122,0.45)] md:inline-flex"
          >
            Đăng ký ngay
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[#e9c27a]/35 bg-[#13403b]/80 p-2 text-[#fbefd2] transition hover:border-[#e9c27a]/70 hover:text-[#ffe9b0] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && (
        <div className="border-t border-[#e9c27a]/20 bg-[#0b2724]/96 px-4 py-4 backdrop-blur-md md:hidden">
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
                      ? 'border border-[#e9c27a]/55 bg-gradient-to-r from-[#d9452b]/25 to-[#e9c27a]/20 text-[#fbefd2] shadow-[0_0_12px_rgba(233,194,122,0.18)]'
                      : 'border border-transparent text-white/75 hover:border-[#e9c27a]/30 hover:bg-[#13403b]/70 hover:text-[#fbefd2]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}

            <button
              type="button"
              onClick={handleOpenRegister}
              className="mt-2 w-full cursor-pointer rounded-lg border border-[#e9c27a]/70 bg-gradient-to-b from-[#e0473a] via-[#b52b20] to-[#7e1810] px-4 py-2.5 text-sm font-semibold text-[#ffe9b0] shadow-[0_0_18px_rgba(233,194,122,0.28)] transition hover:brightness-110"
            >
              Đăng ký ngay
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
