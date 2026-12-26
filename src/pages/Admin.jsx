import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  LogOut,
} from 'lucide-react';
import LandingDefs, {
  CrownIcon,
  TftMarkSvg,
} from '../components/landing/LandingDefs';
import LanternCanvas from '../components/landing/LanternCanvas';
import {
  signOutAdmin,
  subscribeAdminSession,
} from '../services/tournamentService';

function ImperialCrownMedallion({ isHighlighted }) {
  return (
    <div className="relative flex h-28 w-28 items-center justify-center sm:h-36 sm:w-36 md:h-44 md:w-44">
      <div
        className={`pointer-events-none absolute inset-1 rounded-full transition-all duration-500 ${
          isHighlighted
            ? 'scale-110 bg-[radial-gradient(circle,rgba(233,194,122,0.42)_0%,rgba(233,194,122,0.1)_52%,transparent_72%)] opacity-100'
            : 'bg-[radial-gradient(circle,rgba(233,194,122,0.2)_0%,transparent_68%)] opacity-75'
        }`}
      />
      <svg
        viewBox="0 0 180 180"
        aria-hidden="true"
        className={`relative h-full w-full transition-all duration-500 ${
          isHighlighted
            ? 'drop-shadow-[0_0_32px_rgba(233,194,122,0.55)]'
            : 'drop-shadow-[0_12px_28px_rgba(0,0,0,0.55)]'
        }`}
      >
        <polygon
          points="90,8 148,32 172,90 148,148 90,172 32,148 8,90 32,32"
          fill="#08211d"
          stroke="url(#cg)"
          strokeWidth="3.2"
        />
        <polygon
          points="90,18 141,39 162,90 141,141 90,162 39,141 18,90 39,39"
          fill="#0c2e29"
          stroke="#e9c27a"
          strokeOpacity="0.42"
          strokeWidth="1.2"
        />
        <circle
          cx="90"
          cy="90"
          r="54"
          fill="#071b18"
          stroke="url(#cgh)"
          strokeWidth="2"
        />
        <circle
          cx="90"
          cy="90"
          r="47"
          fill="none"
          stroke="#e9c27a"
          strokeOpacity="0.32"
          strokeDasharray="3 5"
          strokeWidth="1.2"
        />
      </svg>
      <div
        className={`pointer-events-none absolute flex h-12 w-12 items-center justify-center transition-all duration-500 sm:h-16 sm:w-16 md:h-[72px] md:w-[72px] [&>svg]:h-full [&>svg]:w-full ${
          isHighlighted
            ? 'scale-105 text-[#ffe9b0] drop-shadow-[0_0_16px_rgba(255,233,176,0.75)]'
            : 'text-[#e9c27a]'
        }`}
      >
        <CrownIcon />
      </div>
    </div>
  );
}

export default function Admin() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [hoveredSide, setHoveredSide] = useState(null);

  useEffect(() => {
    const unsubAuth = subscribeAdminSession((loggedIn) => {
      setIsAuthenticated(loggedIn);
    });
    return () => {
      unsubAuth();
    };
  }, []);

  const handleLogout = async () => {
    await signOutAdmin();
    setIsAuthenticated(false);
    setHoveredSide(null);
  };

  const isWheelHovered = hoveredSide === 'wheel';
  const isLeaderboardHovered = hoveredSide === 'leaderboard';
  const isWheelDimmed = hoveredSide === 'leaderboard';
  const isLeaderboardDimmed = hoveredSide === 'wheel';

  return (
    <section className="relative h-dvh min-h-[600px] w-full overflow-hidden bg-[#061816] select-none">
      <LandingDefs />
      <LanternCanvas count={5} opacity={0.48} />

      {/* Floating minimal header overlay */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-4 sm:px-6 sm:py-5">
        <Link
          to="/"
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#e9c27a]/35 bg-[#071b18]/80 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-[#fbefd2]/90 backdrop-blur-md transition hover:border-[#e9c27a]/80 hover:bg-[#103631] hover:text-[#ffe9b0]"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#e9c27a]" />
          <span>Trang chủ</span>
        </Link>

        <div className="hidden items-center gap-2 rounded-full border border-[#e9c27a]/30 bg-[#071b18]/75 px-4 py-1.5 text-[11px] font-bold tracking-[0.22em] text-[#e9c27a]/90 uppercase backdrop-blur-md md:absolute md:left-1/2 md:inline-flex md:-translate-x-1/2">
          <span>Thịnh Yến Hợp Bích · Trung Tâm Sự Kiện</span>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={handleLogout}
            className="pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#e9c27a]/35 bg-[#071b18]/80 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-[#fbefd2]/90 backdrop-blur-md transition hover:border-[#d9452b]/75 hover:bg-[#7e1810]/65 hover:text-[#ffe9b0]"
          >
            <LogOut className="h-3.5 w-3.5 text-[#e9c27a]" />
            <span>Đăng xuất</span>
          </button>
        )}
      </div>

      {/* Exact 50/50 full-page split grid */}
      <div className="relative z-10 grid h-full w-full grid-cols-1 grid-rows-2 md:grid-cols-2 md:grid-rows-1">
        {/* Left Half: Vòng Quay */}
        <Link
          to="/vong-quay"
          onMouseEnter={() => setHoveredSide('wheel')}
          onMouseLeave={() => setHoveredSide(null)}
          onFocus={() => setHoveredSide('wheel')}
          onBlur={() => setHoveredSide(null)}
          className={`group relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-6 py-10 text-center outline-none transition-all duration-500 sm:px-10 ${
            isWheelHovered
              ? 'opacity-100 brightness-110'
              : isWheelDimmed
                ? 'opacity-55 brightness-75'
                : 'opacity-90'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(85% 75% at 50% 45%, rgba(125,22,14,0.34) 0%, rgba(11,39,36,0.92) 58%, #061614 100%)',
            }}
          />
          <img
            src="/landing/img/landing/bg-card.webp"
            alt=""
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-screen transition-all duration-700 ${
              isWheelHovered ? 'scale-105 opacity-30' : 'scale-100 opacity-12'
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-all duration-500 ${
              isWheelHovered ? 'scale-105 opacity-100' : 'scale-95 opacity-0'
            }`}
            style={{
              background:
                'radial-gradient(62% 58% at 50% 46%, rgba(233,194,122,0.28) 0%, rgba(217,69,43,0.18) 38%, transparent 74%)',
            }}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-4 rounded-3xl border transition-all duration-500 sm:inset-6 ${
              isWheelHovered
                ? 'border-[#e9c27a]/55 shadow-[inset_0_0_40px_rgba(233,194,122,0.14)]'
                : 'border-[#e9c27a]/12'
            }`}
          />

          <div className="relative z-10 flex max-w-md flex-col items-center">
            <div
              className={`relative mb-4 flex h-28 w-28 items-center justify-center transition-all duration-500 sm:mb-6 sm:h-36 sm:w-36 md:h-44 md:w-44 ${
                isWheelHovered
                  ? '-translate-y-1.5 scale-105 drop-shadow-[0_0_36px_rgba(233,194,122,0.58)]'
                  : 'drop-shadow-[0_14px_28px_rgba(0,0,0,0.55)]'
              }`}
            >
              <div
                aria-hidden="true"
                className={`absolute inset-1 rounded-full transition-opacity duration-500 ${
                  isWheelHovered
                    ? 'bg-[radial-gradient(circle,rgba(233,194,122,0.38)_0%,transparent_70%)] opacity-100'
                    : 'bg-[radial-gradient(circle,rgba(233,194,122,0.16)_0%,transparent_68%)] opacity-75'
                }`}
              />
              <img
                src="/landing/img/wheel/wheel-rim.webp"
                alt=""
                aria-hidden="true"
                className={`relative h-full w-full object-contain transition-transform duration-700 ease-out ${
                  isWheelHovered ? 'rotate-[28deg]' : 'rotate-0'
                }`}
              />
              <img
                src="/landing/img/wheel/wheel-hub.webp"
                alt=""
                aria-hidden="true"
                className="absolute h-[42%] w-[42%] object-contain"
              />
            </div>

            <span className="text-[11px] font-bold tracking-[0.28em] text-[#e9c27a] uppercase">
              Sân Khấu May Mắn
            </span>
            <h2 className="mt-1 bg-gradient-to-b from-[#fffdf7] via-[#fbefd2] to-[#e9c27a] bg-clip-text pt-2 pb-1 font-['Playfair_Display',serif] text-3xl leading-[1.3] font-bold tracking-wide text-transparent sm:text-4xl md:text-5xl">
              Rút Thăm
            </h2>
            <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-[#fbefd2]/75 sm:text-sm">
              Gacha Banner TFT &amp; Xả Quà Giveaway — Theo dõi &amp; rút thăm trực tiếp.
            </p>

            <span
              className={`mt-5 inline-flex items-center gap-2 rounded-full border px-5 py-2 text-xs font-bold tracking-[0.14em] uppercase transition-all duration-300 sm:mt-6 sm:px-6 sm:py-2.5 ${
                isWheelHovered
                  ? 'border-[#ffe29b]/85 bg-gradient-to-r from-[#d9452b]/75 to-[#b57a29]/85 text-[#fffdf7] shadow-[0_0_24px_rgba(233,194,122,0.45)]'
                  : 'border-[#e9c27a]/35 bg-[#081f1c]/75 text-[#fbefd2]'
              }`}
            >
              <span>Truy cập Rút Thăm</span>
              <ArrowRight
                className={`h-4 w-4 transition-transform duration-300 ${
                  isWheelHovered ? 'translate-x-1' : ''
                }`}
              />
            </span>
          </div>
        </Link>

        {/* Right Half: Bảng Điểm */}
        <Link
          to="/bang-diem"
          onMouseEnter={() => setHoveredSide('leaderboard')}
          onMouseLeave={() => setHoveredSide(null)}
          onFocus={() => setHoveredSide('leaderboard')}
          onBlur={() => setHoveredSide(null)}
          className={`group relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-6 py-10 text-center outline-none transition-all duration-500 sm:px-10 ${
            isLeaderboardHovered
              ? 'opacity-100 brightness-110'
              : isLeaderboardDimmed
                ? 'opacity-55 brightness-75'
                : 'opacity-90'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(85% 75% at 50% 45%, rgba(29,90,80,0.52) 0%, rgba(11,39,36,0.94) 58%, #061614 100%)',
            }}
          />
          <img
            src="/landing/img/landing/bg-ext.webp"
            alt=""
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 h-full w-full object-cover mix-blend-screen transition-all duration-700 ${
              isLeaderboardHovered ? 'scale-105 opacity-28' : 'scale-100 opacity-10'
            }`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-all duration-500 ${
              isLeaderboardHovered ? 'scale-105 opacity-100' : 'scale-95 opacity-0'
            }`}
            style={{
              background:
                'radial-gradient(62% 58% at 50% 46%, rgba(233,194,122,0.28) 0%, rgba(29,90,80,0.65) 40%, transparent 74%)',
            }}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-4 rounded-3xl border transition-all duration-500 sm:inset-6 ${
              isLeaderboardHovered
                ? 'border-[#e9c27a]/55 shadow-[inset_0_0_40px_rgba(233,194,122,0.14)]'
                : 'border-[#e9c27a]/12'
            }`}
          />

          <div className="relative z-10 flex max-w-md flex-col items-center">
            <div
              className={`mb-4 transition-transform duration-500 sm:mb-6 ${
                isLeaderboardHovered ? '-translate-y-1.5 scale-105' : ''
              }`}
            >
              <ImperialCrownMedallion isHighlighted={isLeaderboardHovered} />
            </div>

            <span className="text-[11px] font-bold tracking-[0.28em] text-[#e9c27a] uppercase">
              Xếp Hạng Giải Đấu
            </span>
            <h2 className="mt-1 bg-gradient-to-b from-[#fffdf7] via-[#fbefd2] to-[#e9c27a] bg-clip-text pt-2 pb-1 font-['Playfair_Display',serif] text-3xl leading-[1.3] font-bold tracking-wide text-transparent sm:text-4xl md:text-5xl">
              Bảng Điểm
            </h2>
            <p className="mt-2.5 max-w-sm text-xs leading-relaxed text-[#fbefd2]/75 sm:text-sm">
              Theo dõi điểm 3 ván đấu, tổng điểm tích lũy &amp; thứ hạng các đội.
            </p>

            <span
              className={`mt-5 inline-flex items-center gap-2 rounded-full border px-5 py-2 text-xs font-bold tracking-[0.14em] uppercase transition-all duration-300 sm:mt-6 sm:px-6 sm:py-2.5 ${
                isLeaderboardHovered
                  ? 'border-[#ffe29b]/85 bg-gradient-to-r from-[#1d5a50]/90 to-[#b57a29]/85 text-[#fffdf7] shadow-[0_0_24px_rgba(233,194,122,0.45)]'
                  : 'border-[#e9c27a]/35 bg-[#081f1c]/75 text-[#fbefd2]'
              }`}
            >
              <span>Truy cập Bảng Điểm</span>
              <ArrowRight
                className={`h-4 w-4 transition-transform duration-300 ${
                  isLeaderboardHovered ? 'translate-x-1' : ''
                }`}
              />
            </span>
          </div>
        </Link>
      </div>

      {/* Full-span center divider + ornate TFT seal */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20"
      >
        {/* Desktop vertical gold beam */}
        <div className="hidden md:block">
          <div
            className={`absolute top-0 bottom-0 left-1/2 w-[3px] -translate-x-1/2 blur-[2px] transition-opacity duration-500 ${
              hoveredSide ? 'opacity-90' : 'opacity-45'
            }`}
            style={{
              background:
                'linear-gradient(180deg, transparent 0%, rgba(233,194,122,0.65) 18%, rgba(255,233,176,0.95) 50%, rgba(233,194,122,0.65) 82%, transparent 100%)',
            }}
          />
          <div
            className="absolute top-0 bottom-0 left-1/2 w-px -translate-x-1/2"
            style={{
              background:
                'linear-gradient(180deg, rgba(233,194,122,0.12) 0%, rgba(233,194,122,0.75) 20%, #ffe9b0 50%, rgba(233,194,122,0.75) 80%, rgba(233,194,122,0.12) 100%)',
            }}
          />
        </div>

        {/* Mobile horizontal gold beam */}
        <div className="md:hidden">
          <div
            className={`absolute top-1/2 right-0 left-0 h-[3px] -translate-y-1/2 blur-[2px] transition-opacity duration-500 ${
              hoveredSide ? 'opacity-90' : 'opacity-45'
            }`}
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(233,194,122,0.65) 18%, rgba(255,233,176,0.95) 50%, rgba(233,194,122,0.65) 82%, transparent 100%)',
            }}
          />
          <div
            className="absolute top-1/2 right-0 left-0 h-px -translate-y-1/2"
            style={{
              background:
                'linear-gradient(90deg, rgba(233,194,122,0.12) 0%, rgba(233,194,122,0.75) 20%, #ffe9b0 50%, rgba(233,194,122,0.75) 80%, rgba(233,194,122,0.12) 100%)',
            }}
          />
        </div>

        {/* Center medallion */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <span className="absolute -top-6 left-1/2 hidden h-2.5 w-2.5 -translate-x-1/2 rotate-45 border border-[#e9c27a]/80 bg-[#0b2724] shadow-[0_0_10px_rgba(233,194,122,0.55)] md:block" />
          <span className="absolute -bottom-6 left-1/2 hidden h-2.5 w-2.5 -translate-x-1/2 rotate-45 border border-[#e9c27a]/80 bg-[#0b2724] shadow-[0_0_10px_rgba(233,194,122,0.55)] md:block" />
          <span className="absolute top-1/2 -left-6 h-2 w-2 -translate-y-1/2 rotate-45 border border-[#e9c27a]/80 bg-[#0b2724] shadow-[0_0_8px_rgba(233,194,122,0.55)] md:hidden" />
          <span className="absolute top-1/2 -right-6 h-2 w-2 -translate-y-1/2 rotate-45 border border-[#e9c27a]/80 bg-[#0b2724] shadow-[0_0_8px_rgba(233,194,122,0.55)] md:hidden" />

          <div
            className={`flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#e9c27a]/75 bg-[#071b18] p-1 transition-all duration-500 md:h-16 md:w-16 ${
              hoveredSide
                ? 'scale-105 border-[#ffe9b0] shadow-[0_0_32px_rgba(233,194,122,0.55)]'
                : 'shadow-[0_0_20px_rgba(0,0,0,0.7)]'
            }`}
          >
            <div className="flex h-full w-full items-center justify-center rounded-full border border-[#e9c27a]/30 bg-gradient-to-b from-[#103631] to-[#071b18]">
              <TftMarkSvg className="h-7 w-7 md:h-9 md:w-9" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
