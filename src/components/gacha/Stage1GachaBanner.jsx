import { useEffect, useMemo, useRef, useState } from 'react';
import { TEAM_MASCOTS } from '../../data/mockData';
import {
  getNextStage1Player,
  getPlayerRemainingRolls,
  getPlayerTotalRolls,
  getPlayerUsedRolls,
  getRarityMeta,
  getSortedPlayers,
  getStage1AllPlayers,
  getTotalRemainingPrizes,
  getTotalRollsGranted,
  normalizeRarity,
} from '../../utils/gachaGiveaway';
import { PrizeThumbnail, RarityBadge } from './PrizeVisual';
import Stage1KoiChest from './Stage1KoiChest';

export function getPlayerMascot(player, fallbackIndex = 0) {
  if (player?.isGuest) return null;
  if (!Array.isArray(TEAM_MASCOTS) || TEAM_MASCOTS.length === 0) return null;
  if (player?.mascotId) {
    const found = TEAM_MASCOTS.find((m) => m.id === player.mascotId);
    if (found) return found;
  }
  const teamIdx = Number(player?.teamId);
  if (Number.isFinite(teamIdx) && teamIdx >= 1) {
    return TEAM_MASCOTS[(teamIdx - 1) % TEAM_MASCOTS.length];
  }
  return TEAM_MASCOTS[Math.floor(fallbackIndex / 2) % TEAM_MASCOTS.length];
}

export function GufengActionButton({
  children,
  onClick,
  disabled = false,
  variant = 'crimson',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}) {
  const isGold = variant === 'gold';
  const fillStart = isGold ? '#f3cf7c' : '#a8271c';
  const fillMid = isGold ? '#d6a44a' : '#821912';
  const fillEnd = isGold ? '#b27b25' : '#63100a';
  const outerStroke = isGold ? '#fff0bd' : '#e9c27a';
  const innerStroke = isGold ? '#5a3609' : '#f7dc96';
  const textClass = isGold
    ? 'text-[#1c1205] [text-shadow:0_1px_0_rgba(255,245,210,0.45)]'
    : 'text-[#fff3cf] [text-shadow:0_2px_6px_rgba(30,5,0,0.72)]';
  const sizeClass =
    size === 'sm'
      ? 'h-10 min-w-[168px] px-7 text-xs tracking-[0.2em]'
      : 'h-[54px] min-w-[238px] px-10 text-sm tracking-[0.22em] sm:h-[58px] sm:min-w-[268px] sm:text-[15px]';
  const gradId = isGold ? 'tyhbBtnGoldGrad' : 'tyhbBtnCrimsonGrad';

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      {...rest}
      className={`group relative inline-flex cursor-pointer items-center justify-center border-0 bg-transparent font-['Maitree',serif] font-bold uppercase transition duration-150 hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100 ${sizeClass} ${textClass} ${className}`}
      style={{
        filter: isGold
          ? 'drop-shadow(0 10px 24px rgba(0, 0, 0, 0.5)) drop-shadow(0 0 18px rgba(233, 194, 122, 0.35))'
          : 'drop-shadow(0 12px 28px rgba(0, 0, 0, 0.58)) drop-shadow(0 0 22px rgba(217, 69, 43, 0.28))',
      }}
    >
      <svg
        viewBox="0 0 280 58"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={fillStart} />
            <stop offset="52%" stopColor={fillMid} />
            <stop offset="100%" stopColor={fillEnd} />
          </linearGradient>
        </defs>
        <path
          d="M15 3 H265 A10 10 0 0 0 275 13 L278 29 L275 45 A10 10 0 0 0 265 55 H15 A10 10 0 0 0 5 45 L2 29 L5 13 A10 10 0 0 0 15 3 Z"
          fill={`url(#${gradId})`}
          stroke={outerStroke}
          strokeWidth="2.4"
        />
        <path
          d="M17 8 H263 A6 6 0 0 0 269 14 L272 29 L269 44 A6 6 0 0 0 263 50 H17 A6 6 0 0 0 11 44 L8 29 L11 14 A6 6 0 0 0 17 8 Z"
          fill="none"
          stroke={innerStroke}
          strokeOpacity="0.48"
          strokeWidth="1"
        />
      </svg>
      <span className="relative z-10 inline-flex items-center justify-center gap-2 whitespace-nowrap">
        {children}
      </span>
    </button>
  );
}

function LotusDivider({ className = '' }) {
  return (
    <div aria-hidden="true" className={`flex items-center justify-center gap-2 ${className}`}>
      <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#f3cf7c]/80 sm:w-14" />
      <svg viewBox="0 0 32 18" className="h-3.5 w-6 shrink-0 text-[#ffe6a3] drop-shadow-[0_0_8px_rgba(255,214,115,0.65)]">
        <path
          d="M16 1 C13.6 5.2 13.6 10.6 16 15 C18.4 10.6 18.4 5.2 16 1 Z"
          fill="currentColor"
        />
        <path
          d="M15.4 14.8 C11.2 13.8 8.2 9.8 7.8 5.4 C11.4 6.6 13.8 9.8 15.4 14.8 Z"
          fill="currentColor"
          fillOpacity="0.88"
        />
        <path
          d="M16.6 14.8 C20.8 13.8 23.8 9.8 24.2 5.4 C20.6 6.6 18.2 9.8 16.6 14.8 Z"
          fill="currentColor"
          fillOpacity="0.88"
        />
        <path
          d="M14.2 15.2 C9 15.8 4.4 13.4 2.2 10.2 C6.4 10.2 10.6 11.8 14.2 15.2 Z"
          fill="currentColor"
          fillOpacity="0.62"
        />
        <path
          d="M17.8 15.2 C23 15.8 27.6 13.4 29.8 10.2 C25.6 10.2 21.4 11.8 17.8 15.2 Z"
          fill="currentColor"
          fillOpacity="0.62"
        />
        <circle cx="16" cy="16.2" r="1.2" fill="#fff5cc" />
      </svg>
      <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#f3cf7c]/80 sm:w-14" />
    </div>
  );
}

function GlowingLotusAura({ size = 'md' }) {
  const sizeClass =
    size === 'lg'
      ? 'h-[78px] w-[96px] xl:h-[96px] xl:w-[118px] 2xl:h-[126px] 2xl:w-[154px]'
      : 'h-[66px] w-[86px]';

  return (
    <svg
      viewBox="0 0 120 96"
      aria-hidden="true"
      className={`pointer-events-none absolute top-1/2 left-1/2 z-[1] -translate-x-1/2 -translate-y-[43%] overflow-visible ${sizeClass}`}
    >
      <defs>
        <linearGradient id="tyhbLotusOuter" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#ffd7df" />
          <stop offset="55%" stopColor="#f79bb4" />
          <stop offset="100%" stopColor="#d96b8c" />
        </linearGradient>
        <linearGradient id="tyhbLotusInner" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#fff7d6" />
          <stop offset="52%" stopColor="#ffc8a2" />
          <stop offset="100%" stopColor="#f089a8" />
        </linearGradient>
      </defs>
      {/* Back halo petals */}
      <path d="M60 6 C50 20 46 38 60 52 C74 38 70 20 60 6 Z" fill="url(#tyhbLotusInner)" opacity="0.9" />
      <path d="M60 54 C38 42 26 24 22 14 C34 18 48 30 60 54 Z" fill="url(#tyhbLotusOuter)" opacity="0.88" />
      <path d="M60 54 C82 42 94 24 98 14 C86 18 72 30 60 54 Z" fill="url(#tyhbLotusOuter)" opacity="0.88" />
      {/* Wide lower pink-gold blooming petals */}
      <path d="M58 68 C32 68 12 52 4 36 C24 38 44 48 58 68 Z" fill="url(#tyhbLotusOuter)" opacity="0.95" />
      <path d="M62 68 C88 68 108 52 116 36 C96 38 76 48 62 68 Z" fill="url(#tyhbLotusOuter)" opacity="0.95" />
      <path d="M58 76 C36 82 14 74 4 60 C22 56 42 62 58 76 Z" fill="url(#tyhbLotusInner)" opacity="0.96" />
      <path d="M62 76 C84 82 106 74 116 60 C98 56 78 62 62 76 Z" fill="url(#tyhbLotusInner)" opacity="0.96" />
      {/* Center cradling front petals */}
      <path d="M60 88 C42 86 28 76 22 62 C38 62 52 70 60 88 Z" fill="url(#tyhbLotusInner)" />
      <path d="M60 88 C78 86 92 76 98 62 C82 62 68 70 60 88 Z" fill="url(#tyhbLotusInner)" />
      <path d="M60 92 C49 82 49 66 60 56 C71 66 71 82 60 92 Z" fill="#fff3c9" opacity="0.92" />
    </svg>
  );
}

export function Stage1PlayerDock({
  players = [],
  history = [],
  nextPlayer = null,
  isAdmin = false,
  isDrawing = false,
  revealResult = null,
  onSelectPlayer,
  layout = 'horizontal',
}) {
  const [showAllMenu, setShowAllMenu] = useState(false);
  const [spinSeq, setSpinSeq] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const dockRef = useRef(null);
  const prevDisplayKeyRef = useRef(null);
  const transitionTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showAllMenu) return undefined;
    const handleOutside = (e) => {
      if (dockRef.current && !dockRef.current.contains(e.target)) {
        setShowAllMenu(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setShowAllMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [showAllMenu]);

  const safePlayers = Array.isArray(players) ? players : [];
  const safeHistory = Array.isArray(history) ? history : [];
  const isHoldingReveal = Boolean(revealResult);
  const totalRollsGranted = getTotalRollsGranted(safePlayers);

  // Giữ nguyên trạng thái Tinh Bàn khi màn reveal đang mở; chỉ xoay chuyển lượt sau khi bấm "Lượt tiếp"
  const historyBeforeReveal = isHoldingReveal
    ? safeHistory.filter((h) => h.id !== revealResult.id)
    : safeHistory;
  const displayHistory = isHoldingReveal ? historyBeforeReveal : safeHistory;
  const displayLastHistory =
    displayHistory.length > 0 ? displayHistory[displayHistory.length - 1] : null;
  const displayPrevPlayer = displayLastHistory
    ? safePlayers.find((p) => String(p.id) === String(displayLastHistory.playerId)) || null
    : null;

  const displayCurrPlayer = isHoldingReveal
    ? safePlayers.find((p) => String(p.id) === String(revealResult.playerId)) ||
      nextPlayer ||
      displayPrevPlayer ||
      safePlayers[0] ||
      null
    : nextPlayer || displayPrevPlayer || safePlayers[0] || null;

  const displayIsAllDone = !isHoldingReveal && !nextPlayer;
  const displayTurn = isHoldingReveal
    ? Math.min(historyBeforeReveal.length + 1, Math.max(1, totalRollsGranted))
    : nextPlayer
      ? Math.min(safeHistory.length + 1, Math.max(1, totalRollsGranted))
      : safeHistory.length;

  // Tìm người chơi sắp tới lượt (cho cả chế độ ngang & Tinh Bàn)
  const currentIdx = nextPlayer
    ? safePlayers.findIndex((p) => String(p.id) === String(nextPlayer.id))
    : -1;
  let upNextPlayerId = null;
  if (currentIdx >= 0) {
    for (let step = 1; step < safePlayers.length; step += 1) {
      const candidate = safePlayers[(currentIdx + step) % safePlayers.length];
      if (getPlayerRemainingRolls(candidate, safeHistory) > 0) {
        upNextPlayerId = String(candidate.id);
        break;
      }
    }
  }

  let displayUpNextPlayer = null;
  if (isHoldingReveal) {
    if (nextPlayer && String(nextPlayer.id) !== String(displayCurrPlayer?.id)) {
      displayUpNextPlayer = nextPlayer;
    } else if (displayCurrPlayer) {
      const dIdx = safePlayers.findIndex((p) => String(p.id) === String(displayCurrPlayer.id));
      if (dIdx >= 0) {
        for (let step = 1; step < safePlayers.length; step += 1) {
          const candidate = safePlayers[(dIdx + step) % safePlayers.length];
          if (getPlayerRemainingRolls(candidate, safeHistory) > 0) {
            displayUpNextPlayer = candidate;
            break;
          }
        }
      }
    }
  } else {
    displayUpNextPlayer = upNextPlayerId
      ? safePlayers.find((p) => String(p.id) === String(upNextPlayerId)) || null
      : null;
  }

  const displayKey = `${displayCurrPlayer?.id || 'none'}|${displayTurn}|${displayIsAllDone ? 1 : 0}`;

  useEffect(() => {
    if (layout !== 'vertical' || safePlayers.length === 0) return;
    if (prevDisplayKeyRef.current === null) {
      prevDisplayKeyRef.current = displayKey;
      return;
    }
    if (prevDisplayKeyRef.current !== displayKey) {
      prevDisplayKeyRef.current = displayKey;
      setSpinSeq((n) => n + 1);
      setIsTransitioning(true);
      if (transitionTimerRef.current) clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = setTimeout(() => {
        setIsTransitioning(false);
        transitionTimerRef.current = null;
      }, 1150);
    }
  }, [displayKey, layout, safePlayers.length]);

  if (safePlayers.length === 0) return null;

  const getWonColor = (tier) =>
    tier === 'tier4'
      ? '#f6d27a'
      : tier === 'tier3'
        ? '#c993ff'
        : tier === 'tier2'
          ? '#7dd3fc'
          : tier === 'tier1'
            ? '#6ee7b7'
            : '#e9c27a';

  if (layout === 'vertical') {
    const prevIdx = displayPrevPlayer
      ? safePlayers.findIndex((p) => String(p.id) === String(displayPrevPlayer.id))
      : -1;
    const prevMascot = displayPrevPlayer
      ? getPlayerMascot(displayPrevPlayer, prevIdx >= 0 ? prevIdx : 0)
      : null;
    const prevWonColor = displayLastHistory
      ? getWonColor(normalizeRarity(displayLastHistory.rarity))
      : '#6ee7b7';

    const currIdx = displayCurrPlayer
      ? safePlayers.findIndex((p) => String(p.id) === String(displayCurrPlayer.id))
      : -1;
    const currMascot = displayCurrPlayer
      ? getPlayerMascot(displayCurrPlayer, currIdx >= 0 ? currIdx : 0)
      : null;

    const upNextIdx = displayUpNextPlayer
      ? safePlayers.findIndex((p) => String(p.id) === String(displayUpNextPlayer.id))
      : -1;
    const upNextMascot = displayUpNextPlayer
      ? getPlayerMascot(displayUpNextPlayer, upNextIdx >= 0 ? upNextIdx : 0)
      : null;
    const canPickUpNext = Boolean(
      displayUpNextPlayer &&
        isAdmin &&
        !isDrawing &&
        !revealResult &&
        getPlayerRemainingRolls(displayUpNextPlayer, safeHistory) > 0
    );

    const sparkVectors = [
      { tx: '-88px', ty: '-64px', delay: '0.04s', color: '#ffe69a', size: '5px' },
      { tx: '92px', ty: '-54px', delay: '0.08s', color: '#7ef0d6', size: '4.5px' },
      { tx: '-104px', ty: '24px', delay: '0.12s', color: '#ffd7df', size: '4px' },
      { tx: '96px', ty: '68px', delay: '0.06s', color: '#7ef0d6', size: '5px' },
      { tx: '-12px', ty: '-104px', delay: '0.1s', color: '#fff3c4', size: '5.5px' },
      { tx: '46px', ty: '-92px', delay: '0.16s', color: '#ffe29b', size: '3.5px' },
      { tx: '-64px', ty: '86px', delay: '0.14s', color: '#a7f3d0', size: '4px' },
      { tx: '22px', ty: '102px', delay: '0.18s', color: '#fff5cc', size: '4.5px' },
    ];

    return (
      <div
        ref={dockRef}
        className="relative h-[306px] w-[252px] select-none xl:h-[330px] xl:w-[272px] 2xl:h-[416px] 2xl:w-[342px]"
      >
        <style>{`
          @keyframes tyhbHaloBreath {
            0%, 100% { transform: scale(0.95); opacity: 0.72; }
            50% { transform: scale(1.07); opacity: 1; }
          }
          @keyframes tyhbRingSpinCCW {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(-135deg); }
          }
          @keyframes tyhbRingSpinCW {
            0% { transform: rotate(0deg) scale(1); opacity: 0.42; }
            42% { transform: rotate(98deg) scale(1.09); opacity: 0.96; }
            100% { transform: rotate(180deg) scale(1); opacity: 0.42; }
          }
          @keyframes tyhbCometOrbit {
            0% { transform: rotate(-160deg); opacity: 0; }
            18% { opacity: 1; }
            82% { opacity: 0.95; }
            100% { transform: rotate(200deg); opacity: 0; }
          }
          @keyframes tyhbShockwaveGold {
            0% { transform: translate(-50%, -50%) scale(0.35); opacity: 0.95; }
            100% { transform: translate(-50%, -50%) scale(1.42); opacity: 0; }
          }
          @keyframes tyhbShockwaveJade {
            0% { transform: translate(-50%, -50%) scale(0.38); opacity: 0.85; }
            100% { transform: translate(-50%, -50%) scale(1.48); opacity: 0; }
          }
          @keyframes tyhbCoreFlash {
            0% { transform: scale(0.3); opacity: 0; }
            34% { transform: scale(1.38); opacity: 0.92; }
            100% { transform: scale(1.72); opacity: 0; }
          }
          @keyframes tyhbOrbToCenter {
            0% { transform: translate(56px, 58px) scale(0.54) rotate(-18deg); opacity: 0.35; }
            64% { transform: translate(-4px, -4px) scale(1.09) rotate(4deg); opacity: 1; }
            84% { transform: translate(1px, 1px) scale(0.98) rotate(-1deg); opacity: 1; }
            100% { transform: translate(0, 0) scale(1) rotate(0deg); opacity: 1; }
          }
          @keyframes tyhbLotusBloom {
            0% { transform: scale(0.4) rotate(-25deg); opacity: 0; }
            58% { transform: scale(1.16) rotate(5deg); opacity: 1; }
            100% { transform: scale(1) rotate(0deg); opacity: 1; }
          }
          @keyframes tyhbTextMaterialize {
            0% { transform: translate3d(0, 8px, 0) scale(0.95); opacity: 0; }
            100% { transform: translate3d(0, 0, 0) scale(1); opacity: 1; }
          }
          @keyframes tyhbCenterToPrev {
            0% { transform: translate(64px, 56px) scale(1.42); opacity: 0.45; }
            68% { transform: translate(-3px, -2px) scale(1.04); opacity: 1; }
            100% { transform: translate(0, 0) scale(1); opacity: 1; }
          }
          @keyframes tyhbPrizeBadgePop {
            0% { transform: scale(0) rotate(-35deg); opacity: 0; }
            62% { transform: scale(1.32) rotate(8deg); opacity: 1; }
            100% { transform: scale(1) rotate(0deg); opacity: 1; }
          }
          @keyframes tyhbPrevPillIn {
            0% { transform: translateX(-8px); opacity: 0; }
            100% { transform: translateX(0); opacity: 1; }
          }
          @keyframes tyhbNextSummon {
            0% { transform: scale(0.35) rotate(24deg); opacity: 0; }
            66% { transform: scale(1.1) rotate(-4deg); opacity: 1; }
            100% { transform: scale(1) rotate(0deg); opacity: 1; }
          }
          @keyframes tyhbNextRipple {
            0% { transform: scale(0.8); opacity: 0.9; }
            100% { transform: scale(2.1); opacity: 0; }
          }
          @keyframes tyhbSparkBurst {
            0% { transform: translate(-50%, -50%) scale(0.4) rotate(0deg); opacity: 0; }
            18% { opacity: 1; }
            100% { transform: translate(calc(-50% + var(--tx)), calc(-50% + var(--ty))) scale(0.15) rotate(140deg); opacity: 0; }
          }
          @keyframes tyhbTurnPillPulse {
            0% { transform: scale(1); }
            40% { transform: scale(1.09); }
            100% { transform: scale(1); }
          }
          @keyframes tyhbPillShimmer {
            0% { transform: translateX(-120%) skewX(-20deg); opacity: 0; }
            28% { opacity: 0.95; }
            100% { transform: translateX(220%) skewX(-20deg); opacity: 0; }
          }
          .tyhb-halo-breath { will-change: transform, opacity; animation: tyhbHaloBreath 2.6s ease-in-out infinite; }
          .tyhb-ring-spin-ccw { transform-box: fill-box; transform-origin: center; will-change: transform, opacity; animation: tyhbRingSpinCCW 1.1s cubic-bezier(0.22, 1, 0.36, 1) both; }
          .tyhb-ring-spin-cw { transform-box: fill-box; transform-origin: center; will-change: transform, opacity; animation: tyhbRingSpinCW 1.05s cubic-bezier(0.22, 1, 0.36, 1) both; }
          .tyhb-comet-orbit-gold { transform-origin: 134px 156px; will-change: transform, opacity; animation: tyhbCometOrbit 0.92s cubic-bezier(0.2, 0.85, 0.25, 1) both; }
          .tyhb-comet-orbit-jade { transform-origin: 134px 156px; will-change: transform, opacity; animation: tyhbCometOrbit 0.98s cubic-bezier(0.2, 0.85, 0.25, 1) 0.08s both; }
          .tyhb-shockwave-gold { will-change: transform, opacity; animation: tyhbShockwaveGold 0.85s cubic-bezier(0.16, 1, 0.3, 1) both; }
          .tyhb-shockwave-jade { will-change: transform, opacity; animation: tyhbShockwaveJade 0.95s cubic-bezier(0.16, 1, 0.3, 1) 0.12s both; }
          .tyhb-core-flash { will-change: transform, opacity; animation: tyhbCoreFlash 0.62s ease-out 0.22s both; }
          .tyhb-orb-to-center { will-change: transform, opacity; animation: tyhbOrbToCenter 0.92s cubic-bezier(0.18, 0.92, 0.24, 1) both; }
          .tyhb-lotus-bloom > svg { will-change: transform, opacity; animation: tyhbLotusBloom 0.96s cubic-bezier(0.2, 1, 0.3, 1) 0.14s both; }
          .tyhb-text-materialize { will-change: transform, opacity; animation: tyhbTextMaterialize 0.56s ease-out 0.32s both; }
          .tyhb-center-to-prev { will-change: transform, opacity; animation: tyhbCenterToPrev 0.85s cubic-bezier(0.2, 0.92, 0.24, 1) both; }
          .tyhb-prize-badge-pop { animation: tyhbPrizeBadgePop 0.58s cubic-bezier(0.18, 1.32, 0.32, 1) 0.38s both; }
          .tyhb-prev-pill-in { animation: tyhbPrevPillIn 0.48s ease-out 0.32s both; }
          .tyhb-next-summon { animation: tyhbNextSummon 0.72s cubic-bezier(0.18, 0.96, 0.26, 1) 0.22s both; }
          .tyhb-next-ripple { animation: tyhbNextRipple 0.78s ease-out 0.28s both; }
          .tyhb-spark-burst { will-change: transform, opacity; animation: tyhbSparkBurst 0.88s cubic-bezier(0.12, 0.8, 0.22, 1) var(--delay, 0s) both; }
          .tyhb-turn-pill-pulse { will-change: transform; animation: tyhbTurnPillPulse 0.75s cubic-bezier(0.22, 1, 0.36, 1) both; }
          .tyhb-pill-shimmer { animation: tyhbPillShimmer 0.72s ease-out 0.05s both; }
          .tyhb-dial-stroke {
            paint-order: stroke fill;
            -webkit-text-stroke: 2.2px rgba(2, 16, 19, 0.9);
            text-shadow: 0 2px 8px rgba(0, 0, 0, 0.95), 0 0 14px rgba(2, 16, 19, 0.84);
          }
          .tyhb-dial-stroke-gold {
            paint-order: stroke fill;
            -webkit-text-stroke: 2.2px rgba(14, 9, 2, 0.92);
            text-shadow: 0 2px 9px rgba(0, 0, 0, 0.96), 0 0 18px rgba(255, 214, 108, 0.58);
          }
        `}</style>

        {/* Nền kính ngọc tròn mờ (không khung chữ nhật) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[48%] left-1/2 aspect-square w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(4,24,28,0.80) 0%, rgba(4,24,28,0.58) 58%, rgba(4,24,28,0.18) 80%, transparent 100%)',
          }}
        />

        {/* Vòng sóng xung kích đồng tâm & hạt tinh tú bắn tỏa khi chuyển lượt */}
        {isTransitioning && (
          <div key={`fx-${spinSeq}`} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[15] overflow-visible">
            <span className="tyhb-shockwave-gold absolute top-[48%] left-1/2 aspect-square w-[74%] rounded-full border-2 border-[#ffe69a]/90 shadow-[0_0_24px_rgba(255,214,108,0.65)]" />
            <span className="tyhb-shockwave-jade absolute top-[48%] left-1/2 aspect-square w-[74%] rounded-full border border-[#7ef0d6]/85 shadow-[0_0_20px_rgba(126,240,214,0.58)]" />
            {sparkVectors.map((sp, i) => (
              <span
                key={i}
                className="tyhb-spark-burst absolute top-[48%] left-1/2 rounded-full"
                style={{
                  '--tx': sp.tx,
                  '--ty': sp.ty,
                  '--delay': sp.delay,
                  width: sp.size,
                  height: sp.size,
                  backgroundColor: sp.color,
                  boxShadow: `0 0 10px ${sp.color}`,
                }}
              />
            ))}
          </div>
        )}

        {/* Vành quỹ đạo đồng tâm thiên văn cổ phong */}
        <svg
          viewBox="0 0 268 326"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id="tyhbDialRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgba(167,243,208,0.72)" />
              <stop offset="50%" stopColor="#ffe7a3" />
              <stop offset="100%" stopColor="rgba(126,240,214,0.82)" />
            </linearGradient>
          </defs>

          {/* Vòng ngoài nét đứt chuyển sắc ngọc–vàng–ngọc (xoay ngược khi chuyển lượt) */}
          <g
            key={isTransitioning ? `outer-${spinSeq}` : 'outer-idle'}
            className={isTransitioning ? 'tyhb-ring-spin-ccw' : undefined}
          >
            <circle
              cx="134"
              cy="156"
              r="98"
              fill="none"
              stroke="url(#tyhbDialRingGrad)"
              strokeWidth="1.35"
              strokeDasharray="4 6"
              opacity="0.82"
            />
            <line x1="134" y1="50" x2="134" y2="62" stroke="#ffe7a3" strokeWidth="1.5" opacity="0.78" />
            <line x1="134" y1="250" x2="134" y2="262" stroke="#ffe7a3" strokeWidth="1.2" opacity="0.5" />
            <line x1="28" y1="156" x2="40" y2="156" stroke="#ffe7a3" strokeWidth="1.2" opacity="0.55" />
            <line x1="228" y1="156" x2="240" y2="156" stroke="#ffe7a3" strokeWidth="1.2" opacity="0.55" />
            <circle cx="134" cy="58" r="4.5" fill="#fff3c4" opacity="0.28" />
            <circle cx="134" cy="58" r="2.2" fill="#fff3c4" />
          </g>

          {/* Vòng trong thiên văn + bát giác siêu mảnh + 8 chấm sao (xoay thuận khi chuyển lượt) */}
          <g
            key={isTransitioning ? `inner-${spinSeq}` : 'inner-idle'}
            className={isTransitioning ? 'tyhb-ring-spin-cw' : undefined}
          >
            <circle
              cx="134"
              cy="156"
              r="64"
              fill="none"
              stroke="rgba(255,226,155,0.42)"
              strokeWidth="1"
            />
            <polygon
              points="134,88 182,108 202,156 182,204 134,224 86,204 66,156 86,108"
              fill="none"
              stroke="rgba(255,230,163,0.22)"
              strokeWidth="0.75"
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              return (
                <circle
                  key={deg}
                  cx={134 + Math.cos(rad) * 68}
                  cy={156 + Math.sin(rad) * 68}
                  r={deg % 90 === 0 ? '1.6' : '1.1'}
                  fill={deg % 90 === 0 ? '#ffe7a3' : '#7ef0d6'}
                  opacity="0.28"
                />
              );
            })}
          </g>

          {/* Cung dẫn sáng ngọc về vệ tinh Sắp mở */}
          <path
            d="M 203 225 A 98 98 0 0 1 134 254"
            fill="none"
            stroke="#7ef0d6"
            strokeWidth="4.6"
            opacity="0.22"
          />
          <path
            d="M 203 225 A 98 98 0 0 1 134 254"
            fill="none"
            stroke="#7ef0d6"
            strokeWidth="1.8"
            opacity="0.82"
          />

          {/* 2 vệt cung sao chổi vàng kim & ngọc lam xoay quanh quỹ đạo khi chuyển lượt */}
          {isTransitioning && (
            <g key={`comet-${spinSeq}`}>
              <g className="tyhb-comet-orbit-gold">
                <path
                  d="M 134 58 A 98 98 0 0 1 226 122"
                  fill="none"
                  stroke="#fff0bd"
                  strokeWidth="6"
                  strokeLinecap="round"
                  opacity="0.26"
                />
                <path
                  d="M 134 58 A 98 98 0 0 1 226 122"
                  fill="none"
                  stroke="#fff0bd"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  opacity="0.96"
                />
              </g>
              <g className="tyhb-comet-orbit-jade">
                <path
                  d="M 134 254 A 98 98 0 0 1 42 190"
                  fill="none"
                  stroke="#7ef0d6"
                  strokeWidth="5.2"
                  strokeLinecap="round"
                  opacity="0.24"
                />
                <path
                  d="M 134 254 A 98 98 0 0 1 42 190"
                  fill="none"
                  stroke="#7ef0d6"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.94"
                />
              </g>
            </g>
          )}
        </svg>

        {/* Nút đỉnh 12 giờ: THỨ TỰ · X/Y ▾ (mở danh sách đủ 8 tuyển thủ) */}
        <button
          key={isTransitioning ? `pill-${spinSeq}` : 'pill-idle'}
          type="button"
          onClick={() => setShowAllMenu((prev) => !prev)}
          aria-expanded={showAllMenu}
          title="Xem toàn bộ danh sách thứ tự mở"
          className={`absolute top-0 left-1/2 z-30 inline-flex -translate-x-1/2 cursor-pointer items-center gap-1 overflow-hidden rounded-full border border-[#e9c27a]/50 bg-[#04181b]/88 px-2.5 py-[2.5px] text-[9.5px] font-bold tracking-[0.12em] whitespace-nowrap text-[#ffe69a] uppercase shadow-[0_2px_10px_rgba(0,0,0,0.65)] transition hover:border-[#fff0bd] hover:bg-[#07262a]/92 2xl:px-3.5 2xl:py-1 2xl:text-[11px] ${
            isTransitioning ? 'tyhb-turn-pill-pulse' : ''
          }`}
        >
          {isTransitioning && (
            <span
              aria-hidden="true"
              className="tyhb-pill-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#fff3c4]/65 to-transparent"
            />
          )}
          <span className="relative z-10">
            Thứ tự · {displayTurn}/{totalRollsGranted}
          </span>
          <span
            aria-hidden="true"
            className={`relative z-10 text-[8px] transition-transform duration-200 ${showAllMenu ? 'rotate-180' : ''}`}
          >
            ▾
          </span>
        </button>

        {/* Popover xem đủ danh sách 8 người khi bấm nút THỨ TỰ · X/Y */}
        {showAllMenu && (
          <div className="tyhb-hide-scrollbar absolute top-7 right-0 z-40 max-h-[340px] w-[244px] overflow-y-auto rounded-2xl border border-[#e9c27a]/35 bg-[#041a1d]/94 p-2 shadow-[0_18px_48px_rgba(0,0,0,0.72)] backdrop-blur-xl 2xl:top-10 2xl:max-h-[420px] 2xl:w-[280px] 2xl:p-2.5">
            <div className="mb-1.5 flex items-center justify-between border-b border-[#e9c27a]/18 px-2 pb-1.5">
              <span className="font-['Maitree',serif] text-[12px] font-bold tracking-[0.06em] text-[#ffe69a] 2xl:text-[13.5px]">
                Danh sách lượt mở
              </span>
              <span className="text-[10px] font-semibold text-[#fbefd2]/60 tabular-nums">
                {displayHistory.length}/{totalRollsGranted}
              </span>
            </div>
            <div className="space-y-0.5">
              {safePlayers.map((player, idx) => {
                const totalRolls = getPlayerTotalRolls(player);
                const usedRolls = getPlayerUsedRolls(player.id, safeHistory);
                const remRolls = Math.max(0, totalRolls - usedRolls);
                const done = remRolls === 0;
                const isCurrent = displayCurrPlayer && String(displayCurrPlayer.id) === String(player.id) && !displayIsAllDone;
                const isUpNext = !isCurrent && displayUpNextPlayer && String(displayUpNextPlayer.id) === String(player.id);
                const wonEntries = displayHistory.filter((h) => String(h.playerId) === String(player.id));
                const latestWon = wonEntries[wonEntries.length - 1];
                const wonColor = latestWon ? getWonColor(normalizeRarity(latestWon.rarity)) : '#e9c27a';
                const canSelect = isAdmin && !isDrawing && !revealResult && remRolls > 0;
                const mascot = getPlayerMascot(player, idx);

                return (
                  <button
                    key={player.id}
                    type="button"
                    disabled={!canSelect}
                    onClick={() => {
                      if (!canSelect) return;
                      onSelectPlayer?.(player.id);
                      setShowAllMenu(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition ${
                      isCurrent
                        ? 'bg-[#e9c27a]/18 ring-1 ring-[#ffe29b]/55'
                        : canSelect
                          ? 'cursor-pointer hover:bg-white/[0.08]'
                          : 'cursor-default'
                    }`}
                  >
                    <div className="relative h-7 w-7 shrink-0 2xl:h-8 2xl:w-8">
                      <div
                        className="h-full w-full overflow-hidden rounded-full border bg-[#061816]"
                        style={{
                          borderColor: isCurrent
                            ? '#fff0bd'
                            : isUpNext
                              ? '#7ef0d6'
                              : latestWon
                                ? `${wonColor}bf`
                                : 'rgba(233,194,122,0.45)',
                        }}
                      >
                        {player.avatar ? (
                          <img
                            src={player.avatar}
                            alt={player.name}
                            className={`h-full w-full object-cover object-center ${
                              done ? 'brightness-[0.72] saturate-[0.55]' : ''
                            }`}
                          />
                        ) : mascot ? (
                          <img
                            src={mascot.image}
                            alt={mascot.name}
                            className={`h-full w-full scale-[1.42] object-cover object-center ${
                              done ? 'brightness-[0.72] saturate-[0.55]' : ''
                            }`}
                          />
                        ) : (
                          <span
                            className={`flex h-full w-full items-center justify-center text-[10px] font-bold ${
                              player.isGuest ? 'text-[#7ef0d6]' : 'text-[#e9c27a]'
                            }`}
                          >
                            {player.isGuest ? '✦' : String(player.rank).padStart(2, '0')}
                          </span>
                        )}
                      </div>
                      {latestWon && (
                        <span
                          className="absolute -right-1 -bottom-0.5 flex h-3.5 w-3.5 items-center justify-center overflow-hidden rounded-full border bg-[#041b18] p-[1px]"
                          style={{ borderColor: wonColor }}
                        >
                          <PrizeThumbnail
                            image={latestWon.image}
                            name={latestWon.prizeName}
                            rarity={latestWon.rarity}
                            size="xs"
                            frameless
                            className="!h-full !w-full"
                          />
                        </span>
                      )}
                    </div>
                    <span
                      className={`min-w-0 flex-1 truncate text-[12px] 2xl:text-[13px] ${
                        isCurrent
                          ? 'font-bold text-[#fff4d0]'
                          : isUpNext
                            ? 'font-semibold text-[#c6ffef]'
                            : done
                              ? 'font-normal text-[#d2dcd8]/65'
                              : 'font-medium text-[#fff4d6]/90'
                      }`}
                    >
                      {player.name}
                    </span>
                    <span
                      className={`shrink-0 text-[9.5px] font-semibold uppercase ${
                        isCurrent
                          ? 'text-[#ffe29b]'
                          : isUpNext
                            ? 'text-[#7ef0d6]'
                            : done
                              ? 'text-white/40'
                              : 'text-[#fbefd2]/55'
                      }`}
                    >
                      {isCurrent ? 'Đang mở' : isUpNext ? 'Sắp mở' : done ? 'Đã mở' : `${remRolls}/${totalRolls}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* TÂM TINH BÀN: ĐANG MỞ */}
        {displayCurrPlayer && (
          <div className="pointer-events-none absolute top-[48%] left-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
            <div
              key={isTransitioning ? `curr-${spinSeq}` : `curr-static-${displayCurrPlayer.id}`}
              className={`relative h-[76px] w-[76px] xl:h-[84px] xl:w-[84px] 2xl:h-[106px] 2xl:w-[106px] ${
                isTransitioning ? 'tyhb-orb-to-center' : ''
              }`}
            >
              <span
                aria-hidden="true"
                className={`${isDrawing ? '' : 'tyhb-halo-breath'} pointer-events-none absolute -inset-3.5 rounded-full`}
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,218,128,0.54) 0%, rgba(244,166,184,0.2) 52%, transparent 76%)',
                }}
              />
              {isTransitioning && (
                <span
                  aria-hidden="true"
                  className="tyhb-core-flash pointer-events-none absolute -inset-4 rounded-full mix-blend-screen"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,255,255,0.92) 0%, rgba(255,226,142,0.7) 36%, transparent 72%)',
                  }}
                />
              )}
              <div className={isTransitioning ? 'tyhb-lotus-bloom contents' : 'contents'}>
                <GlowingLotusAura size="lg" />
              </div>
              <div className="relative z-10 h-full w-full overflow-hidden rounded-full border-[2.5px] border-[#fff0bd] bg-[#061816] shadow-[0_0_22px_rgba(255,214,112,0.85),0_6px_18px_rgba(0,0,0,0.82),inset_0_0_0_1.5px_rgba(128,74,14,0.85)]">
                {displayCurrPlayer.avatar ? (
                  <img
                    src={displayCurrPlayer.avatar}
                    alt={displayCurrPlayer.name}
                    className="h-full w-full object-cover object-center brightness-[1.06] saturate-[1.06]"
                  />
                ) : currMascot ? (
                  <img
                    src={currMascot.image}
                    alt={currMascot.name}
                    className="h-full w-full scale-[1.42] object-cover object-center brightness-[1.1] saturate-[1.12]"
                  />
                ) : (
                  <span
                    className={`flex h-full w-full items-center justify-center text-sm font-bold ${
                      displayCurrPlayer.isGuest ? 'text-[#7ef0d6]' : 'text-[#ffe69a]'
                    }`}
                  >
                    {displayCurrPlayer.isGuest
                      ? '✦'
                      : String(displayCurrPlayer.rank).padStart(2, '0')}
                  </span>
                )}
              </div>
            </div>
            <div
              key={isTransitioning ? `curr-txt-${spinSeq}` : `curr-txt-static-${displayCurrPlayer.id}`}
              className={`relative z-20 mt-2 text-center 2xl:mt-2.5 ${
                isTransitioning ? 'tyhb-text-materialize' : ''
              }`}
            >
              <div className="tyhb-dial-stroke text-[9px] font-bold tracking-[0.16em] text-[#ffe69a] uppercase leading-none 2xl:text-[10.5px]">
                {displayIsAllDone ? 'Hoàn tất' : 'Đang mở'}
              </div>
              <div className="tyhb-dial-stroke-gold mt-0.5 max-w-[144px] truncate font-['Chonburi','Maitree',serif] text-[15px] font-normal leading-tight text-[#fff7de] xl:text-[16.5px] 2xl:max-w-[190px] 2xl:text-[20px]">
                {displayCurrPlayer.name}
              </div>
            </div>
          </div>
        )}

        {/* VỆ TINH GÓC ~10H30: VỪA MỞ */}
        <div className="pointer-events-none absolute top-[14%] left-[10%] z-20 flex items-center gap-2 2xl:gap-2.5">
          {displayPrevPlayer && displayLastHistory ? (
            <>
              <div
                key={isTransitioning ? `prev-${spinSeq}` : `prev-static-${displayPrevPlayer.id}`}
                className={`relative h-[42px] w-[42px] shrink-0 xl:h-[46px] xl:w-[46px] 2xl:h-[58px] 2xl:w-[58px] ${
                  isTransitioning ? 'tyhb-center-to-prev' : ''
                }`}
              >
                <div
                  className="h-full w-full overflow-hidden rounded-full border-[1.8px] bg-[#061816] shadow-[0_4px_12px_rgba(0,0,0,0.82)]"
                  style={{ borderColor: `${prevWonColor}cc` }}
                >
                  {displayPrevPlayer.avatar ? (
                    <img
                      src={displayPrevPlayer.avatar}
                      alt={displayPrevPlayer.name}
                      className="h-full w-full object-cover object-center brightness-[0.78] saturate-[0.58]"
                    />
                  ) : prevMascot ? (
                    <img
                      src={prevMascot.image}
                      alt={prevMascot.name}
                      className="h-full w-full scale-[1.42] object-cover object-center brightness-[0.78] saturate-[0.58]"
                    />
                  ) : (
                    <span
                      className={`flex h-full w-full items-center justify-center text-[10px] font-bold ${
                        displayPrevPlayer.isGuest ? 'text-[#7ef0d6]' : 'text-[#e9c27a]'
                      }`}
                    >
                      {displayPrevPlayer.isGuest
                        ? '✦'
                        : String(displayPrevPlayer.rank).padStart(2, '0')}
                    </span>
                  )}
                </div>
                <div
                  className={`absolute -right-1 -bottom-0.5 flex h-[19px] w-[19px] items-center justify-center overflow-hidden rounded-full border bg-[#041b18] p-[1.5px] xl:h-[21px] xl:w-[21px] 2xl:h-[26px] 2xl:w-[26px] ${
                    isTransitioning ? 'tyhb-prize-badge-pop' : ''
                  }`}
                  style={{
                    borderColor: prevWonColor,
                    boxShadow: `0 2px 8px rgba(0,0,0,0.9), 0 0 8px ${prevWonColor}66`,
                  }}
                >
                  <PrizeThumbnail
                    image={displayLastHistory.image}
                    name={displayLastHistory.prizeName}
                    rarity={displayLastHistory.rarity}
                    size="xs"
                    frameless
                    className="!h-full !w-full"
                  />
                </div>
              </div>
              <div
                key={isTransitioning ? `prev-pill-${spinSeq}` : `prev-pill-static-${displayPrevPlayer.id}`}
                className={`-mt-4 rounded-full border border-[#a7f3d0]/28 bg-[#041619]/84 px-2.5 py-1 2xl:-mt-5 2xl:px-3 2xl:py-1.5 ${
                  isTransitioning ? 'tyhb-prev-pill-in' : ''
                }`}
              >
                <div className="text-[8px] font-bold tracking-[0.12em] text-[#a7f3d0] uppercase leading-none 2xl:text-[9.5px]">
                  Vừa mở
                </div>
                <div className="mt-0.5 max-w-[96px] truncate text-[11px] font-semibold text-[#e9f4f1] leading-none xl:text-[11.5px] 2xl:max-w-[126px] 2xl:text-[13.5px]">
                  {displayPrevPlayer.name}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full border border-dashed border-[#e9c27a]/45 bg-[#04181b]/70 text-sm text-[#ffe69a]/70 xl:h-[46px] xl:w-[46px] 2xl:h-[58px] 2xl:w-[58px]">
                ✦
              </div>
              <div className="-mt-4 rounded-full border border-[#e9c27a]/22 bg-[#041619]/78 px-2.5 py-1 2xl:px-3 2xl:py-1.5">
                <div className="text-[8px] font-bold tracking-[0.12em] text-[#e9c27a]/80 uppercase leading-none 2xl:text-[9.5px]">
                  Vừa mở
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-[#e9f4f1]/72 leading-none 2xl:text-[13px]">
                  Khởi đầu
                </div>
              </div>
            </>
          )}
        </div>

        {/* VỆ TINH GÓC ~4H30: SẮP MỞ */}
        <div className="absolute right-[5%] bottom-[10%] z-20 flex flex-row-reverse items-center gap-2 2xl:gap-2.5">
          {displayUpNextPlayer ? (
            <button
              key={isTransitioning ? `next-${spinSeq}` : `next-static-${displayUpNextPlayer.id}`}
              type="button"
              disabled={!canPickUpNext}
              onClick={() => canPickUpNext && onSelectPlayer?.(displayUpNextPlayer.id)}
              title={canPickUpNext ? `Chuyển lượt sang ${displayUpNextPlayer.name}` : `Sắp mở: ${displayUpNextPlayer.name}`}
              className={`group flex flex-row-reverse items-center gap-2 text-right 2xl:gap-2.5 ${
                canPickUpNext ? 'cursor-pointer hover:brightness-110' : 'cursor-default'
              } ${isTransitioning ? 'tyhb-next-summon' : ''}`}
            >
              <div className="relative h-[44px] w-[44px] shrink-0 xl:h-[48px] xl:w-[48px] 2xl:h-[60px] 2xl:w-[60px]">
                {isTransitioning && (
                  <span
                    aria-hidden="true"
                    className="tyhb-next-ripple pointer-events-none absolute inset-0 rounded-full border-2 border-[#7ef0d6]"
                  />
                )}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1.5 rounded-full"
                  style={{
                    background: 'radial-gradient(circle, rgba(110,231,183,0.46) 0%, transparent 72%)',
                  }}
                />
                <div className="relative z-10 h-full w-full overflow-hidden rounded-full border-2 border-[#7ef0d6] bg-[#061816] shadow-[0_0_14px_rgba(110,231,183,0.52),0_4px_12px_rgba(0,0,0,0.82)] transition group-hover:border-[#b9ffea]">
                  {displayUpNextPlayer.avatar ? (
                    <img
                      src={displayUpNextPlayer.avatar}
                      alt={displayUpNextPlayer.name}
                      className="h-full w-full object-cover object-center"
                    />
                  ) : upNextMascot ? (
                    <img
                      src={upNextMascot.image}
                      alt={upNextMascot.name}
                      className="h-full w-full scale-[1.42] object-cover object-center"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[#7ef0d6]">
                      {displayUpNextPlayer.isGuest
                        ? '✦'
                        : String(displayUpNextPlayer.rank).padStart(2, '0')}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-4 rounded-full border border-[#7ef0d6]/34 bg-[#041619]/84 px-2.5 py-1 text-right 2xl:mt-5 2xl:px-3 2xl:py-1.5">
                <div className="text-[8px] font-bold tracking-[0.12em] text-[#7ef0d6] uppercase leading-none 2xl:text-[9.5px]">
                  Sắp mở
                </div>
                <div className="mt-0.5 max-w-[96px] truncate text-[11.5px] font-bold text-[#e6fff8] leading-none xl:text-[12px] 2xl:max-w-[126px] 2xl:text-[14px]">
                  {displayUpNextPlayer.name}
                </div>
              </div>
            </button>
          ) : (
            <div
              key={isTransitioning ? `next-end-${spinSeq}` : 'next-end-static'}
              className={`pointer-events-none flex flex-row-reverse items-center gap-2 2xl:gap-2.5 ${
                isTransitioning ? 'tyhb-next-summon' : ''
              }`}
            >
              <div className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border border-dashed border-[#7ef0d6]/45 bg-[#04181b]/74 text-sm text-[#7ef0d6]/85 shadow-[0_0_12px_rgba(110,231,183,0.22)] xl:h-[48px] xl:w-[48px] 2xl:h-[60px] 2xl:w-[60px]">
                ✦
              </div>
              <div className="mt-4 rounded-full border border-[#7ef0d6]/26 bg-[#041619]/78 px-2.5 py-1 text-right 2xl:mt-5 2xl:px-3 2xl:py-1.5">
                <div className="text-[8px] font-bold tracking-[0.12em] text-[#7ef0d6]/90 uppercase leading-none 2xl:text-[9.5px]">
                  Sắp mở
                </div>
                <div className="mt-0.5 text-[11px] font-semibold text-[#e6fff8]/82 leading-none 2xl:text-[13px]">
                  {displayIsAllDone ? 'Hoàn tất' : 'Lượt cuối'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative -mx-3 shrink-0 px-3 pt-2.5 pb-1.5 sm:-mx-6 sm:px-6 sm:pt-3 sm:pb-2"
      style={{
        background:
          'linear-gradient(180deg, rgba(4,24,22,0) 0%, rgba(4,24,22,0.5) 48%, rgba(3,18,16,0.78) 100%)',
      }}
    >
      <style>{`
        @keyframes tyhbOrbitSlow {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes tyhbHaloBreath {
          0%, 100% { transform: scale(0.96); opacity: 0.72; }
          50% { transform: scale(1.06); opacity: 1; }
        }
        .tyhb-orbit-slow { animation: tyhbOrbitSlow 18s linear infinite; }
        .tyhb-halo-breath { animation: tyhbHaloBreath 2.6s ease-in-out infinite; }
      `}</style>

      {/* Đường chỉ vàng mảnh mờ dần hai đầu phía trên dải dock */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 left-0 h-px"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(233,194,122,0.22) 20%, rgba(247,219,149,0.52) 50%, rgba(233,194,122,0.22) 80%, transparent 100%)',
        }}
      />

      <div className="mx-auto max-w-[1320px]">
        <div className="relative pb-1">
          {/* Bố cục lưới 4 cột cho mobile / tablet */}
          <div className="relative z-10 grid grid-cols-4 items-end gap-x-2 gap-y-4 pt-2 sm:flex sm:flex-wrap sm:items-end sm:justify-center sm:gap-x-3 md:gap-x-4">
            {players.map((player, idx) => {
              const totalRolls = getPlayerTotalRolls(player);
              const usedRolls = getPlayerUsedRolls(player.id, history);
              const remRolls = Math.max(0, totalRolls - usedRolls);
              const done = remRolls === 0;
              const isCurrent = nextPlayer && String(nextPlayer.id) === String(player.id);
              const isUpNext = !isCurrent && upNextPlayerId === String(player.id);
              const wonEntries = history.filter((h) => String(h.playerId) === String(player.id));
              const latestWon = wonEntries[wonEntries.length - 1];
              const latestTier = latestWon ? normalizeRarity(latestWon.rarity) : null;
              const wonColor = getWonColor(latestTier);
              const canSelect = isAdmin && !isDrawing && !revealResult && remRolls > 0;
              const mascot = getPlayerMascot(player, idx);
              const tooltipParts = [
                canSelect
                  ? `Chọn ${player.name} lên quay (còn ${remRolls}/${totalRolls} lượt)`
                  : `${player.name} (${usedRolls}/${totalRolls} lượt)`,
              ];
              if (latestWon) {
                tooltipParts.push(`Đã trúng: ${latestWon.prizeName}`);
              }

              const avatarSizeClass = isCurrent
                ? 'h-[58px] w-[58px] sm:h-[68px] sm:w-[68px]'
                : isUpNext
                  ? 'h-11 w-11 sm:h-[48px] sm:w-[48px]'
                  : 'h-10 w-10 sm:h-[44px] sm:w-[44px]';

              return (
                <button
                  key={player.id}
                  type="button"
                  disabled={!canSelect}
                  onClick={() => canSelect && onSelectPlayer?.(player.id)}
                  title={tooltipParts.join(' · ')}
                  className={`group relative flex min-w-0 flex-col items-center pb-1 text-center transition-all duration-300 sm:shrink-0 ${
                    isCurrent ? 'z-20 sm:mx-2' : done ? 'opacity-80' : 'opacity-92'
                  } ${canSelect ? 'cursor-pointer hover:-translate-y-0.5' : 'cursor-default'}`}
                >
                  <div className={`relative flex items-center justify-center ${avatarSizeClass}`}>
                    {isCurrent && (
                      <span
                        className="absolute -top-3.5 left-1/2 z-30 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-[#ffe8a6]/90 bg-gradient-to-b from-[#a8271c] to-[#6e120b] px-2 py-[1.5px] text-[7.5px] font-bold tracking-[0.12em] text-[#fff4d1] uppercase shadow-[0_3px_10px_rgba(0,0,0,0.72),0_0_12px_rgba(255,212,102,0.42)]"
                      >
                        <span className="h-1 w-1 shrink-0 rounded-full bg-[#ffe8a6] shadow-[0_0_6px_#ffe8a6]" />
                        Đang quay
                      </span>
                    )}
                    {isUpNext && (
                      <span className="absolute -top-3 left-1/2 z-30 inline-flex -translate-x-1/2 items-center whitespace-nowrap rounded-full border border-[#7ef0d6]/65 bg-[#052c25]/92 px-1.5 py-[1px] text-[7.5px] font-semibold tracking-[0.1em] text-[#a7f3d0] uppercase shadow-[0_2px_8px_rgba(0,0,0,0.55)]">
                        Kế tiếp
                      </span>
                    )}

                    {isCurrent && (
                      <>
                        <span
                          aria-hidden="true"
                          className="tyhb-halo-breath pointer-events-none absolute -inset-3 rounded-full"
                          style={{
                            background:
                              'radial-gradient(circle, rgba(255,222,148,0.62) 0%, rgba(244,166,184,0.24) 50%, transparent 76%)',
                          }}
                        />
                        <GlowingLotusAura size="md" />
                      </>
                    )}

                    {isUpNext && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-2 rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(110,231,183,0.42) 0%, rgba(52,211,153,0.1) 58%, transparent 76%)',
                        }}
                      />
                    )}

                    <div
                      className={`relative z-10 h-full w-full overflow-hidden rounded-full bg-[#061816] transition-all duration-300 ${
                        isCurrent
                          ? 'border-[2.5px] border-[#fff0bd] shadow-[0_0_20px_rgba(255,212,102,0.78),0_8px_20px_rgba(0,0,0,0.72)]'
                          : isUpNext
                            ? 'border-2 border-[#7ef0d6] shadow-[0_0_14px_rgba(110,231,183,0.45)]'
                            : done
                              ? 'border-[1.5px] shadow-[0_4px_12px_rgba(0,0,0,0.55)]'
                              : 'border-[1.5px] border-[#e9c27a]/65 shadow-[0_5px_14px_rgba(0,0,0,0.52)]'
                      }`}
                      style={
                        done
                          ? { borderColor: latestWon ? `${wonColor}b8` : 'rgba(255,255,255,0.28)' }
                          : undefined
                      }
                    >
                      {player.avatar ? (
                        <img
                          src={player.avatar}
                          alt={player.name}
                          className={`h-full w-full object-cover object-center transition-all duration-300 ${
                            done
                              ? 'brightness-[0.62] contrast-[1.06] saturate-[0.45]'
                              : isCurrent
                                ? 'brightness-[1.08] contrast-[1.04] saturate-[1.04]'
                                : 'brightness-[0.98] contrast-[1.02]'
                          }`}
                        />
                      ) : mascot ? (
                        <img
                          src={mascot.image}
                          alt={mascot.name}
                          className={`h-full w-full scale-[1.42] object-cover object-center transition-all duration-300 ${
                            done
                              ? 'brightness-[0.62] contrast-[1.06] saturate-[0.45]'
                              : isCurrent
                                ? 'brightness-[1.1] contrast-[1.08] saturate-[1.08]'
                                : 'brightness-[0.98] contrast-[1.04]'
                          }`}
                        />
                      ) : (
                        <span
                          className={`flex h-full w-full items-center justify-center text-xs font-bold ${
                            player.isGuest ? 'text-[#7ef0d6]' : 'text-[#e9c27a]'
                          }`}
                        >
                          {player.isGuest ? '✦' : String(player.rank).padStart(2, '0')}
                        </span>
                      )}
                    </div>

                    {latestWon && (
                      <div
                        className={`absolute -right-2 -bottom-1 z-20 flex items-center justify-center overflow-hidden rounded-full border-2 bg-[#041b18] p-0.5 ${
                          isCurrent ? 'h-7 w-7 sm:h-8 sm:w-8' : 'h-6 w-6'
                        }`}
                        style={{
                          borderColor: wonColor,
                          boxShadow: `0 3px 10px rgba(0,0,0,0.88), 0 0 10px ${wonColor}66`,
                        }}
                      >
                        <PrizeThumbnail
                          image={latestWon.image}
                          name={latestWon.prizeName}
                          rarity={latestWon.rarity}
                          size="xs"
                          frameless
                          className="!h-full !w-full"
                        />
                      </div>
                    )}

                    {wonEntries.length > 1 && (
                      <span className="absolute -bottom-1 -left-1.5 z-20 rounded-full border border-[#e9c27a]/70 bg-[#041513] px-1 py-0 text-[9px] font-bold leading-[14px] text-[#ffe69a] tabular-nums shadow">
                        +{wonEntries.length - 1}
                      </span>
                    )}

                    {totalRolls > 1 && remRolls > 0 && (
                      <span className="absolute -top-1 -right-1.5 z-20 rounded-full border border-[#e9c27a]/80 bg-[#041513] px-1.5 py-0 text-[9.5px] font-bold leading-[15px] text-[#ffe69a] tabular-nums shadow">
                        {remRolls}/{totalRolls}
                      </span>
                    )}
                  </div>

                  <span
                    className={`relative z-20 max-w-full truncate leading-tight transition-all duration-300 ${
                      isCurrent
                        ? "mt-1.5 rounded-full border border-[#ffeaad] bg-gradient-to-b from-[#5d330a]/95 to-[#2c1604]/95 px-2.5 py-[2.5px] font-['Maitree',serif] text-[11px] font-bold tracking-[0.04em] text-[#fff6d6] shadow-[0_6px_16px_rgba(0,0,0,0.65),0_0_14px_rgba(255,212,102,0.4)]"
                        : isUpNext
                          ? 'mt-1.5 rounded-full border border-[#7ef0d6]/65 bg-[#062e27]/92 px-2 py-[2px] text-[10px] font-semibold text-[#e6fff8]'
                          : done
                            ? 'mt-1.5 rounded-full border border-white/12 bg-[#041513]/75 px-2 py-[2px] text-[10px] font-medium text-[#d2dcd8]/68'
                            : 'mt-1.5 rounded-full border border-[#e9c27a]/22 bg-[#041513]/75 px-2 py-[2px] text-[10px] font-medium text-[#fff4d6]/88'
                    }`}
                  >
                    {player.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Stage1GachaBanner({
  gachaState,
  isAdmin,
  isDrawing,
  drawingRarity,
  revealResult,
  onDraw,
  onChestRevealReady,
  onOpenAdminUnlock,
  onDismissReveal,
}) {
  const players = getStage1AllPlayers(gachaState?.players, gachaState?.stage1);
  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const stage1 = gachaState?.stage1 || { activePlayerId: null, rolledPlayerIds: [], history: [] };
  const history = Array.isArray(stage1.history) ? stage1.history : [];
  const nextPlayer = getNextStage1Player(players, stage1);
  const totalRemaining = getTotalRemainingPrizes(prizes);
  const totalRollsGranted = getTotalRollsGranted(players);
  const totalRollsUsed = history.length;
  const stage1Done = !nextPlayer || totalRemaining === 0;
  const nextPlayerRemRolls = nextPlayer ? getPlayerRemainingRolls(nextPlayer, history) : 0;

  const currentTurnLabel = Math.min(totalRollsUsed + 1, Math.max(1, totalRollsGranted));

  const activeRarity = isDrawing
    ? drawingRarity
    : revealResult?.rarity || 'tier4';
  const activeRarityMeta = getRarityMeta(activeRarity);

  const glowTint = useMemo(() => {
    if (activeRarityMeta.key === 'tier4') return 'rgba(255, 212, 112, 0.44)';
    if (activeRarityMeta.key === 'tier3') return 'rgba(192, 132, 252, 0.42)';
    if (activeRarityMeta.key === 'tier2') return 'rgba(125, 211, 252, 0.36)';
    return 'rgba(110, 231, 183, 0.34)';
  }, [activeRarityMeta.key]);

  const canClickChest = isAdmin && !isDrawing && !stage1Done;

  const isStageDoneView = stage1Done && !revealResult && !isDrawing;
  const isRevealView = Boolean(revealResult && !isDrawing);

  return (
    <div
      className={`tyhb-hide-scrollbar relative flex h-full min-h-0 flex-1 flex-col items-center justify-center text-center ${
        isStageDoneView
          ? 'overflow-y-auto px-3 py-2 sm:px-5 lg:py-3'
          : isRevealView
            ? 'overflow-visible px-3 py-2 sm:px-5 lg:py-3'
            : 'overflow-visible'
      }`}
    >
      {/* Vầng sáng mềm chỉ dùng khi hiển thị vật phẩm đã trúng / kết thúc lượt */}
      {(isStageDoneView || isRevealView) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[54%] left-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 scale-110 rounded-full opacity-95 transition-opacity duration-500 sm:h-[460px] sm:w-[460px] xl:h-[560px] xl:w-[560px]"
          style={{
            background: `radial-gradient(circle, ${glowTint} 0%, transparent 70%)`,
          }}
        />
      )}

      {isStageDoneView ? (
        <div className="relative z-10 flex flex-col items-center rounded-3xl border border-[#e9c27a]/35 bg-[#041b18]/72 px-7 py-8 backdrop-blur-md shadow-[0_24px_60px_rgba(0,0,0,0.5)] sm:px-12 sm:py-10">
          <p className="text-[11px] font-bold tracking-[0.28em] text-[#e9c27a] uppercase tabular-nums">
            {totalRollsUsed} / {totalRollsGranted}
          </p>
          <h2 className="mt-2 font-['Chonburi','Maitree',serif] text-2xl leading-[1.2] font-normal tracking-wide text-[#f7e3b2] [text-shadow:0_2px_12px_rgba(0,0,0,0.82)] sm:text-4xl xl:text-5xl">
            Đã dùng hết lượt quay
          </h2>
          {totalRemaining > 0 && (
            <p className="mt-3 text-sm text-[#fbefd2]/75 tabular-nums">
              Còn {totalRemaining} món quà
            </p>
          )}
        </div>
      ) : revealResult && !isDrawing ? (
        /* Kết quả mở thưởng — Hình rất lớn trên nền hồ */
        <div
          className={`relative z-10 flex flex-col items-center ${
            normalizeRarity(revealResult.rarity) === 'tier4'
              ? 'gacha-legendary-pop'
              : 'gacha-reveal-pop'
          }`}
        >
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold tracking-[0.22em] text-[#fbefd2]/85 uppercase [text-shadow:0_1px_6px_rgba(0,0,0,0.85)] sm:gap-3 sm:text-xs">
            <span>{revealResult.isGuest ? 'Khách mời' : `Top ${revealResult.rank}`}</span>
            <span>·</span>
            <span className="text-[#ffe69a]">{revealResult.playerName}</span>
          </div>

          <div className="relative my-2 sm:my-4">
            <PrizeThumbnail
              image={revealResult.image}
              name={revealResult.prizeName}
              rarity={revealResult.rarity}
              size="2xl"
              frameless
              className="h-44 w-44 sm:h-56 sm:w-56 xl:h-64 xl:w-64"
            />
          </div>

          <RarityBadge
            rarity={revealResult.rarity}
            className="mb-1.5 [text-shadow:0_1px_6px_rgba(0,0,0,0.9)]"
          />

          <h3
            className={`max-w-2xl px-2 font-['Chonburi','Maitree',serif] text-2xl leading-[1.2] font-normal tracking-wide [text-shadow:0_3px_16px_rgba(0,0,0,0.92)] sm:text-3xl xl:text-5xl ${activeRarityMeta.textClass}`}
          >
            {revealResult.prizeName}
          </h3>

          <div className="mt-5 sm:mt-6">
            {isAdmin && (
              <GufengActionButton variant="gold" onClick={onDismissReveal}>
                {stage1Done ? 'Hoàn tất' : 'Lượt tiếp'}
              </GufengActionButton>
            )}
          </div>
        </div>
      ) : (
        /* Trạng thái chờ / đang mở — Rương 3D Song Ngư Hợp Bích (tối ưu 60fps, không lộ màu trước khi phá khe) */
        <Stage1KoiChest
          rarity={drawingRarity}
          canInteract={canClickChest}
          isDrawing={isDrawing}
          onTriggerDraw={onDraw}
          onRevealReady={onChestRevealReady}
          headerSlot={
            nextPlayer ? (
              <div className="relative z-10 mb-0.5 sm:mb-1">
                <p className="text-[11px] font-bold tracking-[0.26em] text-[#e9c27a] uppercase tabular-nums [text-shadow:0_1px_8px_rgba(0,0,0,0.85)] sm:text-xs">
                  LƯỢT {currentTurnLabel}/{totalRollsGranted}
                  {nextPlayerRemRolls > 1 ? ` · CÒN ${nextPlayerRemRolls} LƯỢT` : ''}
                </p>
                <p className="mt-0.5 break-words px-2 font-['Chonburi','Maitree',serif] text-2xl leading-[1.12] font-normal tracking-wide text-[#f7e3b2] [text-shadow:0_4px_18px_rgba(0,0,0,0.92),0_0_24px_rgba(233,194,122,0.3)] sm:text-4xl xl:text-[48px]">
                  {nextPlayer.name}
                </p>
                <LotusDivider className="mt-1 sm:mt-1.5" />
              </div>
            ) : null
          }
          renderControls={({ uiPhase, isHolding, holdProps }) =>
            isAdmin ? (
              <GufengActionButton
                variant="crimson"
                disabled={isDrawing || stage1Done}
                {...holdProps}
                className={isHolding ? 'scale-[0.97] brightness-110' : ''}
              >
                {uiPhase === 'charging'
                  ? 'Thả Tay Phá Ấn'
                  : uiPhase === 'opened'
                    ? 'Bảo Vật Xuất Thế'
                    : isDrawing
                      ? 'Phá Phong Ấn...'
                      : 'Giữ Để Tụ Khí'}
              </GufengActionButton>
            ) : isDrawing ? null : (
              <button
                type="button"
                onClick={onOpenAdminUnlock}
                className="cursor-pointer rounded-full border border-[#e9c27a]/65 bg-[#041b18]/65 px-8 py-2.5 text-xs font-bold tracking-[0.2em] text-[#f7e3b2] uppercase backdrop-blur-md transition hover:border-[#ffe49e] hover:bg-[#082c27]/80"
              >
                Mở khóa BTC
              </button>
            )
          }
        />
      )}
    </div>
  );
}
