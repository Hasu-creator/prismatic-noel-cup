import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import LandingDefs, { TftMarkSvg } from '../components/landing/LandingDefs';
import LanternCanvas from '../components/landing/LanternCanvas';
import { mythicPrizeSequence, prizeCatalog } from '../data/mockData';
import { isFirebaseConfigured } from '../lib/firebase';
import {
  getStorageModeLabel,
  saveTournamentData,
  signInAdmin,
  signOutAdmin,
  subscribeAdminSession,
  subscribeTournamentData,
} from '../services/tournamentService';
import {
  createResetWheelState,
  getBlindBagEligiblePlayers,
  getCurrentMythicPrize,
  getMythicEligiblePlayers,
  resolveBlindBagRoll,
  resolveMythicWheelSpin,
} from '../utils/luckyWheel';

/**
 * Ánh xạ tên phần quà sang hình minh họa hoặc symbol SVG tương ứng.
 */
function getPrizeVisual(prizeName = '') {
  const name = String(prizeName || '');
  if (/kê tay/i.test(name)) {
    return {
      type: 'single',
      images: ['/landing/img/wrist.webp'],
      alt: 'Đồ kê tay TFT Pengu',
    };
  }
  if (/áo thun.*2|set 15/i.test(name)) {
    return {
      type: 'single',
      images: ['/landing/img/tee15.webp'],
      alt: 'Áo thun #2',
    };
  }
  if (/áo thun/i.test(name)) {
    return {
      type: 'single',
      images: ['/landing/img/tee14.webp'],
      alt: 'Áo thun #1',
    };
  }
  if (/code nạp|50k/i.test(name)) {
    return {
      type: 'svg',
      symbolId: '#voucher',
      alt: 'Code nạp TFT 50K',
    };
  }
  if (/vy sisters/i.test(name)) {
    return {
      type: 'svg',
      symbolId: '#voucher-vsj',
      alt: 'Voucher 10% Vy Sisters Japan',
    };
  }
  if (/mây tím/i.test(name) && /pokémon|pokemon/i.test(name)) {
    return {
      type: 'dual',
      images: ['/landing/img/sp-maytim-v2.webp', '/landing/img/pokemon.webp'],
      alt: 'Voucher nước Mây Tím + Pack thẻ Pokémon',
    };
  }
  if (/pokémon|pokemon/i.test(name)) {
    return {
      type: 'single',
      images: ['/landing/img/pokemon.webp'],
      alt: 'Pack thẻ Pokémon',
    };
  }
  if (/mây tím/i.test(name)) {
    return {
      type: 'single',
      images: ['/landing/img/sp-maytim-v2.webp'],
      alt: 'Voucher nước Mây Tím',
    };
  }
  return {
    type: 'single',
    images: ['/landing/img/pass.webp'],
    alt: name || 'Phần thưởng',
  };
}

function PrizeThumbnail({ prizeName, size = 'md' }) {
  const visual = getPrizeVisual(prizeName);
  const boxClass =
    size === 'sm'
      ? 'h-9 w-9 rounded-lg'
      : size === 'lg'
        ? 'h-20 w-20 rounded-2xl'
        : size === 'xl'
          ? 'h-24 w-24 rounded-2xl'
          : 'h-12 w-12 rounded-xl';

  if (visual.type === 'svg') {
    return (
      <div className={`flex shrink-0 items-center justify-center overflow-hidden border border-[#e9c27a]/30 bg-[#0a2420]/80 p-1 ${boxClass}`}>
        <svg viewBox="0 0 300 190" className="h-full w-full" aria-label={visual.alt}>
          <use href={visual.symbolId} />
        </svg>
      </div>
    );
  }

  if (visual.type === 'dual') {
    return (
      <div className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-[#e9c27a]/30 bg-[#0a2420]/80 p-1 ${boxClass}`}>
        <img
          src={visual.images[0]}
          alt="Mây Tím"
          className="h-full w-1/2 object-contain pr-0.5"
        />
        <img
          src={visual.images[1]}
          alt="Pokémon"
          className="h-full w-1/2 object-contain pl-0.5"
        />
      </div>
    );
  }

  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden border border-[#e9c27a]/30 bg-[#0a2420]/80 p-1 ${boxClass}`}>
      <img
        src={visual.images[0]}
        alt={visual.alt}
        className="h-full w-full object-contain"
      />
    </div>
  );
}

function GoldHairlineDivider({ className = '' }) {
  return (
    <div className={`flex items-center justify-center gap-2 ${className}`}>
      <i className="h-px flex-1 bg-gradient-to-r from-transparent to-[#e9c27a]/80" />
      <b className="h-1.5 w-1.5 rotate-45 bg-[#e9c27a] shadow-[0_0_8px_rgba(255,200,110,0.7)]" />
      <i className="h-px flex-1 bg-gradient-to-l from-transparent to-[#e9c27a]/80" />
    </div>
  );
}

function GufengCtaButton({
  label,
  onClick,
  disabled = false,
  widthClass = 'w-[280px] sm:w-[320px]',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`group relative block h-[58px] max-w-full cursor-pointer border-0 bg-transparent p-0 transition duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55 ${widthClass}`}
      style={{
        filter: 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.42))',
      }}
    >
      <svg
        viewBox="0 0 320 60"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
      >
        <path
          d="M19 5 H301 A12 12 0 0 0 313 17 L318 30.0 L313 43 A12 12 0 0 0 301 55 H19 A12 12 0 0 0 7 43 L2 30.0 L7 17 A12 12 0 0 0 19 5 Z"
          fill="url(#pr)"
        />
        <path
          d="M19 5 H301 A12 12 0 0 0 313 17 L318 30.0 L313 43 A12 12 0 0 0 301 55 H19 A12 12 0 0 0 7 43 L2 30.0 L7 17 A12 12 0 0 0 19 5 Z"
          fill="none"
          stroke="#4a2606"
          strokeWidth="5"
        />
        <path
          d="M19 5 H301 A12 12 0 0 0 313 17 L318 30.0 L313 43 A12 12 0 0 0 301 55 H19 A12 12 0 0 0 7 43 L2 30.0 L7 17 A12 12 0 0 0 19 5 Z"
          fill="none"
          stroke="url(#cg)"
          strokeWidth="3.2"
        />
        <path
          d="M21 10 H299 A8 8 0 0 0 307 18 L310 30.0 L307 42 A8 8 0 0 0 299 50 H21 A8 8 0 0 0 13 42 L10 30.0 L13 18 A8 8 0 0 0 21 10 Z"
          fill="none"
          stroke="#f6d27a"
          strokeOpacity=".5"
          strokeWidth=".9"
        />
        <g transform="translate(22 30.0) rotate(45)">
          <rect
            x="-4"
            y="-4"
            width="8"
            height="8"
            fill="#a3271b"
            stroke="url(#cg)"
            strokeWidth="1.6"
          />
          <rect x="-1.8" y="-1.8" width="3.6" height="3.6" fill="#f6d27a" />
        </g>
        <g transform="translate(298 30.0) rotate(45)">
          <rect
            x="-4"
            y="-4"
            width="8"
            height="8"
            fill="#a3271b"
            stroke="url(#cg)"
            strokeWidth="1.6"
          />
          <rect x="-1.8" y="-1.8" width="3.6" height="3.6" fill="#f6d27a" />
        </g>
      </svg>
      <span className="relative grid h-full place-items-center pl-[0.22em] text-[15px] font-extrabold tracking-[0.22em] text-[#ffe9b0] [text-shadow:0_1px_0_rgba(70,10,0,0.6)]">
        {label}
      </span>
    </button>
  );
}

/**
 * Tạo tọa độ đường cong SVG cho 1 múi vòng quay tính từ vị trí 12 giờ (-90 độ).
 */
function buildSlicePath(cx, cy, radius, startDeg, endDeg) {
  const startRad = ((startDeg - 90) * Math.PI) / 180;
  const endRad = ((endDeg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(startRad);
  const y1 = cy + radius * Math.sin(startRad);
  const x2 = cx + radius * Math.cos(endRad);
  const y2 = cy + radius * Math.sin(endRad);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

/**
 * Âm thanh Web Audio API nhẹ (không phụ thuộc file ngoài).
 */
function playSoundTick(audioCtxRef, freq = 620, duration = 0.045, gainVal = 0.06) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Bỏ qua nếu trình duyệt chặn autoplay audio
  }
}

function playFanfareChord(audioCtxRef, isJackpot = false) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const notes = isJackpot
      ? [523.25, 659.25, 783.99, 1046.5]
      : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.08;
      osc.type = isJackpot ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  } catch {
    // Bỏ qua lỗi audio
  }
}

export default function LuckyWheel() {
  const [tournament, setTournament] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);

  // Giai đoạn 1: Túi Mù (Roll 1x)
  const [selectedPlayerId, setSelectedPlayerId] = useState(null);
  const [isRollingChest, setIsRollingChest] = useState(false);
  const [chestResult, setChestResult] = useState(null);

  // Giai đoạn 2: Vòng Xoay Thần Thoại (Đếm ngược 3 món giá trị nhất)
  const [isSpinning, setIsSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [wheelSnapshotPlayers, setWheelSnapshotPlayers] = useState(null);
  const [mythicWinnerBanner, setMythicWinnerBanner] = useState(null);
  const [stage2HoldWinner, setStage2HoldWinner] = useState(null);

  // Modal mở khóa BTC & âm thanh
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [actionError, setActionError] = useState('');

  const audioCtxRef = useRef(null);
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const rafRef = useRef(null);
  const timersRef = useRef([]);

  const registerTimer = useCallback((id) => {
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    const unsubData = subscribeTournamentData((data) => {
      setTournament(data);
    });
    const unsubAuth = subscribeAdminSession((loggedIn) => {
      setIsAdmin(loggedIn);
    });
    return () => {
      unsubData();
      unsubAuth();
      clearAllTimers();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [clearAllTimers]);

  // Canvas pháo hoa nhẹ trên sân khấu
  const launchFireworks = useCallback((burstCount = 3) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width || window.innerWidth;
    canvas.height = rect.height || window.innerHeight;

    const palette = ['#e9c27a', '#fbefd2', '#fff6dd', '#d9452b', '#f5b942'];

    for (let b = 0; b < burstCount; b += 1) {
      const originX = canvas.width * (0.25 + Math.random() * 0.5);
      const originY = canvas.height * (0.22 + Math.random() * 0.32);
      const count = burstCount > 2 ? 42 : 24;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
        const speed = 2.2 + Math.random() * 5.2;
        particlesRef.current.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          radius: 2 + Math.random() * 2.8,
          color: palette[Math.floor(Math.random() * palette.length)],
          alpha: 1,
          decay: 0.014 + Math.random() * 0.012,
        });
      }
    }

    if (rafRef.current) return;
    const step = () => {
      const c = canvasRef.current;
      if (!c) {
        rafRef.current = null;
        return;
      }
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);

      particlesRef.current = particlesRef.current.filter((p) => p.alpha > 0.02);
      particlesRef.current.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.11;
        p.vx *= 0.985;
        p.alpha -= p.decay;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      if (particlesRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, c.width, c.height);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  const players = tournament?.players ?? [];
  const wheelState = tournament?.wheelState ?? {};
  const activeStage = wheelState.stage || 'blind_bag';

  const blindBagHistory = Array.isArray(wheelState.blindBagHistory)
    ? wheelState.blindBagHistory
    : [];
  const mythicHistory = Array.isArray(wheelState.mythicHistory)
    ? wheelState.mythicHistory
    : [];

  const blindBagEligible = useMemo(
    () => getBlindBagEligiblePlayers(players, wheelState),
    [players, wheelState]
  );
  const mythicEligible = useMemo(
    () => getMythicEligiblePlayers(players, wheelState),
    [players, wheelState]
  );
  const currentMythicPrize = useMemo(
    () => getCurrentMythicPrize(wheelState),
    [wheelState]
  );

  // Tự động chọn người tiếp theo chưa mở Túi Mù
  useEffect(() => {
    if (isRollingChest) return;
    if (blindBagEligible.length === 0) {
      if (selectedPlayerId !== null) setSelectedPlayerId(null);
      return;
    }
    const stillValid = blindBagEligible.some(
      (p) => String(p.id) === String(selectedPlayerId)
    );
    if (!stillValid) {
      setSelectedPlayerId(blindBagEligible[0].id);
    }
  }, [blindBagEligible, selectedPlayerId, isRollingChest]);

  const activeWheelPlayers =
    isSpinning || stage2HoldWinner
      ? wheelSnapshotPlayers ?? mythicEligible
      : mythicEligible;

  // Thống kê số lượng quà còn lại công khai (15 món)
  const remainingTotalPrizes = Math.max(
    0,
    15 - (blindBagHistory.length + mythicHistory.length)
  );
  const catalogRemainingMap = useMemo(() => {
    const wristUsed = mythicHistory.filter((h) => /kê tay/i.test(h.prize)).length;
    const tshirtUsed = mythicHistory.filter((h) => /áo thun/i.test(h.prize)).length;
    const mayTimUsed = blindBagHistory.filter((h) => /mây tím/i.test(h.prize)).length;
    const pokemonUsed = blindBagHistory.filter((h) =>
      /pokémon|pokemon/i.test(h.prize)
    ).length;
    const codeTftUsed = blindBagHistory.filter((h) =>
      /code nạp|50k/i.test(h.prize)
    ).length;
    const vsjUsed = blindBagHistory.filter((h) =>
      /vy sisters/i.test(h.prize)
    ).length;

    return {
      'wrist-rest': Math.max(0, 1 - wristUsed),
      tshirt: Math.max(0, 2 - tshirtUsed),
      'voucher-maytim': Math.max(0, 4 - mayTimUsed),
      'pokemon-pack': Math.max(0, 3 - pokemonUsed),
      'code-tft': Math.max(0, 2 - codeTftUsed),
      'voucher-vsj': Math.max(0, 3 - vsjUsed),
    };
  }, [blindBagHistory, mythicHistory]);

  // Chuyển qua lại giữa Giai đoạn 1 & Giai đoạn 2 (BTC)
  const handleSwitchStage = async (nextStage) => {
    if (!isAdmin || !tournament || isSpinning || isRollingChest) return;
    setActionError('');
    setStage2HoldWinner(null);
    setWheelSnapshotPlayers(null);
    try {
      await saveTournamentData({
        ...tournament,
        wheelState: {
          ...tournament.wheelState,
          stage: nextStage,
        },
      });
    } catch (err) {
      setActionError(err?.message || 'Không thể chuyển giai đoạn.');
    }
  };

  // Giai đoạn 1: Bấm "Roll 1x" mở rương Túi Mù
  const handleBlindBagRoll = () => {
    if (!isAdmin || !tournament || isRollingChest || isSpinning) return;
    if (blindBagEligible.length === 0) return;

    setActionError('');
    setChestResult(null);
    setIsRollingChest(true);

    const rollResult = resolveBlindBagRoll(
      tournament.players,
      tournament.wheelState,
      selectedPlayerId
    );

    if (soundEnabled) {
      [120, 280, 460, 660, 880, 1100].forEach((ms, idx) => {
        registerTimer(
          setTimeout(() => {
            playSoundTick(audioCtxRef, 420 + idx * 65, 0.05, 0.055);
          }, ms)
        );
      });
    }

    registerTimer(
      setTimeout(async () => {
        try {
          if (soundEnabled) {
            playFanfareChord(audioCtxRef, false);
          }
          launchFireworks(2);

          await saveTournamentData({
            ...tournament,
            players: rollResult.players,
            wheelState: rollResult.wheelState,
          });
          setChestResult(rollResult.winner);
        } catch (err) {
          setActionError(err?.message || 'Không thể lưu kết quả mở rương.');
        } finally {
          setIsRollingChest(false);
        }
      }, 1350)
    );
  };

  // Giai đoạn 2: Quay Vòng Xoay Khổng Lồ (đếm ngược 3 món giá trị nhất)
  const handleMythicSpin = () => {
    if (
      !isAdmin ||
      !tournament ||
      isSpinning ||
      isRollingChest ||
      stage2HoldWinner ||
      !currentMythicPrize
    ) {
      return;
    }
    if (mythicEligible.length === 0) return;

    setActionError('');
    setMythicWinnerBanner(null);

    const snapshot = [...mythicEligible];
    setWheelSnapshotPlayers(snapshot);
    setIsSpinning(true);

    const result = resolveMythicWheelSpin(
      tournament.players,
      tournament.wheelState
    );
    const winnerEntry = result.winner;
    const winnerIndex = Math.max(
      0,
      snapshot.findIndex((p) => p.id === winnerEntry?.playerId)
    );

    const sliceAngle = 360 / snapshot.length;
    const centerAngle = (winnerIndex + 0.5) * sliceAngle;
    const jitter = (Math.random() - 0.5) * sliceAngle * 0.45;
    const targetMod = (((90 - centerAngle + jitter) % 360) + 360) % 360;
    const currentMod = ((wheelRotation % 360) + 360) % 360;
    const nextRotation =
      wheelRotation + ((targetMod - currentMod + 360) % 360) + 360 * 7;

    setWheelRotation(nextRotation);

    if (soundEnabled) {
      const tickOffsets = [
        150, 280, 420, 580, 760, 960, 1180, 1430, 1710, 2030, 2400, 2820, 3300,
        3850, 4420,
      ];
      tickOffsets.forEach((ms, idx) => {
        registerTimer(
          setTimeout(() => {
            playSoundTick(audioCtxRef, 680 - idx * 14, 0.04, 0.05);
          }, ms)
        );
      });
    }

    registerTimer(
      setTimeout(async () => {
        try {
          const isJackpot = winnerEntry?.rank === 1;
          if (soundEnabled) {
            playFanfareChord(audioCtxRef, isJackpot || winnerEntry?.rank === 2);
          }
          launchFireworks(isJackpot ? 6 : 3);
          if (isJackpot) {
            registerTimer(setTimeout(() => launchFireworks(4), 450));
          }

          await saveTournamentData({
            ...tournament,
            players: result.players,
            wheelState: result.wheelState,
          });

          if (result.finished) {
            setStage2HoldWinner(winnerEntry);
            registerTimer(
              setTimeout(() => {
                setStage2HoldWinner(null);
                setWheelSnapshotPlayers(null);
              }, 3600)
            );
          } else {
            setMythicWinnerBanner(winnerEntry);
            setWheelSnapshotPlayers(null);
          }
        } catch (err) {
          setActionError(err?.message || 'Không thể lưu kết quả vòng quay.');
          setWheelSnapshotPlayers(null);
        } finally {
          setIsSpinning(false);
        }
      }, 4850)
    );
  };

  // Reset toàn bộ Gacha (BTC only)
  const handleResetWheel = async () => {
    if (!isAdmin || !tournament || isSpinning || isRollingChest) return;
    if (
      !window.confirm(
        'Xác nhận Reset toàn bộ Gacha (Giai đoạn 1 Túi Mù & Giai đoạn 2 Thần Thoại)? Lịch sử quay hiện tại sẽ bị xóa về mặc định.'
      )
    ) {
      return;
    }

    clearAllTimers();
    setActionError('');
    setChestResult(null);
    setMythicWinnerBanner(null);
    setStage2HoldWinner(null);
    setWheelSnapshotPlayers(null);

    try {
      const resetPlayers = tournament.players.map((p) => ({
        ...p,
        spinLeft: 1,
      }));
      await saveTournamentData({
        ...tournament,
        players: resetPlayers,
        wheelState: createResetWheelState(),
      });
    } catch (err) {
      setActionError(err?.message || 'Không thể reset vòng quay.');
    }
  };

  const handleUnlockAdmin = async (event) => {
    event.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      await signInAdmin(pinInput);
      setIsAdmin(true);
      setPinInput('');
      setShowAuthModal(false);
    } catch (err) {
      setAuthError(err?.message || 'Xác thực BTC thất bại.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLockAdmin = async () => {
    await signOutAdmin();
    setIsAdmin(false);
  };

  const reversedBlindHistory = useMemo(
    () => [...blindBagHistory].reverse(),
    [blindBagHistory]
  );
  const sortedMythicHistory = useMemo(
    () => [...mythicHistory].sort((a, b) => a.rank - b.rank),
    [mythicHistory]
  );
  const sliceCount = Math.max(1, activeWheelPlayers.length);
  const sliceAngle = 360 / sliceCount;
  const storageMode = getStorageModeLabel();

  return (
    <section
      className="relative h-dvh overflow-hidden px-4 py-3 sm:px-6 sm:py-4 lg:px-6 lg:py-4"
      style={{
        background:
          'linear-gradient(180deg, rgba(9, 33, 30, 0.58) 0%, rgba(9, 33, 30, 0.72) 55%, rgba(7, 24, 21, 0.9) 100%), url(/landing/img/bg-ext.webp) center top / cover no-repeat, #0b2724',
      }}
    >
      <style>{`
        @keyframes jackpotPulse {
          0%, 100% { transform: scale(1.02); }
          50% { transform: scale(1.035); }
        }
        @keyframes chestShake {
          0%, 100% { transform: translate(0, 0) rotate(0deg) scale(1); }
          15% { transform: translate(-4px, -2px) rotate(-3deg) scale(1.04); }
          30% { transform: translate(4px, 2px) rotate(3deg) scale(1.06); }
          45% { transform: translate(-5px, 1px) rotate(-4deg) scale(1.08); }
          60% { transform: translate(5px, -2px) rotate(4deg) scale(1.1); }
          75% { transform: translate(-3px, 2px) rotate(-2deg) scale(1.08); }
          90% { transform: translate(2px, -1px) rotate(1.5deg) scale(1.04); }
        }
        .animate-jackpot-glow {
          box-shadow: 0 0 32px rgba(255, 214, 130, 0.58), inset 0 0 22px rgba(217, 69, 43, 0.22);
          animation: jackpotPulse 1.8s ease-in-out infinite;
        }
        .animate-chest-shake {
          animation: chestShake 0.45s ease-in-out infinite;
        }
      `}</style>

      <LandingDefs />
      <LanternCanvas count={4} paused={isSpinning || isRollingChest} opacity={0.45} />

      {/* Canvas Pháo Hoa Overlay */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-40 h-full w-full"
      />

      <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col">
        {/* ================= MOBILE READ-ONLY VIEW (< lg) ================= */}
        <div className="tyhb-hide-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto lg:hidden">
          <div className="rounded-[24px] border border-[#e9c27a]/35 bg-gradient-to-b from-[#103631]/95 to-[#09211e]/95 p-5 text-center shadow-[0_18px_40px_rgba(0,0,0,0.32)]">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e9c27a]/40 bg-[#d9452b]/20 px-3 py-1 text-[10.5px] font-bold tracking-[0.16em] text-[#ffe9b0] uppercase">
              Thịnh Yến Hợp Bích · Live Feed
            </span>
            <h1 className="mt-3 font-['Display',serif] text-2xl font-bold text-[#fbefd2]">
              Vòng Quay Đang Chiếu Trên Màn Hình Lớn
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-white/70">
              Để đảm bảo đồng bộ không khí trực tiếp và không bị lệch độ trễ mạng, sân khấu Túi Mù &amp; Vòng Xoay Thần Thoại chỉ hiển thị trên màn hình chung (iMac / Stream). Điện thoại hiển thị lịch sử trúng giải theo thời gian thực.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <Link
                to="/bang-diem"
                className="inline-flex items-center justify-center rounded-full border border-[#ffe29b]/70 bg-gradient-to-b from-[#f1ca78] to-[#b57a29] px-5 py-2 text-xs font-bold tracking-[0.12em] text-[#1c1208] uppercase shadow-[0_6px_16px_rgba(0,0,0,0.35)]"
              >
                Xem Bảng Điểm
              </Link>
              <Link
                to="/"
                className="inline-flex items-center justify-center rounded-full border border-[#e9c27a]/35 bg-black/25 px-4 py-2 text-xs font-semibold tracking-[0.08em] text-[#fbefd2] uppercase"
              >
                Trang Chủ
              </Link>
            </div>
          </div>

          {/* Kết quả Top 3 Thần Thoại trên Mobile */}
          <div className="rounded-[24px] border border-[#e9c27a]/30 bg-gradient-to-b from-[#103631]/92 to-[#09211e]/92 p-5">
            <div className="flex items-center justify-between border-b border-[#e9c27a]/20 pb-3">
              <div>
                <p className="text-[10.5px] font-bold tracking-[0.18em] text-[#e9c27a] uppercase">
                  Giai Đoạn 2
                </p>
                <h2 className="mt-0.5 font-['Display',serif] text-lg font-bold text-[#fbefd2]">
                  Bảng Vàng Top 3 Thần Thoại
                </h2>
              </div>
              <span className="font-['Display',serif] text-sm font-bold text-[#ffe9b0] tabular-nums">
                {mythicHistory.length} / 3
              </span>
            </div>

            {sortedMythicHistory.length === 0 ? (
              <p className="mt-4 text-center text-xs text-white/60">
                Đang chờ công bố 3 giải lớn nhất (Áo thun Set 14, Áo thun Set 15, Đồ kê tay Pengu).
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {sortedMythicHistory.map((item) => (
                  <div
                    key={`m-mythic-${item.rank}-${item.playerId}`}
                    className={`flex items-center gap-3 rounded-2xl border p-3 ${
                      item.rank === 1
                        ? 'border-[#ffe29b]/70 bg-gradient-to-r from-[#d9452b]/28 to-[#164a42]/80'
                        : 'border-[#e9c27a]/30 bg-black/25'
                    }`}
                  >
                    <PrizeThumbnail prizeName={item.prize} size="md" />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded-full border border-[#e9c27a]/40 bg-black/30 px-2 py-0.5 text-[9.5px] font-bold tracking-[0.12em] text-[#ffe9b0] uppercase">
                        {item.badge}
                      </span>
                      <p className="mt-1 truncate text-sm font-bold text-[#fbefd2]">
                        {item.playerName}
                        <span className="ml-1.5 text-xs font-normal text-white/55">
                          ({item.teamName})
                        </span>
                      </p>
                      <p className="truncate text-xs font-medium text-[#e9c27a]">
                        {item.prize}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lịch sử Túi Mù Pool 1 trên Mobile */}
          <div className="rounded-[24px] border border-[#e9c27a]/25 bg-gradient-to-b from-[#103631]/92 to-[#09211e]/92 p-5">
            <div className="flex items-center justify-between border-b border-[#e9c27a]/20 pb-3">
              <div>
                <p className="text-[10.5px] font-bold tracking-[0.18em] text-[#e9c27a] uppercase">
                  Giai Đoạn 1 · Túi Mù
                </p>
                <h2 className="mt-0.5 font-['Display',serif] text-lg font-bold text-[#fbefd2]">
                  Danh sách nhận quà ({blindBagHistory.length}/12)
                </h2>
              </div>
            </div>

            {reversedBlindHistory.length === 0 ? (
              <p className="mt-4 text-center text-xs text-white/60">
                Chưa có tuyển thủ nào mở Túi Mù Pool 1.
              </p>
            ) : (
              <div className="mt-3 max-h-[380px] space-y-2 overflow-y-auto pr-1">
                {reversedBlindHistory.map((item) => (
                  <div
                    key={`m-blind-${item.turn}-${item.playerId}`}
                    className="flex items-center gap-3 rounded-xl border border-[#e9c27a]/20 bg-black/25 p-2.5"
                  >
                    <PrizeThumbnail prizeName={item.prize} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-[#fbefd2]">
                        Lượt #{item.turn} · {item.playerName}
                      </p>
                      <p className="truncate text-[11px] font-medium text-[#e9c27a]">
                        {item.prize}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Layout 3 cột Desktop đồng bộ ngôn ngữ Cổ Phong của Landing Page */}
        <div className="hidden min-h-0 flex-1 gap-4 lg:grid lg:grid-cols-[270px_minmax(0,1fr)_270px] xl:grid-cols-[310px_minmax(0,1fr)_300px]">
          {/* ================= CỘT TRÁI: BẢNG LỊCH SỬ ================= */}
          <aside className="order-1 flex min-h-0 flex-col overflow-hidden rounded-[24px] border border-[#e9c27a]/25 bg-gradient-to-b from-[#103631]/92 to-[#09211e]/92 p-4 shadow-[0_18px_40px_rgba(0,0,0,0.28)] xl:p-5">
            <div className="flex items-end justify-between border-b border-[#e9c27a]/20 pb-3">
              <div>
                <p className="text-[10.5px] font-semibold tracking-[0.26em] text-white/60 uppercase">
                  Lịch sử
                </p>
                <h2 className="mt-0.5 bg-gradient-to-b from-[#fff6da] to-[#efc673] bg-clip-text font-['Display',serif] text-lg font-bold tracking-wide text-transparent">
                  Danh sách trúng thưởng
                </h2>
              </div>
              <span className="font-['Display',serif] text-sm font-bold text-[#e9c27a] tabular-nums">
                {blindBagHistory.length + mythicHistory.length} / 15
              </span>
            </div>

            <div className="tyhb-hide-scrollbar mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto">
              {sortedMythicHistory.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-[#e9c27a]/45 bg-gradient-to-b from-[#d9452b]/20 to-black/30 p-2.5">
                  <p className="px-1 text-[10px] font-bold tracking-[0.18em] text-[#ffe9b0] uppercase">
                    Bảng Vàng Thần Thoại ({sortedMythicHistory.length}/3)
                  </p>
                  {sortedMythicHistory.map((item) => {
                    const isJackpot = item.rank === 1;
                    return (
                      <div
                        key={`mythic-${item.rank}-${item.playerId}`}
                        className={`flex items-center gap-2.5 rounded-xl border p-2 ${
                          isJackpot
                            ? 'border-[#ffe29b]/80 bg-gradient-to-r from-[#b52b20]/45 via-[#e9c27a]/15 to-black/35'
                            : 'border-[#e9c27a]/40 bg-black/30'
                        }`}
                      >
                        <PrizeThumbnail prizeName={item.prize} size="sm" />
                        <div className="min-w-0 flex-1">
                          <span className="inline-block text-[9.5px] font-bold tracking-[0.12em] text-[#ffe9b0] uppercase">
                            #{item.rank} · {item.badge}
                          </span>
                          <p className="truncate text-xs font-bold text-[#fffdf7]">
                            {item.playerName}{' '}
                            <span className="font-normal text-white/50">
                              ({item.teamName})
                            </span>
                          </p>
                          <p className="truncate text-[11px] font-medium text-[#f6d27a]">
                            {item.prize}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div>
                <p className="mb-2 px-1 text-[10px] font-bold tracking-[0.16em] text-[#e9c27a]/80 uppercase">
                  Túi Mù Pool 1 · {blindBagHistory.length}/12
                </p>

                {reversedBlindHistory.length === 0 && sortedMythicHistory.length === 0 ? (
                  <div className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border border-[#e9c27a]/15 bg-black/20 p-6 text-center">
                    <p className="text-sm font-semibold text-[#fbefd2]/85">
                      Chưa có lượt nhận quà nào
                    </p>
                    <GoldHairlineDivider className="my-3 w-28" />
                    <p className="text-xs leading-relaxed text-white/55">
                      Tên người chơi và phần quà Túi Mù / Thần Thoại sẽ tự động cập nhật tại đây.
                    </p>
                  </div>
                ) : reversedBlindHistory.length === 0 ? (
                  <div className="rounded-xl border border-[#e9c27a]/15 bg-black/20 p-3 text-center text-xs text-white/55">
                    Chưa có lượt mở Túi Mù Pool 1.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {reversedBlindHistory.map((item) => (
                      <div
                        key={`blind-${item.turn}-${item.playerId}`}
                        className="flex items-center gap-2 rounded-xl border border-[#e9c27a]/18 bg-black/20 p-2 transition"
                      >
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-[#e9c27a]/40 font-['Display',serif] text-xs font-bold text-[#f4d488] tabular-nums">
                          {String(item.turn).padStart(2, '0')}
                        </span>
                        <PrizeThumbnail prizeName={item.prize} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-sm font-bold text-[#fffdf7]">
                              {item.playerName}
                            </p>
                            <span className="shrink-0 truncate text-[10.5px] text-white/45">
                              {item.teamName}
                            </span>
                          </div>
                          <p className="truncate text-xs font-medium text-[#fbefd2]/75">
                            {item.prize}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <p className="mt-3 border-t border-[#e9c27a]/15 pt-2.5 text-[11px] leading-relaxed text-white/55">
              Người chơi có thể dựa vào bảng lịch sử để tự trade quà với nhau sau sự kiện.
            </p>
          </aside>

          {/* ================= KHU VỰC TRUNG TÂM: SÂN KHẤU GACHA ================= */}
          <main className="tyhb-hide-scrollbar order-2 flex min-h-0 flex-col items-center justify-between overflow-hidden rounded-[24px] border border-[#e9c27a]/25 bg-gradient-to-b from-[#103631]/92 to-[#09211e]/92 p-4 shadow-[0_18px_40px_rgba(0,0,0,0.32)] sm:p-5">
            {actionError && (
              <div className="mb-4 w-full rounded-xl border border-[#d9452b]/60 bg-[#7e1810]/35 px-4 py-2.5 text-center text-xs font-medium text-[#ffe9b0]">
                {actionError}
              </div>
            )}

            {/* Thanh chuyển Giai đoạn 1 <-> Giai đoạn 2 (BTC điều khiển / Khán giả xem badge) */}
            <div className="mb-2.5 flex w-full flex-wrap items-center justify-between gap-2 border-b border-[#e9c27a]/18 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rotate-45 bg-[#e9c27a]" />
                <span className="text-[11px] font-bold tracking-[0.2em] text-[#e9c27a] uppercase">
                  {activeStage === 'blind_bag'
                    ? 'Giai Đoạn 1 · Túi Mù'
                    : activeStage === 'mythic_wheel'
                      ? 'Giai Đoạn 2 · Thần Thoại'
                      : 'Chung Kết · Hoàn Tất'}
                </span>
              </div>

              {isAdmin ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isSpinning || isRollingChest}
                    onClick={() => handleSwitchStage('blind_bag')}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold tracking-wide transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      activeStage === 'blind_bag'
                        ? 'border-[#ffe29b]/80 bg-gradient-to-b from-[#f1ca78] to-[#b57a29] text-[#1c1208]'
                        : 'border-[#e9c27a]/30 bg-black/25 text-[#fbefd2]/80 hover:border-[#e9c27a]/65'
                    }`}
                  >
                    Giai đoạn 1 · Túi Mù ({blindBagHistory.length}/12)
                  </button>
                  <button
                    type="button"
                    disabled={isSpinning || isRollingChest}
                    onClick={() => handleSwitchStage('mythic_wheel')}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-bold tracking-wide transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      activeStage !== 'blind_bag'
                        ? 'border-[#ffe29b]/80 bg-gradient-to-b from-[#d9452b] to-[#8a1c12] text-[#fff6da]'
                        : 'border-[#e9c27a]/30 bg-black/25 text-[#fbefd2]/80 hover:border-[#e9c27a]/65'
                    }`}
                  >
                    Giai đoạn 2 · Vòng Xoay Thần Thoại ({mythicHistory.length}/3)
                  </button>
                </div>
              ) : (
                <span className="rounded-full border border-[#e9c27a]/25 bg-black/25 px-3 py-1 text-[10.5px] font-semibold tracking-wider text-white/70 uppercase">
                  Màn hình trình chiếu trực tiếp
                </span>
              )}
            </div>

            {activeStage === 'blind_bag' && !isSpinning && !stage2HoldWinner ? (
              /* ---------- GIAI ĐOẠN 1: TÚI MÙ (BANNER TIÊU CHUẨN · POOL 1) ---------- */
              (() => {
                const selectedPlayer =
                  players.find((p) => String(p.id) === String(selectedPlayerId)) ??
                  blindBagEligible[0] ??
                  null;

                return (
                  <div className="flex w-full flex-1 flex-col items-center justify-between gap-2.5">
                    <div className="text-center">
                      <p className="text-[11px] font-semibold tracking-[0.24em] text-[#e9c27a] uppercase">
                        Giai đoạn 1 · Banner Tiêu Chuẩn
                      </p>
                      <h1 className="mt-1 bg-gradient-to-b from-[#fff6da] to-[#efc673] bg-clip-text font-['Display',serif] text-2xl font-bold tracking-wide text-transparent sm:text-3xl">
                        Vòng Quay Túi Mù
                      </h1>
                      <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5 text-xs font-semibold text-white/75">
                        <span className="tabular-nums text-[#fbefd2]">
                          Còn {blindBagEligible.length}/12 tuyển thủ
                        </span>
                        <i className="h-1 w-1 rotate-45 bg-[#e9c27a]" />
                        <span className="text-[#e9c27a]">
                          100% Có Quà · Pool 1 (Không loại khỏi Giai đoạn 2)
                        </span>
                      </div>
                    </div>

                    {/* Danh sách 12 tuyển thủ chọn lượt Roll 1x */}
                    <div className="w-full max-w-3xl rounded-2xl border border-[#e9c27a]/22 bg-black/22 p-2.5">
                      <div className="mb-2 flex items-center justify-between px-1">
                        <span className="text-[10.5px] font-bold tracking-[0.18em] text-[#e9c27a] uppercase">
                          Chọn tuyển thủ lên bấm Roll 1x
                        </span>
                        <span className="text-[11px] text-white/60 tabular-nums">
                          Đã mở: {blindBagHistory.length} / 12
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                        {players.map((p) => {
                          const rolledEntry = blindBagHistory.find(
                            (h) => String(h.playerId) === String(p.id)
                          );
                          const isSelected =
                            !rolledEntry &&
                            selectedPlayer &&
                            String(selectedPlayer.id) === String(p.id);

                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={!isAdmin || isRollingChest || Boolean(rolledEntry)}
                              title={
                                rolledEntry
                                  ? `Đã trúng: ${rolledEntry.prize}`
                                  : `Chọn ${p.name} (${p.teamName})`
                              }
                              onClick={() => setSelectedPlayerId(p.id)}
                              className={`flex flex-col items-start rounded-xl border px-2.5 py-1.5 text-left transition ${
                                rolledEntry
                                  ? 'cursor-default border-[#e9c27a]/15 bg-black/30 opacity-55'
                                  : isSelected
                                    ? 'cursor-pointer border-[#ffe29b] bg-gradient-to-b from-[#d9452b]/35 to-[#164a42]/90 shadow-[0_0_16px_rgba(233,194,122,0.3)]'
                                    : isAdmin
                                      ? 'cursor-pointer border-[#e9c27a]/28 bg-[#0b2724]/80 hover:border-[#e9c27a]/65'
                                      : 'cursor-default border-[#e9c27a]/20 bg-[#0b2724]/65'
                              }`}
                            >
                              <div className="flex w-full items-center justify-between gap-1">
                                <span className="truncate text-xs font-bold text-[#fffdf7]">
                                  {p.name}
                                </span>
                                {rolledEntry && (
                                  <span className="shrink-0 rounded bg-[#e9c27a]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#ffe9b0] uppercase">
                                    Xong
                                  </span>
                                )}
                              </div>
                              <span className="truncate text-[10.5px] text-[#e9c27a]/75">
                                {rolledEntry ? rolledEntry.prize : p.teamName}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Rương Báu Cổ Phong TFT trung tâm */}
                    <div className="relative flex w-full max-w-2xl flex-col items-center justify-center rounded-[24px] border border-[#e9c27a]/35 bg-gradient-to-b from-[#13403b]/80 via-[#0d2d29]/90 to-[#071b18]/95 px-5 py-4 text-center shadow-[0_18px_40px_rgba(0,0,0,0.4)]">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-2.5 rounded-[18px] border border-[#e9c27a]/20"
                      />

                      {chestResult && !isRollingChest ? (
                        <div className="relative z-10 flex w-full flex-col items-center">
                          <span className="rounded-full border border-[#ffe29b]/60 bg-[#d9452b]/30 px-3.5 py-1 text-[10.5px] font-bold tracking-[0.16em] text-[#ffe9b0] uppercase">
                            Mở Rương Thành Công · Lượt #{chestResult.turn}
                          </span>
                          <div className="mt-4 flex flex-col items-center gap-3 sm:flex-row sm:text-left">
                            <PrizeThumbnail prizeName={chestResult.prize} size="xl" />
                            <div>
                              <p className="text-xs font-semibold tracking-wider text-[#e9c27a] uppercase">
                                {chestResult.playerName} · {chestResult.teamName}
                              </p>
                              <h3 className="mt-1 font-['Display',serif] text-xl font-bold text-[#fff6dd] sm:text-2xl">
                                {chestResult.prize}
                              </h3>
                              <p className="mt-1 text-xs text-white/65">
                                Quà đã được ghi vào Bảng Lịch Sử và bảo toàn suất quay Vòng Xoay Thần Thoại!
                              </p>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="relative z-10 flex flex-col items-center">
                          <div
                            className={`relative flex h-32 w-32 items-center justify-center rounded-[28px] border-2 border-[#e9c27a]/75 bg-gradient-to-b from-[#b52b20] via-[#7e1810] to-[#3f0c08] shadow-[0_0_34px_rgba(233,194,122,0.35)] ${
                              isRollingChest ? 'animate-chest-shake' : ''
                            }`}
                          >
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-2 rounded-[20px] border border-[#ffe29b]/45"
                            />
                            <TftMarkSvg className="h-14 w-14 drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]" />
                          </div>

                          <p className="mt-4 text-xs font-semibold tracking-[0.18em] text-[#e9c27a] uppercase">
                            {isRollingChest
                              ? 'Đang khai mở Rương Túi Mù...'
                              : selectedPlayer
                                ? `Sẵn sàng mở rương cho: ${selectedPlayer.name} (${selectedPlayer.teamName})`
                                : 'Tất cả 12 tuyển thủ đã hoàn tất mở rương'}
                          </p>
                          <p className="mt-1 text-xs text-white/60">
                            Kho quà Pool 1: Voucher Mây Tím, Pack Pokémon, Code TFT 50K, Voucher Vy Sisters Japan
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Nút hành động Giai đoạn 1 */}
                    <div className="flex flex-col items-center gap-2 pb-1">
                      {blindBagEligible.length === 0 ? (
                        <div className="flex flex-col items-center gap-3 text-center">
                          <p className="text-sm font-bold text-[#ffe9b0]">
                            12/12 tuyển thủ đã nhận quà Túi Mù!
                          </p>
                          {isAdmin ? (
                            <GufengCtaButton
                              label="VÀO GIAI ĐOẠN 2 · THẦN THOẠI"
                              widthClass="w-[320px]"
                              onClick={() => handleSwitchStage('mythic_wheel')}
                            />
                          ) : (
                            <span className="rounded-xl border border-[#e9c27a]/25 bg-black/25 px-4 py-2 text-xs text-[#fbefd2]/80">
                              Chuẩn bị bước vào Giai đoạn 2: Vòng Xoay Thần Thoại Top 3
                            </span>
                          )}
                        </div>
                      ) : isAdmin ? (
                        <GufengCtaButton
                          label={isRollingChest ? 'ĐANG MỞ RƯƠNG...' : 'ROLL 1X'}
                          disabled={isRollingChest}
                          onClick={handleBlindBagRoll}
                        />
                      ) : (
                        <div className="rounded-xl border border-[#e9c27a]/25 bg-black/20 px-4 py-2 text-xs font-medium text-[#fbefd2]/75">
                          Màn hình chung · Ban Tổ Chức bấm Roll 1x
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : activeStage === 'mythic_wheel' || isSpinning || stage2HoldWinner ? (
              /* ---------- GIAI ĐOẠN 2: VÒNG XOAY THẦN THOẠI (ĐẾM NGƯỢC TOP 3) ---------- */
              (() => {
                const stage2BannerPrize =
                  stage2HoldWinner?.prize ||
                  currentMythicPrize?.name ||
                  'Đồ kê tay TFT Pengu (Giải Độc Đắc)';
                const stage2BannerBadge =
                  stage2HoldWinner?.badge ||
                  currentMythicPrize?.badge ||
                  'BANNER THẦN THOẠI';

                return (
                  <div className="flex w-full flex-1 flex-col items-center justify-between">
                    {/* Tiến trình đếm ngược 3 món Thần Thoại */}
                    <div className="mb-2 grid w-full max-w-2xl grid-cols-3 gap-2">
                      {mythicPrizeSequence.map((item) => {
                        const wonEntry = mythicHistory.find((h) => h.rank === item.rank);
                        const isCurrent =
                          !wonEntry && currentMythicPrize?.rank === item.rank;
                        return (
                          <div
                            key={item.id}
                            className={`flex flex-col rounded-xl border px-2.5 py-1.5 transition ${
                              wonEntry
                                ? 'border-[#e9c27a]/45 bg-black/30 opacity-80'
                                : isCurrent
                                  ? 'border-[#ffe29b]/85 bg-gradient-to-b from-[#d9452b]/35 to-[#164a42]/90 shadow-[0_0_18px_rgba(233,194,122,0.28)]'
                                  : 'border-[#e9c27a]/18 bg-black/20 opacity-60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[9.5px] font-bold tracking-wider text-[#ffe9b0] uppercase">
                                #{item.rank}
                              </span>
                              <span className="text-[9.5px] font-bold uppercase text-[#e9c27a]">
                                {wonEntry
                                  ? `Đã trao · ${wonEntry.playerName}`
                                  : isCurrent
                                    ? 'ĐANG QUAY'
                                    : 'Sắp tới'}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] font-bold text-[#fffdf7]">
                              {item.name}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    {/* Dòng metadata */}
                    <div className="mb-2 flex flex-wrap items-center justify-center gap-2.5 text-xs font-semibold tracking-wide text-white/75">
                      <span className="font-bold text-[#ffe6a6] uppercase">
                        Giai đoạn 2 · Banner Thần Thoại
                      </span>
                      <i className="h-1 w-1 rotate-45 bg-[#e9c27a]" />
                      <span className="tabular-nums">
                        Còn {activeWheelPlayers.length} tuyển thủ
                      </span>
                      <i className="h-1 w-1 rotate-45 bg-[#e9c27a]" />
                      <span className="text-[#e9c27a] tabular-nums">
                        {(100 / Math.max(1, activeWheelPlayers.length)).toFixed(2)}% / người
                      </span>
                    </div>

                    {/* Bảng hiển thị phần quà đang quay + ảnh minh họa */}
                    <div className="mb-2 flex w-full max-w-2xl items-center gap-3 rounded-2xl border border-[#e9c27a]/35 bg-black/25 px-3.5 py-2">
                      <PrizeThumbnail prizeName={stage2BannerPrize} size="md" />
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <div className="text-[10.5px] font-semibold tracking-[0.22em] text-[#e9c27a] uppercase">
                          Đang tranh giải · {stage2BannerBadge}
                        </div>
                        <p
                          className="truncate text-base font-bold text-[#fff6dd] sm:text-lg"
                          title={stage2BannerPrize}
                        >
                          {stage2BannerPrize}
                        </p>
                      </div>
                    </div>

                    {/* Vòng xoay Cá Koi & Hoa Sen (nội dung bên trong to rõ ràng) + Kim chỉ 3 giờ */}
                    <div className="relative flex items-center justify-center py-1">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute h-[min(440px,48dvh)] w-[min(440px,48dvh)] rounded-full bg-[radial-gradient(circle,rgba(255,214,130,0.22)_0%,rgba(217,69,43,0.12)_42%,transparent_70%)] lg:h-[min(560px,56dvh)] lg:w-[min(560px,56dvh)] xl:h-[min(620px,58dvh)] xl:w-[min(620px,58dvh)]"
                      />

                      <div className="relative h-[min(420px,45dvh)] w-[min(420px,45dvh)] lg:h-[min(520px,52dvh)] lg:w-[min(520px,52dvh)] xl:h-[min(580px,54dvh)] xl:w-[min(580px,54dvh)]">
                        {/* Đĩa thiên cầu xoay đồng tâm (78.5% ăn nhẹ dưới mép trong 76.98% của wheel-rim.webp) */}
                        <div
                          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full"
                          style={{
                            width: '78.5%',
                            height: '78.5%',
                            willChange: isSpinning ? 'transform' : 'auto',
                            transform: `rotate(${wheelRotation}deg) translateZ(0)`,
                            transition: isSpinning
                              ? 'transform 4.8s cubic-bezier(0.12, 0.85, 0.18, 1)'
                              : 'transform 0.4s ease-out',
                          }}
                        >
                          <svg viewBox="0 0 500 500" className="h-full w-full">
                            <defs>
                              <clipPath id="wheelDiscClip">
                                <circle cx="250" cy="250" r="248" />
                              </clipPath>

                              <radialGradient
                                id="celestialDiscBg"
                                cx="50%"
                                cy="50%"
                                r="52%"
                              >
                                <stop offset="0%" stopColor="#1e5a50" />
                                <stop offset="56%" stopColor="#13443d" />
                                <stop offset="100%" stopColor="#09211e" />
                              </radialGradient>

                              <radialGradient
                                id="wheelInnerShadow"
                                cx="50%"
                                cy="50%"
                                r="50%"
                              >
                                <stop offset="72%" stopColor="rgba(0,0,0,0)" />
                                <stop offset="100%" stopColor="rgba(0,0,0,0.45)" />
                              </radialGradient>
                            </defs>

                            <circle
                              cx="250"
                              cy="250"
                              r="248"
                              fill="url(#celestialDiscBg)"
                            />

                            <image
                              href="/landing/img/bg-card.webp"
                              x="0"
                              y="0"
                              width="500"
                              height="500"
                              preserveAspectRatio="xMidYMid slice"
                              clipPath="url(#wheelDiscClip)"
                              opacity="0.22"
                              pointerEvents="none"
                            />

                            {activeWheelPlayers.map((player, index) => {
                              const startDeg = index * sliceAngle;
                              const endDeg = (index + 1) * sliceAngle;
                              const isEven = index % 2 === 0;
                              const fillTint =
                                sliceCount > 1 &&
                                sliceCount % 2 === 1 &&
                                index === sliceCount - 1
                                  ? 'rgba(233, 194, 122, 0.03)'
                                  : isEven
                                    ? 'rgba(255, 241, 196, 0.055)'
                                    : 'rgba(7, 24, 21, 0.16)';

                              return (
                                <path
                                  key={`slice-${player.id}`}
                                  d={buildSlicePath(250, 250, 248, startDeg, endDeg)}
                                  fill={fillTint}
                                  stroke="#e9c27a"
                                  strokeOpacity="0.42"
                                  strokeWidth="1"
                                />
                              );
                            })}

                            <circle
                              cx="250"
                              cy="250"
                              r="148"
                              fill="none"
                              stroke="#fbefd2"
                              strokeOpacity="0.14"
                              strokeWidth="0.9"
                              pointerEvents="none"
                            />

                            <circle
                              cx="250"
                              cy="250"
                              r="248"
                              fill="url(#wheelInnerShadow)"
                              pointerEvents="none"
                            />

                            {activeWheelPlayers.map((player, index) => {
                              const midDeg = index * sliceAngle + sliceAngle / 2;
                              const textFontSize =
                                sliceCount >= 10
                                  ? 19
                                  : sliceCount >= 7
                                    ? 21
                                    : sliceCount >= 5
                                      ? 23
                                      : 25;

                              return (
                                <g
                                  key={`label-${player.id}`}
                                  transform={`rotate(${midDeg - 90} 250 250)`}
                                >
                                  <rect
                                    x="474.5"
                                    y="246.5"
                                    width="7"
                                    height="7"
                                    fill="#f6e2b0"
                                    stroke="#6e4814"
                                    strokeWidth="1"
                                    transform="rotate(45 478 250)"
                                  />
                                  <text
                                    x="466"
                                    y="250"
                                    fill="#fff8e3"
                                    fontSize={textFontSize}
                                    fontWeight="700"
                                    letterSpacing="0.02em"
                                    textAnchor="end"
                                    dominantBaseline="central"
                                    stroke="rgba(42, 12, 6, 0.85)"
                                    strokeWidth="3.5"
                                    paintOrder="stroke"
                                    strokeLinejoin="round"
                                  >
                                    {player.name}
                                  </text>
                                </g>
                              );
                            })}
                          </svg>
                        </div>

                        {/* Viền tròn Cá Koi & Hoa Sen (WebP tĩnh tách nền) */}
                        <img
                          src="/landing/img/wheel-rim.webp"
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none object-contain drop-shadow-[0_16px_36px_rgba(0,0,0,0.65)]"
                        />

                        {/* Ấn triện sơn mài trung tâm */}
                        <div className="absolute top-1/2 left-1/2 z-20 flex h-[13.5%] w-[13.5%] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
                          <img
                            src="/landing/img/wheel-hub.webp"
                            alt=""
                            aria-hidden="true"
                            className="pointer-events-none h-full w-full select-none object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.7)]"
                          />
                          {isAdmin ? (
                            <button
                              type="button"
                              onClick={handleMythicSpin}
                              disabled={
                                isSpinning ||
                                Boolean(stage2HoldWinner) ||
                                !currentMythicPrize
                              }
                              className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full font-['Display',serif] text-[11px] font-bold tracking-[0.16em] text-[#ffe9b0] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60 sm:text-xs"
                            >
                              {isSpinning ? '...' : 'QUAY'}
                            </button>
                          ) : (
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                              <TftMarkSvg className="h-4 w-4 opacity-90 sm:h-5 sm:w-5" />
                            </div>
                          )}
                        </div>

                        {/* Mũi tên chỉ bên phải (3 giờ) */}
                        <img
                          src="/landing/img/wheel-pointer.webp"
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 -right-6 z-30 w-[96px] -translate-y-1/2 select-none object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)] xl:-right-8 xl:w-[120px]"
                        />
                      </div>

                      {/* Overlay vinh danh Giải Độc Đắc trước khi mở Bảng Vàng Top 3 */}
                      {stage2HoldWinner && (
                        <div className="absolute inset-0 z-30 flex items-center justify-center rounded-[24px] bg-[#071b18]/95 p-6">
                          <div className="flex w-full max-w-md flex-col items-center rounded-[24px] border border-[#e9c27a]/65 bg-gradient-to-b from-[#13403b] to-[#0b2724] p-7 text-center shadow-[0_22px_50px_rgba(0,0,0,0.65)]">
                            <p className="text-[11px] font-semibold tracking-[0.26em] text-[#e9c27a] uppercase">
                              {stage2HoldWinner.badge}
                            </p>
                            <h3 className="mt-2 font-['Display',serif] text-2xl font-bold text-[#fffdf7]">
                              {stage2HoldWinner.playerName}
                            </h3>
                            <p className="mt-0.5 text-xs text-white/60">
                              Đội: {stage2HoldWinner.teamName}
                            </p>
                            <GoldHairlineDivider className="my-4 w-44" />
                            <div className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#e9c27a]/35 bg-black/25 p-3">
                              <PrizeThumbnail
                                prizeName={stage2HoldWinner.prize}
                                size="md"
                              />
                              <span className="text-sm font-bold text-[#ffe9b0]">
                                {stage2HoldWinner.prize}
                              </span>
                            </div>
                            <div className="mt-5">
                              <GufengCtaButton
                                label="XEM BẢNG VÀNG TOP 3"
                                widthClass="w-[260px]"
                                onClick={() => {
                                  clearAllTimers();
                                  setStage2HoldWinner(null);
                                  setWheelSnapshotPlayers(null);
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Thông báo người vừa trúng Giải Ba / Giải Nhì Thần Thoại */}
                    {mythicWinnerBanner && !isSpinning && (
                      <div className="mt-3 flex w-full max-w-xl items-center gap-3.5 rounded-2xl border border-[#e9c27a]/45 bg-gradient-to-r from-[#13403b]/85 via-[#0f3430]/90 to-black/35 px-4 py-3 shadow-[0_10px_28px_rgba(0,0,0,0.35)]">
                        <PrizeThumbnail
                          prizeName={mythicWinnerBanner.prize}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[10.5px] font-semibold tracking-[0.2em] text-[#e9c27a] uppercase">
                            {mythicWinnerBanner.badge}
                          </p>
                          <p className="truncate text-base font-bold text-[#fffdf7]">
                            {mythicWinnerBanner.playerName}{' '}
                            <span className="text-xs font-normal text-white/60">
                              ({mythicWinnerBanner.teamName})
                            </span>
                          </p>
                          <p className="truncate text-xs font-semibold text-[#fbefd2]/90">
                            Nhận: {mythicWinnerBanner.prize}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Nút QUAY THẦN THOẠI cho BTC */}
                    <div className="mt-2.5 flex flex-col items-center">
                      {isAdmin ? (
                        <GufengCtaButton
                          label={isSpinning ? 'ĐANG QUAY...' : 'QUAY THẦN THOẠI'}
                          disabled={
                            isSpinning ||
                            Boolean(stage2HoldWinner) ||
                            !currentMythicPrize
                          }
                          onClick={handleMythicSpin}
                        />
                      ) : (
                        <div className="rounded-xl border border-[#e9c27a]/25 bg-black/20 px-4 py-2 text-xs font-medium text-[#fbefd2]/75">
                          Chế độ xem trực tiếp · Ban Tổ Chức điều khiển lượt quay Thần Thoại
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              /* ---------- KẾT THÚC GIAI ĐOẠN 2: BẢNG VÀNG TOP 3 CHUNG KẾT ---------- */
              (() => {
                const rank1Winner = sortedMythicHistory.find((h) => h.rank === 1);
                const rank2Winner = sortedMythicHistory.find((h) => h.rank === 2);
                const rank3Winner = sortedMythicHistory.find((h) => h.rank === 3);
                const podiumCards = [rank2Winner, rank1Winner, rank3Winner].filter(
                  Boolean
                );

                return (
                  <div className="flex w-full flex-1 flex-col items-center justify-center py-4">
                    <p className="text-[11px] font-semibold tracking-[0.26em] text-[#e9c27a] uppercase">
                      Hoàn Tất Banner Thần Thoại
                    </p>

                    <h2 className="mt-2 bg-gradient-to-b from-[#fff6da] to-[#efc673] bg-clip-text text-center font-['Display',serif] text-2xl font-bold tracking-wide text-transparent sm:text-3xl">
                      Bảng Vàng Top 3 Chung Kết
                    </h2>

                    <GoldHairlineDivider className="mt-3 mb-7 w-56" />

                    <div className="grid w-full max-w-4xl grid-cols-1 items-stretch gap-5 md:grid-cols-3">
                      {podiumCards.map((item) => {
                        const isJackpot = item.rank === 1;
                        return (
                          <div
                            key={`podium-${item.rank}-${item.playerId}`}
                            className={`relative overflow-hidden rounded-[24px] p-[5px] transition ${
                              isJackpot
                                ? 'animate-jackpot-glow bg-gradient-to-b from-[#fff3c8] via-[#e9c27a] to-[#a86d1d] md:-translate-y-2'
                                : 'bg-gradient-to-b from-[#e9c27a]/55 to-[#8f6019]/50'
                            }`}
                          >
                            <div
                              className="relative flex h-full flex-col items-center justify-between overflow-hidden rounded-[19px] px-5 py-6 text-center"
                              style={{
                                background: isJackpot
                                  ? 'linear-gradient(180deg, rgba(160, 34, 22, 0.72), rgba(14, 49, 44, 0.94)), url(/landing/img/bg-card.webp) center / cover no-repeat, #10322e'
                                  : 'linear-gradient(180deg, rgba(11, 39, 36, 0.86), rgba(7, 24, 21, 0.94)), url(/landing/img/bg-card.webp) center / cover no-repeat, #0b2724',
                              }}
                            >
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-2.5 rounded-[12px] border border-[#e9c27a]/30"
                              />

                              <span
                                className={`relative z-10 inline-block rounded-full px-3.5 py-1 text-[10.5px] font-extrabold tracking-[0.14em] uppercase ${
                                  isJackpot
                                    ? 'bg-gradient-to-b from-[#fff6dd] to-[#f1d9a2] text-[#8a2b17] shadow'
                                    : 'border border-[#e9c27a]/50 bg-[#7e1810]/55 text-[#ffe9b0]'
                                }`}
                              >
                                {item.badge}
                              </span>

                              <div className="relative z-10 my-5">
                                <h3 className="font-['Display',serif] text-2xl font-bold text-[#fffdf7]">
                                  {item.playerName}
                                </h3>
                                <p className="mt-1 text-xs font-medium text-[#e9c27a]/85">
                                  Đội: {item.teamName}
                                </p>
                              </div>

                              <div className="relative z-10 flex w-full flex-col items-center gap-2.5 rounded-2xl border border-[#e9c27a]/25 bg-black/30 p-3.5">
                                <PrizeThumbnail prizeName={item.prize} size="lg" />
                                <p className="text-xs font-bold leading-snug text-[#fff6dd]">
                                  {item.prize}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-8 flex flex-col items-center gap-3">
                      <div className="rounded-2xl border border-[#e9c27a]/35 bg-black/25 px-6 py-3 text-center">
                        <p className="text-sm font-bold text-[#ffe9b0]">
                          Đã hoàn tất toàn bộ 15 phần quà (12 Túi Mù + 3 Thần Thoại)
                        </p>
                        <p className="mt-0.5 text-xs text-white/60">
                          Kiểm tra lịch sử bên trái để đối chiếu và tự trade quà.
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()
            )}
          </main>

          {/* ================= CỘT PHẢI: KHUNG THÔNG TIN PHỤ ================= */}
          <aside className="order-3 flex min-h-0 flex-col justify-between gap-2.5 overflow-hidden">
            {/* Logo giải đấu & Thống kê kiểu .pts */}
            <div className="rounded-[20px] border border-[#e9c27a]/25 bg-gradient-to-b from-[#103631]/92 to-[#09211e]/92 p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.28)]">
              <div className="flex items-center gap-2.5 border-b border-[#e9c27a]/20 pb-2.5">
                <TftMarkSvg className="h-8 w-auto shrink-0" />
                <div className="min-w-0">
                  <h2 className="truncate font-['Display',serif] text-sm font-bold tracking-wider text-[#fbefd2]">
                    THỊNH YẾN HỢP BÍCH
                  </h2>
                  <p className="text-[11px] text-[#e9c27a]/85">
                    Giải đấu Double Up 2026
                  </p>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-2 overflow-hidden rounded-xl border border-[#e9c27a]/28 bg-black/20">
                <div className="flex flex-col items-center py-1.5 text-center">
                  <span className="text-[10px] font-semibold tracking-[0.14em] text-white/60 uppercase">
                    Túi Mù
                  </span>
                  <b className="mt-0.5 font-['Display',serif] text-xl font-bold text-[#ffe9b0] tabular-nums">
                    {blindBagHistory.length}
                    <span className="text-xs font-normal text-white/45"> / 12</span>
                  </b>
                </div>
                <div className="flex flex-col items-center border-l border-[#e9c27a]/18 py-1.5 text-center">
                  <span className="text-[10px] font-semibold tracking-[0.14em] text-white/60 uppercase">
                    Thần Thoại
                  </span>
                  <b className="mt-0.5 font-['Display',serif] text-xl font-bold text-[#fbefd2] tabular-nums">
                    {mythicHistory.length}
                    <span className="text-xs font-normal text-white/45"> / 3</span>
                  </b>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-[#e9c27a]/18 bg-black/20 px-2.5 py-1.5 text-[10.5px]">
                <span className="text-white/70">
                  Còn lại:{' '}
                  <strong className="font-bold text-[#ffe9b0] tabular-nums">
                    {remainingTotalPrizes} / 15
                  </strong>
                </span>
                <span className="rounded-full border border-[#e9c27a]/35 bg-[#0b2724] px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#e9c27a] uppercase">
                  {storageMode}
                </span>
              </div>
            </div>

            {/* Danh sách 15 phần quà công khai */}
            <div className="flex min-h-0 flex-1 flex-col justify-center rounded-[20px] border border-[#e9c27a]/25 bg-gradient-to-b from-[#103631]/92 to-[#09211e]/92 p-3.5 shadow-[0_18px_40px_rgba(0,0,0,0.28)]">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h3 className="bg-gradient-to-b from-[#fff6da] to-[#efc673] bg-clip-text font-['Display',serif] text-sm font-bold tracking-wide text-transparent">
                  Cơ cấu 15 phần quà
                </h3>
                <span className="text-[9.5px] font-semibold tracking-[0.18em] text-white/55 uppercase">
                  Giải thưởng
                </span>
              </div>

              <div className="space-y-1.5">
                {prizeCatalog.map((prize) => {
                  const leftCount = catalogRemainingMap[prize.id] ?? prize.quantity;
                  return (
                    <div
                      key={prize.id}
                      className="flex items-center gap-2.5 rounded-xl border border-[#e9c27a]/18 bg-black/20 p-1.5"
                    >
                      <PrizeThumbnail prizeName={prize.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11.5px] font-bold text-[#fffdf7]">
                          {prize.name}
                        </p>
                        <p className="text-[10.5px] text-[#e9c27a]/80 tabular-nums">
                          Còn {leftCount} / {prize.quantity} suất
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Khung quyền điều khiển BTC & Âm thanh (tối giản, không icon thừa) */}
            <div className="rounded-[20px] border border-[#e9c27a]/25 bg-gradient-to-b from-[#103631]/92 to-[#09211e]/92 p-3 shadow-[0_18px_40px_rgba(0,0,0,0.28)]">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#fbefd2]">
                  {isAdmin ? 'Quyền BTC' : 'Khán giả'}
                </span>

                <button
                  type="button"
                  onClick={() => setSoundEnabled((prev) => !prev)}
                  className="cursor-pointer rounded-lg border border-[#e9c27a]/25 bg-black/25 px-2.5 py-1 text-[11px] font-medium text-[#fbefd2]/85 transition hover:border-[#e9c27a]/60"
                >
                  {soundEnabled ? 'Âm thanh: Bật' : 'Âm thanh: Tắt'}
                </button>
              </div>

              {isAdmin ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleResetWheel}
                    disabled={isSpinning || isRollingChest}
                    className="w-full cursor-pointer rounded-xl border border-[#d9452b]/50 bg-[#7e1810]/35 px-2.5 py-2 text-[11px] font-semibold text-[#ffe9b0] transition hover:bg-[#9e2216]/55 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Reset vòng quay
                  </button>
                  <button
                    type="button"
                    onClick={handleLockAdmin}
                    disabled={isSpinning || isRollingChest}
                    className="w-full cursor-pointer rounded-xl border border-[#e9c27a]/20 bg-black/25 px-2.5 py-2 text-[11px] font-medium text-white/75 transition hover:text-[#fbefd2] disabled:opacity-50"
                  >
                    Khóa BTC
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError('');
                    setShowAuthModal(true);
                  }}
                  className="w-full cursor-pointer rounded-xl border border-[#e9c27a]/35 bg-black/25 px-3 py-2 text-xs font-semibold text-[#ffe9b0] transition hover:border-[#e9c27a]/70"
                >
                  Đăng nhập BTC
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Modal Mở khóa BTC */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4">
          <div className="w-full max-w-sm rounded-[24px] border border-[#e9c27a]/45 bg-[#0b2724] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-['Display',serif] text-lg font-bold text-[#fbefd2]">
                Mở khóa điều khiển BTC
              </h3>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="cursor-pointer rounded-lg border border-[#e9c27a]/20 px-2.5 py-1 text-xs text-white/70 hover:text-white"
              >
                Đóng
              </button>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-white/65">
              {isFirebaseConfigured
                ? 'Nhập mật khẩu tài khoản Admin để hiển thị nút Roll 1x và Quay Thần Thoại.'
                : `Chế độ đồng bộ (${storageMode}): nhập mã PIN Ban Tổ Chức (mặc định: 2026).`}
            </p>

            <form onSubmit={handleUnlockAdmin} className="space-y-4">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Nhập mã PIN / mật khẩu BTC..."
                autoFocus
                className="w-full rounded-xl border border-[#e9c27a]/30 bg-[#071b18] px-3.5 py-2.5 text-sm text-[#fffdf7] outline-none focus:border-[#e9c27a]"
              />
              {authError && (
                <p className="rounded-lg border border-[#d9452b]/50 bg-[#7e1810]/35 px-3 py-2 text-xs text-[#ffe9b0]">
                  {authError}
                </p>
              )}
              <div className="flex justify-center pt-1">
                <GufengCtaButton
                  label={authLoading ? 'ĐANG XÁC THỰC...' : 'MỞ KHÓA'}
                  widthClass="w-full"
                  disabled={authLoading}
                  onClick={handleUnlockAdmin}
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
