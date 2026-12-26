import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Gift,
  Lock,
  LockOpen,
  RotateCcw,
  Settings2,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import LandingDefs from '../landing/LandingDefs';
import LanternCanvas from '../landing/LanternCanvas';
import { isFirebaseConfigured } from '../../lib/firebase';
import {
  saveTournamentData,
  signInAdmin,
  signOutAdmin,
  subscribeAdminSession,
  subscribeTournamentData,
} from '../../services/tournamentService';
import {
  cancelStage2TieForReroll,
  createResetGachaState,
  evaluateStage2Roll,
  generateRandomStage2Guesses,
  getEffectiveRarityRates,
  getNextStage1Player,
  getRarityMeta,
  getSortedPlayers,
  getStage1AllPlayers,
  getStage2EligiblePlayers,
  getTotalPrizeSlots,
  getTotalRemainingPrizes,
  getTotalRollsGranted,
  normalizeRarity,
  normalizeStage1ExtraPlayers,
  pickDefaultNextStage2Prize,
  prepareNextStage2Round,
  RARITY_ORDER,
  resolveStage1Draw,
  resolveStage2TieBySpotlight,
  undoLastStage1Draw,
  undoLastStage2Win,
} from '../../utils/gachaGiveaway';
import {
  playGiveawayWin,
  playRarityReveal,
  playTick,
  preloadChestChargeRiser,
  prewarmGachaAudio,
} from '../../utils/gachaAudio';
import { PrizeThumbnail, RarityBadge } from './PrizeVisual';
import Stage1GachaBanner, { Stage1PlayerDock } from './Stage1GachaBanner';
import Stage2GiveawayStage from './Stage2GiveawayStage';
import PlayerGiveawayPortal from './PlayerGiveawayPortal';
import GachaConfigModal from './GachaConfigModal';
import GachaVideoCutscene, {
  detectAvailableGachaClips,
  GachaVideoPreloader,
} from './GachaVideoCutscene';

export default function GachaGiveawayPage() {
  const [tournament, setTournament] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [actionError, setActionError] = useState('');

  // Trạng thái hiệu ứng Giai đoạn 1
  const [isDrawingStage1, setIsDrawingStage1] = useState(false);
  const [drawingRarity, setDrawingRarity] = useState('tier1');
  const [stage1LiveStep, setStage1LiveStep] = useState(0);
  const [stage1Reveal, setStage1Reveal] = useState(null);
  const [clipMap, setClipMap] = useState({ common: null, epic: null, legendary: null });
  const [activeCutscene, setActiveCutscene] = useState(null);
  const [revealFlash, setRevealFlash] = useState(null);

  // Trạng thái hiệu ứng Giai đoạn 2
  const [isRollingNumber, setIsRollingNumber] = useState(false);
  const [rollingDisplayNumber, setRollingDisplayNumber] = useState(null);
  const [stage2Seeker, setStage2Seeker] = useState(null);
  const [isSpotlightRunning, setIsSpotlightRunning] = useState(false);
  const [spotlightPlayerId, setSpotlightPlayerId] = useState(null);
  const isSeekingWinner = Boolean(stage2Seeker);

  // Modals
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showUndoModal, setShowUndoModal] = useState(false);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [showPrizePanel, setShowPrizePanel] = useState(true);
  const [showPrizeDrawer, setShowPrizeDrawer] = useState(false);

  // Refs quản lý Audio, Confetti Canvas & Timers
  const audioCtxRef = useRef(null);
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const rafRef = useRef(null);
  const timersRef = useRef([]);
  const pendingStage1DrawRef = useRef(null);
  const hasHydratedStage1Ref = useRef(false);
  const ignoredInitialOpeningIdRef = useRef(null);
  const localStage1DrawIdRef = useRef(null);
  const remoteStage1OpeningRef = useRef(null);
  const celebratedStage1DrawIdRef = useRef(null);
  const remoteStage1SafetyTimerRef = useRef(null);
  const pendingStage2RollRef = useRef(null);
  const hasHydratedStage2Ref = useRef(false);
  const localStage2RollIdRef = useRef(null);
  const remoteStage2RollIdRef = useRef(null);
  const seenStage2RollIdRef = useRef(null);
  const celebratedStage2KeyRef = useRef(null);
  const remoteStage2TimersRef = useRef([]);
  const latestStage2LastRollRef = useRef(null);
  const stage2SeekerSeqRef = useRef(0);

  const registerTimer = useCallback((id) => {
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  const clearRemoteStage2Timers = useCallback(() => {
    remoteStage2TimersRef.current.forEach((id) => clearTimeout(id));
    remoteStage2TimersRef.current = [];
  }, []);

  // Mở khóa & làm ấm sẵn AudioContext + Reverb/Noise buffers sau tương tác đầu tiên
  // để frame bấm giữ / mở rương đầu tiên có độ trễ bằng 0 và không bị khựng trên máy yếu
  useEffect(() => {
    preloadChestChargeRiser(audioCtxRef);
    const unlockAudio = () => {
      prewarmGachaAudio(audioCtxRef);
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
    window.addEventListener('keydown', unlockAudio, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    let active = true;
    detectAvailableGachaClips().then((detected) => {
      if (active) setClipMap(detected);
    });
    const unsubData = subscribeTournamentData((data) => {
      setTournament(data);
    });
    const unsubAuth = subscribeAdminSession((loggedIn) => {
      setIsAdmin(loggedIn);
    });
    return () => {
      active = false;
      unsubData();
      unsubAuth();
      clearAllTimers();
      clearRemoteStage2Timers();
      if (remoteStage1SafetyTimerRef.current) {
        clearTimeout(remoteStage1SafetyTimerRef.current);
        remoteStage1SafetyTimerRef.current = null;
      }
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [clearAllTimers, clearRemoteStage2Timers]);

  // Hiệu ứng pháo giấy / pháo hoa trên Canvas theo bảng màu độ hiếm
  const launchConfetti = useCallback((burstCount = 3, palette = null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const targetW = Math.round(rect.width || window.innerWidth);
    const targetH = Math.round(rect.height || window.innerHeight);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const colors =
      palette && palette.length > 0
        ? palette
        : ['#fff8d6', '#ffd966', '#f5b942', '#e9c27a', '#d9452b', '#6ee7b7'];

    for (let b = 0; b < burstCount; b += 1) {
      const originX = canvas.width * (0.18 + Math.random() * 0.64);
      const originY = canvas.height * (0.18 + Math.random() * 0.34);
      const count = burstCount >= 5 ? 34 : 24;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const speed = 2.5 + Math.random() * 6.5;
        particlesRef.current.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.2,
          size: 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.25,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: 0.009 + Math.random() * 0.009,
          isRibbon: i % 3 !== 0,
        });
      }
    }

    if (rafRef.current) return;
    let lastConfettiTime = performance.now();
    const step = (now) => {
      const c = canvasRef.current;
      if (!c) {
        rafRef.current = null;
        return;
      }
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastConfettiTime) / 1000));
      lastConfettiTime = now;
      const frameMul = dtSec * 60; // Chuẩn hóa tốc độ pháo giấy đồng đều cho cả 20Hz / 60Hz / 120Hz
      const drag = Math.pow(0.985, frameMul);

      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);

      const list = particlesRef.current;
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const p = list[i];
        p.x += p.vx * frameMul;
        p.y += p.vy * frameMul;
        p.vy += 0.13 * frameMul;
        p.vx *= drag;
        p.rot += p.vRot * frameMul;
        p.alpha -= p.decay * frameMul;

        if (p.alpha <= 0.02) {
          list[i] = list[list.length - 1];
          list.pop();
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        if (p.isRibbon) {
          ctx.fillRect(-p.size * 0.7, -p.size * 0.35, p.size * 1.4, p.size * 0.7);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (list.length > 0) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, c.width, c.height);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, []);

  const gachaState = tournament?.gachaState || null;
  const giveawayUnlocked = Boolean(gachaState?.giveawayUnlocked);
  const activeStage =
    giveawayUnlocked && gachaState?.activeStage === 'stage2' ? 'stage2' : 'stage1';
  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const players = getSortedPlayers(gachaState?.players);
  const stage1Players = getStage1AllPlayers(players, gachaState?.stage1);
  const stage1History = Array.isArray(gachaState?.stage1?.history)
    ? gachaState.stage1.history
    : [];
  const stage2History = Array.isArray(gachaState?.stage2?.history)
    ? gachaState.stage2.history
    : [];
  const combinedHistory = useMemo(() => {
    const list = giveawayUnlocked ? [...stage1History, ...stage2History] : [...stage1History];
    return list.sort((a, b) =>
      String(b.timestamp || '').localeCompare(String(a.timestamp || ''))
    );
  }, [giveawayUnlocked, stage1History, stage2History]);

  const totalRemaining = getTotalRemainingPrizes(prizes);
  const totalSlots = getTotalPrizeSlots(prizes);
  const totalRollsGranted = getTotalRollsGranted(stage1Players);
  const groupedPrizes = useMemo(() => {
    return RARITY_ORDER.map((rarity) => ({
      rarity,
      meta: getRarityMeta(rarity),
      items: prizes.filter((p) => normalizeRarity(p.rarity) === rarity),
      remaining: prizes
        .filter((p) => normalizeRarity(p.rarity) === rarity)
        .reduce((sum, p) => sum + Math.max(0, Number(p.remaining) || 0), 0),
    }));
  }, [prizes]);
  const effectiveRates = useMemo(
    () => getEffectiveRarityRates(prizes, gachaState?.rarityRates),
    [prizes, gachaState?.rarityRates]
  );

  // Hoạt ảnh cập nhật Kho quà ngay khi rương mở (trước khi bấm "Lượt tiếp")
  const [prizeFx, setPrizeFx] = useState(null);
  const prevPrizeSnapRef = useRef(null);
  const prizeFxTimerRef = useRef(null);
  const prizeFxSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      if (prizeFxTimerRef.current) clearTimeout(prizeFxTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!Array.isArray(prizes) || prizes.length === 0) return;
    const nextById = {};
    prizes.forEach((p) => {
      nextById[p.id] = Math.max(0, Number(p.remaining) || 0);
    });
    const nextRates = { ...effectiveRates };
    const prev = prevPrizeSnapRef.current;
    prevPrizeSnapRef.current = { byId: nextById, rates: nextRates, total: totalRemaining };
    if (!prev) return;

    const hitPrizeIds = {};
    const hitRaritySet = new Set();
    let totalDelta = 0;

    prizes.forEach((p) => {
      if (prev.byId[p.id] === undefined) return;
      const diff = prev.byId[p.id] - nextById[p.id];
      if (diff > 0) {
        hitPrizeIds[p.id] = diff;
        hitRaritySet.add(normalizeRarity(p.rarity));
        totalDelta += diff;
      }
    });

    if (totalDelta <= 0) return;

    const changedRateRarities = RARITY_ORDER.filter(
      (r) => (prev.rates?.[r] ?? 0) !== (nextRates?.[r] ?? 0)
    );

    prizeFxSeqRef.current += 1;
    setPrizeFx({
      seq: prizeFxSeqRef.current,
      hitPrizeIds,
      hitRarities: Array.from(hitRaritySet),
      changedRateRarities,
      totalDelta,
    });

    if (prizeFxTimerRef.current) clearTimeout(prizeFxTimerRef.current);
    prizeFxTimerRef.current = setTimeout(() => {
      setPrizeFx(null);
      prizeFxTimerRef.current = null;
    }, 1650);
  }, [prizes, effectiveRates, totalRemaining]);

  const persistGachaState = useCallback(
    async (nextGachaState) => {
      if (!tournament) return;
      try {
        await saveTournamentData({
          ...tournament,
          gachaState: nextGachaState,
        });
      } catch (err) {
        setActionError(err?.message || 'Không thể lưu trạng thái rút thăm.');
      }
    },
    [tournament]
  );

  // Chuyển qua lại giữa Giai đoạn 1 và Giai đoạn 2
  const handleSwitchStage = async (nextStage) => {
    if (!gachaState || isDrawingStage1 || isRollingNumber || isSeekingWinner || isSpotlightRunning) return;
    if (!isAdmin) return;
    if (nextStage === 'stage2' && !giveawayUnlocked) return;
    setActionError('');
    setStage1Reveal(null);
    pendingStage1DrawRef.current = null;
    localStage1DrawIdRef.current = null;
    remoteStage1OpeningRef.current = null;
    if (remoteStage1SafetyTimerRef.current) {
      clearTimeout(remoteStage1SafetyTimerRef.current);
      remoteStage1SafetyTimerRef.current = null;
    }
    pendingStage2RollRef.current = null;
    localStage2RollIdRef.current = null;
    remoteStage2RollIdRef.current = null;
    clearRemoteStage2Timers();
    setStage2Seeker(null);
    let nextPrizeId = gachaState.stage2?.selectedPrizeId;
    const stillHas = gachaState.prizes?.some(
      (p) => p.id === nextPrizeId && (Number(p.remaining) || 0) > 0
    );
    if (!stillHas) {
      nextPrizeId = pickDefaultNextStage2Prize(gachaState.prizes)?.id || null;
    }
    await persistGachaState({
      ...gachaState,
      activeStage: nextStage,
      stage1: {
        ...(gachaState.stage1 || {}),
        liveDraw: null,
      },
      stage2: {
        ...(gachaState.stage2 || {}),
        selectedPrizeId: nextPrizeId,
        liveRoll: null,
      },
    });
  };

  const handleToggleGiveawayUnlocked = async () => {
    if (!isAdmin || !gachaState || isDrawingStage1 || isRollingNumber || isSeekingWinner || isSpotlightRunning) return;
    setActionError('');
    const nextUnlocked = !Boolean(gachaState.giveawayUnlocked);
    if (!nextUnlocked) {
      setStage1Reveal(null);
    }
    await persistGachaState({
      ...gachaState,
      giveawayUnlocked: nextUnlocked,
      activeStage: nextUnlocked ? gachaState.activeStage : 'stage1',
      stage2: {
        ...(gachaState.stage2 || {}),
        inputUnlocked: nextUnlocked ? Boolean(gachaState.stage2?.inputUnlocked) : false,
      },
    });
  };

  // ================= HANDLERS GIAI ĐOẠN 1 =================
  const celebrateStage1Entry = useCallback(
    (entry) => {
      if (!entry?.id) return;
      if (celebratedStage1DrawIdRef.current === entry.id) return;
      celebratedStage1DrawIdRef.current = entry.id;
      const pickedRarity = entry.rarity;
      const meta = getRarityMeta(pickedRarity);
      if (soundEnabled) {
        playRarityReveal(audioCtxRef, pickedRarity);
      }
      if (meta.key === 'tier4') {
        launchConfetti(6, meta.confettiPalette);
        registerTimer(setTimeout(() => launchConfetti(4, meta.confettiPalette), 420));
      } else if (meta.key === 'tier3') {
        launchConfetti(4, meta.confettiPalette);
      } else if (meta.key === 'tier2') {
        launchConfetti(3, meta.confettiPalette);
      } else {
        launchConfetti(2, meta.confettiPalette);
      }
    },
    [soundEnabled, launchConfetti, registerTimer]
  );

  // Đồng bộ hiệu ứng mở rương & kết quả Giai đoạn 1 (miễn nhiễm lệch đồng hồ giữa PC & điện thoại)
  useEffect(() => {
    if (!gachaState) return;
    const liveDraw = gachaState.stage1?.liveDraw || null;

    if (!hasHydratedStage1Ref.current) {
      hasHydratedStage1Ref.current = true;
      if (liveDraw && activeStage === 'stage1') {
        if (liveDraw.phase === 'revealed') {
          celebratedStage1DrawIdRef.current = liveDraw.drawId;
          setStage1Reveal(liveDraw.entry);
        } else {
          ignoredInitialOpeningIdRef.current = liveDraw.drawId;
        }
      }
      return;
    }

    if (liveDraw && localStage1DrawIdRef.current === liveDraw.drawId) {
      return;
    }

    if (!liveDraw || activeStage !== 'stage1') {
      if (!localStage1DrawIdRef.current) {
        if (remoteStage1SafetyTimerRef.current) {
          clearTimeout(remoteStage1SafetyTimerRef.current);
          remoteStage1SafetyTimerRef.current = null;
        }
        remoteStage1OpeningRef.current = null;
        setIsDrawingStage1(false);
        setStage1Reveal(null);
      }
      return;
    }

    if (liveDraw.phase === 'opening') {
      if (liveDraw.drawId === ignoredInitialOpeningIdRef.current) return;
      if (celebratedStage1DrawIdRef.current === liveDraw.drawId) return;

      const incomingStep = Number.isFinite(Number(liveDraw.step)) ? Number(liveDraw.step) : 0;
      setStage1LiveStep(incomingStep);

      if (remoteStage1OpeningRef.current?.drawId === liveDraw.drawId) {
        // Reset safety timer whenever BTC advances a chest upgrade step
        if (remoteStage1SafetyTimerRef.current) {
          clearTimeout(remoteStage1SafetyTimerRef.current);
        }
        remoteStage1SafetyTimerRef.current = setTimeout(() => {
          if (remoteStage1OpeningRef.current?.drawId !== liveDraw.drawId) return;
          remoteStage1OpeningRef.current = null;
          remoteStage1SafetyTimerRef.current = null;
          setStage1Reveal(liveDraw.entry);
          setIsDrawingStage1(false);
          celebrateStage1Entry(liveDraw.entry);
        }, 45000);
        return;
      }

      remoteStage1OpeningRef.current = { drawId: liveDraw.drawId, entry: liveDraw.entry };
      setStage1Reveal(null);
      setDrawingRarity(normalizeRarity(liveDraw.rarity));
      setIsDrawingStage1(true);

      if (remoteStage1SafetyTimerRef.current) {
        clearTimeout(remoteStage1SafetyTimerRef.current);
      }
      remoteStage1SafetyTimerRef.current = setTimeout(() => {
        if (remoteStage1OpeningRef.current?.drawId !== liveDraw.drawId) return;
        remoteStage1OpeningRef.current = null;
        remoteStage1SafetyTimerRef.current = null;
        setStage1Reveal(liveDraw.entry);
        setIsDrawingStage1(false);
        celebrateStage1Entry(liveDraw.entry);
      }, 45000);
      return;
    }

    if (liveDraw.phase === 'revealed') {
      if (remoteStage1OpeningRef.current?.drawId === liveDraw.drawId) {
        remoteStage1OpeningRef.current = { drawId: liveDraw.drawId, entry: liveDraw.entry };
        setStage1LiveStep(99);
        return;
      }
      if (remoteStage1SafetyTimerRef.current) {
        clearTimeout(remoteStage1SafetyTimerRef.current);
        remoteStage1SafetyTimerRef.current = null;
      }
      remoteStage1OpeningRef.current = null;
      setIsDrawingStage1(false);
      setStage1Reveal(liveDraw.entry);
      celebrateStage1Entry(liveDraw.entry);
    }
  }, [gachaState, activeStage, celebrateStage1Entry]);

  const completeStage1Reveal = useCallback(
    async (drawResult) => {
      const pickedRarity = normalizeRarity(drawResult.entry.rarity);
      // Hiển thị thẻ quà + phát âm thanh & pháo giấy NGAY LẬP TỨC (không chờ round-trip Firebase
      // để triệt tiêu độ trễ tiếng/hình khi mạng chậm hoặc máy yếu)
      setStage1Reveal(drawResult.entry);
      setIsDrawingStage1(false);
      celebrateStage1Entry(drawResult.entry);

      await persistGachaState({
        ...drawResult.nextGachaState,
        stage1: {
          ...(drawResult.nextGachaState?.stage1 || {}),
          liveDraw: {
            drawId: drawResult.entry.id,
            phase: 'revealed',
            rarity: pickedRarity,
            entry: drawResult.entry,
            startedAt: Date.now(),
          },
        },
      });
    },
    [persistGachaState, celebrateStage1Entry]
  );

  const runBuiltInStage1Chest = useCallback((drawResult) => {
    const pickedRarity = normalizeRarity(drawResult.entry.rarity);
    pendingStage1DrawRef.current = drawResult;
    setDrawingRarity(pickedRarity);
    setIsDrawingStage1(true);
  }, []);

  const handleStage1ChestRevealReady = useCallback(() => {
    const pending = pendingStage1DrawRef.current;
    if (pending) {
      pendingStage1DrawRef.current = null;
      completeStage1Reveal(pending);
      return;
    }
    const remote = remoteStage1OpeningRef.current;
    if (remote) {
      remoteStage1OpeningRef.current = null;
      if (remoteStage1SafetyTimerRef.current) {
        clearTimeout(remoteStage1SafetyTimerRef.current);
        remoteStage1SafetyTimerRef.current = null;
      }
      setStage1Reveal(remote.entry);
      setIsDrawingStage1(false);
      celebrateStage1Entry(remote.entry);
    }
  }, [completeStage1Reveal, celebrateStage1Entry]);

  const handleDismissStage1Reveal = async () => {
    localStage1DrawIdRef.current = null;
    remoteStage1OpeningRef.current = null;
    if (remoteStage1SafetyTimerRef.current) {
      clearTimeout(remoteStage1SafetyTimerRef.current);
      remoteStage1SafetyTimerRef.current = null;
    }
    setStage1Reveal(null);
    if (isAdmin && gachaState?.stage1?.liveDraw) {
      await persistGachaState({
        ...gachaState,
        stage1: {
          ...(gachaState.stage1 || {}),
          liveDraw: null,
        },
      });
    }
  };

  const handleSelectStage1Player = async (playerId) => {
    if (!isAdmin || !gachaState || isDrawingStage1 || activeCutscene) return;
    setActionError('');
    setStage1Reveal(null);
    pendingStage1DrawRef.current = null;
    localStage1DrawIdRef.current = null;
    remoteStage1OpeningRef.current = null;
    if (remoteStage1SafetyTimerRef.current) {
      clearTimeout(remoteStage1SafetyTimerRef.current);
      remoteStage1SafetyTimerRef.current = null;
    }
    await persistGachaState({
      ...gachaState,
      stage1: {
        ...(gachaState.stage1 || {}),
        activePlayerId: String(playerId),
        liveDraw: null,
      },
    });
  };

  const handleStage1Draw = () => {
    if (!isAdmin || !gachaState || isDrawingStage1 || activeCutscene) return;
    setActionError('');
    setStage1Reveal(null);
    pendingStage1DrawRef.current = null;

    const drawResult = resolveStage1Draw(gachaState);
    if (!drawResult.ok) {
      setActionError(drawResult.reason || 'Không thể mở rương.');
      return;
    }

    localStage1DrawIdRef.current = drawResult.entry.id;
    setStage1LiveStep(0);
    // Phát ngay tín hiệu mở rương cho các máy người xem (chưa trừ kho quà / chưa ghi lịch sử)
    persistGachaState({
      ...gachaState,
      stage1: {
        ...(gachaState.stage1 || {}),
        liveDraw: {
          drawId: drawResult.entry.id,
          phase: 'opening',
          rarity: normalizeRarity(drawResult.entry.rarity),
          step: 0,
          entry: drawResult.entry,
          startedAt: Date.now(),
        },
      },
    });

    const pickedMeta = getRarityMeta(drawResult.entry.rarity);
    const clipSrc = clipMap[pickedMeta.mediaKey] || clipMap[pickedMeta.key];
    if (clipSrc) {
      setIsDrawingStage1(true);
      setActiveCutscene({ src: clipSrc, drawResult });
      return;
    }

    runBuiltInStage1Chest(drawResult);
  };

  const handleStage1StepAdvance = useCallback(
    (stepIdx) => {
      if (!isAdmin || !gachaState || !pendingStage1DrawRef.current) return;
      const drawResult = pendingStage1DrawRef.current;
      const safeStep = Math.max(0, Number(stepIdx) || 0);
      setStage1LiveStep(safeStep);
      persistGachaState({
        ...gachaState,
        stage1: {
          ...(gachaState.stage1 || {}),
          liveDraw: {
            drawId: drawResult.entry.id,
            phase: 'opening',
            rarity: normalizeRarity(drawResult.entry.rarity),
            step: safeStep,
            entry: drawResult.entry,
            startedAt: Date.now(),
          },
        },
      });
    },
    [isAdmin, gachaState, persistGachaState]
  );

  const handleCutsceneComplete = useCallback(() => {
    if (!activeCutscene) return;
    const { drawResult } = activeCutscene;
    const rarity = drawResult.entry.rarity;
    setActiveCutscene(null);
    setRevealFlash(rarity);
    registerTimer(setTimeout(() => setRevealFlash(null), 550));
    completeStage1Reveal(drawResult);
  }, [activeCutscene, completeStage1Reveal, registerTimer]);

  const handleCutsceneFallback = useCallback(() => {
    if (!activeCutscene) return;
    const { drawResult } = activeCutscene;
    setActiveCutscene(null);
    runBuiltInStage1Chest(drawResult);
  }, [activeCutscene, runBuiltInStage1Chest]);

  // ================= HANDLERS GIAI ĐOẠN 2 =================
  const handleSelectStage2Prize = async (prizeId) => {
    if (!isAdmin || !gachaState) return;
    await persistGachaState({
      ...gachaState,
      stage2: {
        ...(gachaState.stage2 || {}),
        selectedPrizeId: prizeId,
      },
    });
  };

  const handleToggleInputUnlocked = async () => {
    if (!isAdmin || !gachaState) return;
    await persistGachaState({
      ...gachaState,
      stage2: {
        ...(gachaState.stage2 || {}),
        inputUnlocked: !gachaState.stage2?.inputUnlocked,
      },
    });
  };

  const handleToggleExcludeWinners = async () => {
    if (!isAdmin || !gachaState) return;
    await persistGachaState({
      ...gachaState,
      stage2: {
        ...(gachaState.stage2 || {}),
        excludeStage2Winners: !gachaState.stage2?.excludeStage2Winners,
      },
    });
  };

  const handleToggleKeepNumbers = async () => {
    if (!isAdmin || !gachaState) return;
    await persistGachaState({
      ...gachaState,
      stage2: {
        ...(gachaState.stage2 || {}),
        keepNumbersAfterRound: !gachaState.stage2?.keepNumbersAfterRound,
      },
    });
  };

  const handleUpdateGuess = async (playerId, rawValue) => {
    if (!isAdmin || !gachaState) return;
    const guesses = { ...(gachaState.stage2?.guesses || {}) };
    const submittedMeta = { ...(gachaState.stage2?.submittedMeta || {}) };
    const trimmed = String(rawValue ?? '').trim();

    if (trimmed === '') {
      delete guesses[playerId];
      delete submittedMeta[playerId];
    } else {
      const num = Number(trimmed);
      guesses[playerId] = Number.isFinite(num) ? num : trimmed;
      submittedMeta[playerId] = {
        submittedName: '',
        source: 'admin',
        updatedAt: new Date().toISOString(),
      };
    }

    await persistGachaState({
      ...gachaState,
      stage2: {
        ...(gachaState.stage2 || {}),
        guesses,
        submittedMeta,
      },
    });
  };

  const handleFillRandom = async () => {
    if (!isAdmin || !gachaState) return;
    const eligible = getStage2EligiblePlayers(players, gachaState.stage2);
    const nextGuesses = generateRandomStage2Guesses(eligible, {});
    const nextMeta = {};
    eligible.forEach((p) => {
      nextMeta[p.id] = {
        submittedName: p.name,
        source: 'admin',
        updatedAt: new Date().toISOString(),
      };
    });
    await persistGachaState({
      ...gachaState,
      stage2: {
        ...(gachaState.stage2 || {}),
        guesses: nextGuesses,
        submittedMeta: nextMeta,
      },
    });
  };

  const handleClearGuesses = async () => {
    if (!isAdmin || !gachaState) return;
    await persistGachaState({
      ...gachaState,
      stage2: {
        ...(gachaState.stage2 || {}),
        guesses: {},
        submittedMeta: {},
      },
    });
  };

  latestStage2LastRollRef.current = gachaState?.stage2?.lastRoll || null;

  const celebrateStage2Outcome = useCallback(
    (status, isExact, key) => {
      if (key && celebratedStage2KeyRef.current === key) return;
      if (key) celebratedStage2KeyRef.current = key;
      if (status === 'resolved') {
        if (soundEnabled) {
          playGiveawayWin(audioCtxRef, Boolean(isExact));
        }
        launchConfetti(isExact ? 7 : 4, [
          '#ffffff',
          '#fff3b0',
          '#ffd24d',
          '#f59e0b',
          '#d9452b',
        ]);
      } else if (soundEnabled) {
        playTick(audioCtxRef, 300, 0.25, 0.08, 'sawtooth');
      }
    },
    [soundEnabled, launchConfetti]
  );

  const scheduleStage2NumberRoll = useCallback(
    (finalNumber, onLand, addTimer) => {
      const scheduleOffsets = [];
      let t = 0;
      let delay = 45;
      while (t < 3100) {
        scheduleOffsets.push(t);
        t += delay;
        if (t > 1200) delay += 18;
        if (t > 2100) delay += 36;
        if (t > 2650) delay += 55;
      }

      scheduleOffsets.forEach((offsetMs, idx) => {
        addTimer(
          setTimeout(() => {
            const fakeNum = Math.floor(Math.random() * 99) + 1;
            setRollingDisplayNumber(fakeNum);
            if (soundEnabled) {
              playTick(audioCtxRef, 520 + (idx % 6) * 40, 0.04, 0.042);
            }
          }, offsetMs)
        );
      });

      addTimer(
        setTimeout(() => {
          setRollingDisplayNumber(finalNumber);
          setIsRollingNumber(false);
          if (soundEnabled) {
            playTick(audioCtxRef, 880, 0.14, 0.065, 'sine');
          }
          onLand();
        }, t + 140)
      );
    },
    [soundEnabled]
  );

  // Đồng bộ hiệu ứng quay số + Linh Quang uốn lượn Giai đoạn 2 cho tất cả máy người xem
  useEffect(() => {
    if (!gachaState) return;
    const liveRoll = gachaState.stage2?.liveRoll || null;
    const lastRoll = gachaState.stage2?.lastRoll || null;

    if (!hasHydratedStage2Ref.current) {
      hasHydratedStage2Ref.current = true;
      if (lastRoll?.timestamp) {
        celebratedStage2KeyRef.current = lastRoll.timestamp;
      }
      if (liveRoll?.rollId) {
        seenStage2RollIdRef.current = liveRoll.rollId;
      }
      return;
    }

    if (activeStage !== 'stage2') {
      if (!localStage2RollIdRef.current) {
        clearRemoteStage2Timers();
        remoteStage2RollIdRef.current = null;
        setIsRollingNumber(false);
        setStage2Seeker(null);
      }
      return;
    }

    if (
      liveRoll &&
      liveRoll.rollId !== localStage2RollIdRef.current &&
      liveRoll.rollId !== seenStage2RollIdRef.current
    ) {
      seenStage2RollIdRef.current = liveRoll.rollId;
      remoteStage2RollIdRef.current = liveRoll.rollId;
      clearRemoteStage2Timers();
      setStage2Seeker(null);
      setIsRollingNumber(true);

      scheduleStage2NumberRoll(
        liveRoll.finalNumber,
        () => {
          stage2SeekerSeqRef.current += 1;
          setStage2Seeker({
            seq: stage2SeekerSeqRef.current,
            finalNumber: liveRoll.finalNumber,
            targetPlayerIds: liveRoll.targetPlayerIds,
            eligiblePlayerIds: liveRoll.eligiblePlayerIds,
            status: liveRoll.status,
          });
        },
        (id) => {
          remoteStage2TimersRef.current.push(id);
        }
      );
      return;
    }

    if (
      !liveRoll &&
      lastRoll?.timestamp &&
      !localStage2RollIdRef.current &&
      !remoteStage2RollIdRef.current
    ) {
      celebrateStage2Outcome(lastRoll.status, lastRoll.isExact, lastRoll.timestamp);
    }
  }, [gachaState, activeStage, clearRemoteStage2Timers, scheduleStage2NumberRoll, celebrateStage2Outcome]);

  const handleStage2SeekerComplete = useCallback(async () => {
    const pending = pendingStage2RollRef.current;
    if (pending) {
      pendingStage2RollRef.current = null;
      localStage2RollIdRef.current = null;
      setStage2Seeker(null);
      await persistGachaState({
        ...pending.nextGachaState,
        stage2: {
          ...(pending.nextGachaState?.stage2 || {}),
          liveRoll: null,
        },
      });
      celebrateStage2Outcome(
        pending.status,
        pending.winner?.isExact,
        pending.nextGachaState?.stage2?.lastRoll?.timestamp || `local_${Date.now()}`
      );
      return;
    }

    if (remoteStage2RollIdRef.current) {
      remoteStage2RollIdRef.current = null;
      setStage2Seeker(null);
      const lr = latestStage2LastRollRef.current;
      if (lr?.timestamp) {
        celebrateStage2Outcome(lr.status, lr.isExact, lr.timestamp);
      }
    }
  }, [persistGachaState, celebrateStage2Outcome]);

  const handleStage2Roll = () => {
    if (!isAdmin || !gachaState || isRollingNumber || isSeekingWinner || isSpotlightRunning) return;
    setActionError('');
    pendingStage2RollRef.current = null;
    setStage2Seeker(null);

    const finalNumber = Math.floor(Math.random() * 99) + 1;
    const testEval = evaluateStage2Roll(gachaState, finalNumber);
    if (!testEval.ok) {
      setActionError(testEval.reason || 'Vui lòng kiểm tra lại các số dự đoán.');
      return;
    }

    const rollId = `s2r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const lastRollNext = testEval.nextGachaState?.stage2?.lastRoll || {};
    const targetPlayerIds =
      testEval.status === 'resolved'
        ? [String(lastRollNext.winnerId)]
        : (lastRollNext.tiedPlayerIds || []).map(String);
    const eligiblePlayerIds = (lastRollNext.diffs || []).map((d) => String(d.playerId));

    localStage2RollIdRef.current = rollId;
    seenStage2RollIdRef.current = rollId;
    setIsRollingNumber(true);

    // Phát tín hiệu quay số trực tiếp cho các máy người xem ngay khi bắt đầu
    persistGachaState({
      ...gachaState,
      stage2: {
        ...(gachaState.stage2 || {}),
        inputUnlocked: false,
        liveRoll: {
          rollId,
          finalNumber,
          status: testEval.status,
          targetPlayerIds,
          eligiblePlayerIds,
          startedAt: Date.now(),
        },
      },
    });

    scheduleStage2NumberRoll(
      finalNumber,
      () => {
        pendingStage2RollRef.current = testEval;
        stage2SeekerSeqRef.current += 1;
        setStage2Seeker({
          seq: stage2SeekerSeqRef.current,
          finalNumber,
          targetPlayerIds,
          eligiblePlayerIds,
          status: testEval.status,
        });
      },
      registerTimer
    );
  };

  // Đèn định đoạt khi có hòa khoảng cách
  const handleRunSpotlightTieBreak = () => {
    const lastRoll = gachaState?.stage2?.lastRoll;
    if (!isAdmin || !lastRoll || lastRoll.status !== 'tie' || isSeekingWinner || isSpotlightRunning) return;
    const tiedIds = (lastRoll.tiedPlayerIds || []).map(String);
    if (tiedIds.length < 2) return;

    setIsSpotlightRunning(true);
    const chosenIndex = Math.floor(Math.random() * tiedIds.length);
    const chosenWinnerId = tiedIds[chosenIndex];

    const totalSteps = tiedIds.length * 4 + chosenIndex + 1;
    let elapsed = 0;

    for (let step = 0; step < totalSteps; step += 1) {
      const currentId = tiedIds[step % tiedIds.length];
      const progress = step / Math.max(1, totalSteps - 1);
      const stepDelay = 95 + Math.pow(progress, 2.2) * 340;
      const fireAt = elapsed;
      elapsed += stepDelay;

      registerTimer(
        setTimeout(() => {
          setSpotlightPlayerId(currentId);
          if (soundEnabled) {
            playTick(audioCtxRef, 680 - progress * 200, 0.055, 0.055);
          }
        }, fireAt)
      );
    }

    registerTimer(
      setTimeout(async () => {
        const resolved = resolveStage2TieBySpotlight(gachaState, chosenWinnerId);
        setIsSpotlightRunning(false);
        setSpotlightPlayerId(null);
        if (resolved.ok) {
          await persistGachaState(resolved.nextGachaState);
          if (soundEnabled) {
            playGiveawayWin(audioCtxRef, resolved.winner?.isExact);
          }
          launchConfetti(5, ['#fff9db', '#ffd966', '#e879f9', '#c084fc', '#ffffff']);
        }
      }, elapsed + 220)
    );
  };

  const handleCancelTieReroll = async () => {
    if (!isAdmin || !gachaState) return;
    const nextState = cancelStage2TieForReroll(gachaState);
    setRollingDisplayNumber(null);
    await persistGachaState(nextState);
  };

  const handleNextStage2Round = async () => {
    if (!isAdmin || !gachaState) return;
    setRollingDisplayNumber(null);
    const nextState = prepareNextStage2Round(gachaState);
    await persistGachaState(nextState);
  };

  // ================= QUẢN TRỊ & RESET =================
  const handleSaveConfig = async ({
    players: nextPlayers,
    prizes: nextPrizes,
    rarityRates: nextRates,
    stage1ExtraPlayers,
  }) => {
    if (!isAdmin || !gachaState || !tournament) return;
    let nextSelected = gachaState.stage2?.selectedPrizeId;
    if (!nextPrizes.some((p) => p.id === nextSelected && p.remaining > 0)) {
      nextSelected = pickDefaultNextStage2Prize(nextPrizes)?.id || null;
    }

    const nextStage1Guests =
      stage1ExtraPlayers !== undefined
        ? normalizeStage1ExtraPlayers(stage1ExtraPlayers)
        : normalizeStage1ExtraPlayers(gachaState.stage1?.extraPlayers);
    const validStage1Ids = new Set([
      ...nextPlayers.map((p) => String(p.id)),
      ...nextStage1Guests.map((g) => String(g.id)),
    ]);
    const prevActiveId = gachaState.stage1?.activePlayerId
      ? String(gachaState.stage1.activePlayerId)
      : null;
    const nextActivePlayerId =
      prevActiveId && validStage1Ids.has(prevActiveId) ? prevActiveId : null;

    const nextGachaState = {
      ...gachaState,
      players: nextPlayers,
      prizes: nextPrizes,
      rarityRates: nextRates,
      stage1: {
        ...(gachaState.stage1 || {}),
        activePlayerId: nextActivePlayerId,
        extraPlayers: nextStage1Guests,
      },
      stage2: {
        ...(gachaState.stage2 || {}),
        selectedPrizeId: nextSelected,
      },
    };

    // Đồng bộ ngược tên tuyển thủ sang danh sách đội Bảng điểm (không thay đổi thứ tự đội)
    const prevTeams = Array.isArray(tournament.teams) ? tournament.teams : [];
    const prevGachaById = new Map(
      (Array.isArray(gachaState.players) ? gachaState.players : []).map((p) => [
        String(p.id),
        p,
      ])
    );
    const claimedPlayerIds = new Set();
    const syncedTeams = prevTeams.map((team, teamIdx) => {
      const slot1Id = `p${teamIdx * 2 + 1}`;
      const slot2Id = `p${teamIdx * 2 + 2}`;
      const oldP1 = String(team.player1 || '').trim().toLowerCase();
      const oldP2 = String(team.player2 || '').trim().toLowerCase();

      const members = nextPlayers.filter(
        (p) =>
          !claimedPlayerIds.has(String(p.id)) &&
          p?.teamId != null &&
          Number(p.teamId) === Number(team.id)
      );
      if (members.length < 2) {
        nextPlayers.forEach((p) => {
          if (
            !claimedPlayerIds.has(String(p.id)) &&
            !members.includes(p) &&
            (p?.id === slot1Id || p?.id === slot2Id)
          ) {
            members.push(p);
          }
        });
      }
      if (members.length === 0) return team;

      const getOldName = (p) =>
        String(prevGachaById.get(String(p.id))?.name || '').trim().toLowerCase();

      let m1 = members.find((p) => oldP1 !== '' && getOldName(p) === oldP1);
      let m2 = members.find((p) => p !== m1 && oldP2 !== '' && getOldName(p) === oldP2);
      if (!m1) m1 = members.find((p) => p !== m2 && p.id === slot1Id);
      if (!m2) m2 = members.find((p) => p !== m1 && p.id === slot2Id);
      if (!m1) m1 = members.find((p) => p !== m2);
      if (!m2) m2 = members.find((p) => p !== m1);

      if (m1) claimedPlayerIds.add(String(m1.id));
      if (m2) claimedPlayerIds.add(String(m2.id));

      return {
        ...team,
        player1: m1 ? String(m1.name || team.player1).trim() : team.player1,
        player2: m2 ? String(m2.name || team.player2).trim() : team.player2,
        player1Avatar: m1 ? (m1.avatar || null) : (team.player1Avatar || null),
        player2Avatar: m2 ? (m2.avatar || null) : (team.player2Avatar || null),
      };
    });

    const existingLegacyPlayers = Array.isArray(tournament.players) ? tournament.players : [];
    const syncedLegacyPlayers = existingLegacyPlayers.map((player) => {
      const teamIdx = syncedTeams.findIndex((t) => Number(t.id) === Number(player.teamId));
      if (teamIdx === -1) return player;
      const team = syncedTeams[teamIdx];
      if (Number(player.id) === teamIdx * 2 + 1) {
        return { ...player, name: team.player1, teamName: team.teamName, avatar: team.player1Avatar || null };
      }
      if (Number(player.id) === teamIdx * 2 + 2) {
        return { ...player, name: team.player2, teamName: team.teamName, avatar: team.player2Avatar || null };
      }
      return { ...player, teamName: team.teamName };
    });

    try {
      await saveTournamentData({
        ...tournament,
        teams: syncedTeams,
        players: syncedLegacyPlayers,
        gachaState: nextGachaState,
      });
    } catch (err) {
      setActionError(err?.message || 'Không thể lưu cấu hình rút thăm.');
    }
  };

  const handleConfirmReset = async (restoreDefaults = false) => {
    if (!isAdmin || !gachaState) return;
    clearAllTimers();
    pendingStage1DrawRef.current = null;
    localStage1DrawIdRef.current = null;
    remoteStage1OpeningRef.current = null;
    if (remoteStage1SafetyTimerRef.current) {
      clearTimeout(remoteStage1SafetyTimerRef.current);
      remoteStage1SafetyTimerRef.current = null;
    }
    pendingStage2RollRef.current = null;
    localStage2RollIdRef.current = null;
    remoteStage2RollIdRef.current = null;
    clearRemoteStage2Timers();
    setStage2Seeker(null);
    setIsDrawingStage1(false);
    setIsRollingNumber(false);
    setIsSpotlightRunning(false);
    setSpotlightPlayerId(null);
    setRollingDisplayNumber(null);
    setStage1Reveal(null);
    setActiveCutscene(null);
    setRevealFlash(null);
    setActionError('');
    setShowResetModal(false);
    setShowConfigModal(false);

    const resetState = createResetGachaState(
      gachaState.players,
      gachaState.prizes,
      gachaState.rarityRates,
      restoreDefaults,
      gachaState.stage1?.extraPlayers,
      tournament?.teams
    );
    await persistGachaState(resetState);
  };

  // ================= XÁC THỰC BTC =================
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

  const undoPreview = useMemo(() => {
    if (!gachaState) return null;
    if (activeStage === 'stage1') {
      if (stage1History.length === 0) return null;
      const last = stage1History[stage1History.length - 1];
      return {
        kind: 'stage1',
        title: 'Hoàn tác lượt Rút thăm vừa rồi?',
        targetLabel: `${last.playerName} — ${last.prizeName}`,
        detail: `Gỡ khỏi lịch sử, cộng lại +1 "${last.prizeName}" vào kho quà và trả lượt quay cho ${last.playerName}.`,
        entry: last,
      };
    }

    if (gachaState.stage2?.lastRoll?.status === 'tie') {
      return {
        kind: 'stage2_tie',
        title: 'Hủy kết quả hòa hiện tại?',
        targetLabel: `Số ${gachaState.stage2.lastRoll.rolledNumber} (đang hòa)`,
        detail: 'Hủy lượt quay hòa vừa rồi và giữ nguyên số dự đoán của mọi người để quay lại.',
      };
    }

    if (stage2History.length === 0) return null;
    const last = stage2History[stage2History.length - 1];
    return {
      kind: 'stage2',
      title: 'Hoàn tác lượt Giveaway vừa rồi?',
      targetLabel: `${last.playerName} — ${last.prizeName}`,
      detail: `Gỡ khỏi lịch sử, cộng lại +1 "${last.prizeName}" vào kho quà và hoàn lại lượt cho ${last.playerName}.`,
      entry: last,
    };
  }, [gachaState, activeStage, stage1History, stage2History]);

  const handleConfirmUndo = async () => {
    if (!isAdmin || !gachaState || !undoPreview) return;
    setShowUndoModal(false);
    setActionError('');

    if (undoPreview.kind === 'stage1') {
      const res = undoLastStage1Draw(gachaState);
      if (!res.ok) {
        setActionError(res.reason || 'Không thể hoàn tác lượt rút thăm.');
        return;
      }
      pendingStage1DrawRef.current = null;
      localStage1DrawIdRef.current = null;
      remoteStage1OpeningRef.current = null;
      if (remoteStage1SafetyTimerRef.current) {
        clearTimeout(remoteStage1SafetyTimerRef.current);
        remoteStage1SafetyTimerRef.current = null;
      }
      setIsDrawingStage1(false);
      setStage1Reveal(null);
      await persistGachaState(res.nextGachaState);
      return;
    }

    if (undoPreview.kind === 'stage2_tie') {
      pendingStage2RollRef.current = null;
      localStage2RollIdRef.current = null;
      remoteStage2RollIdRef.current = null;
      clearRemoteStage2Timers();
      setStage2Seeker(null);
      setIsRollingNumber(false);
      setRollingDisplayNumber(null);
      await persistGachaState(cancelStage2TieForReroll(gachaState));
      return;
    }

    const res = undoLastStage2Win(gachaState);
    if (!res.ok) {
      setActionError(res.reason || 'Không thể hoàn tác lượt Giveaway.');
      return;
    }
    pendingStage2RollRef.current = null;
    localStage2RollIdRef.current = null;
    remoteStage2RollIdRef.current = null;
    clearRemoteStage2Timers();
    setStage2Seeker(null);
    setIsRollingNumber(false);
    setRollingDisplayNumber(null);
    await persistGachaState(res.nextGachaState);
  };

  const handleLockAdmin = async () => {
    await signOutAdmin();
    setIsAdmin(false);
    setShowConfigModal(false);
    setShowUndoModal(false);
  };

  const stage1NextPlayer = getNextStage1Player(stage1Players, gachaState?.stage1);

  const tierGroups = groupedPrizes.filter(({ items }) => items.length > 0);
  const TIER_STYLES = {
    tier4: {
      pillLabel: 'T4',
      subLabel: 'Cực Hiếm',
      dot: '#ffd97d',
      rgb: '255, 217, 125',
      labelClass: 'text-[#ffeba8]',
      barColor: 'linear-gradient(90deg, #ffe9a8 0%, #e5a93b 100%)',
      rateClass: 'text-[#ffeba8] [text-shadow:0_2px_6px_rgba(0,0,0,0.98),0_0_16px_rgba(255,214,102,0.48)]',
    },
    tier3: {
      pillLabel: 'T3',
      subLabel: 'Hiếm',
      dot: '#c79cf7',
      rgb: '199, 156, 247',
      labelClass: 'text-[#eddfff]',
      barColor: 'linear-gradient(90deg, #e7c5ff 0%, #a855f7 100%)',
      rateClass: 'text-[#efe2ff] [text-shadow:0_2px_6px_rgba(0,0,0,0.98),0_0_16px_rgba(192,132,252,0.48)]',
    },
    tier2: {
      pillLabel: 'T2',
      subLabel: 'Khá',
      dot: '#38bdf8',
      rgb: '38, 156, 255',
      labelClass: 'text-[#93ddff]',
      barColor: 'linear-gradient(90deg, #7dd3fc 0%, #0ea5e9 100%)',
      rateClass: 'text-[#a5e3ff] [text-shadow:0_2px_6px_rgba(0,0,0,0.98),0_0_16px_rgba(38,156,255,0.55)]',
    },
    tier1: {
      pillLabel: 'T1',
      subLabel: 'Thường',
      dot: '#6ee7b7',
      rgb: '110, 231, 183',
      labelClass: 'text-[#baf7dc]',
      barColor: 'linear-gradient(90deg, #baf7dc 0%, #34d399 100%)',
      rateClass: 'text-[#c4fae2] [text-shadow:0_2px_6px_rgba(0,0,0,0.98),0_0_16px_rgba(52,211,153,0.42)]',
    },
  };

  const renderPrizeListBody = () => (
    <div className="tyhb-hide-scrollbar min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-2 2xl:space-y-4 [@media(min-height:840px)]:space-y-3.5">
      {tierGroups.map(({ rarity, meta, items, remaining }) => {
        const tierStyle = TIER_STYLES[rarity] || TIER_STYLES.tier1;
        const tierEmpty = remaining <= 0;
        const tierRate = effectiveRates[rarity] ?? 0;
        const tierHit = Boolean(prizeFx?.hitRarities?.includes(rarity));
        const rateChanged = Boolean(prizeFx?.changedRateRarities?.includes(rarity));

        return (
          <section key={rarity} className={tierEmpty && !tierHit ? 'opacity-58' : ''}>
            {/* Đầu mục Tier thoáng không đóng hộp: chấm ngọc + nhãn trái, % lớn đậm nét phải, vạch tỉ lệ rõ */}
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 2xl:gap-2">
                <span className="relative flex h-2 w-2 shrink-0 items-center justify-center 2xl:h-2.5 2xl:w-2.5">
                  {tierHit && (
                    <span
                      key={`ping-${prizeFx.seq}-${rarity}`}
                      aria-hidden="true"
                      className="tyhb-tier-dot-ping pointer-events-none absolute inset-0 rounded-full"
                      style={{
                        border: `1.5px solid ${tierStyle.dot}`,
                        boxShadow: `0 0 12px ${tierStyle.dot}`,
                      }}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="h-full w-full rounded-full"
                    style={{
                      backgroundColor: tierEmpty ? 'rgba(255,255,255,0.34)' : tierStyle.dot,
                      boxShadow: tierEmpty ? 'none' : `0 0 10px ${tierStyle.dot}`,
                    }}
                  />
                </span>
                <span
                  className={`tyhb-prize-stroke text-[11px] font-bold tracking-[0.12em] uppercase 2xl:text-[13px] ${
                    tierEmpty ? 'text-white/50' : tierStyle.labelClass
                  }`}
                >
                  {tierStyle.pillLabel}
                </span>
                <span
                  className={`tyhb-prize-stroke hidden truncate text-[10px] font-medium tracking-[0.06em] uppercase 2xl:inline 2xl:text-[11.5px] ${
                    tierEmpty ? 'text-white/38' : 'text-[#f4ebd3]/82'
                  }`}
                >
                  · {tierStyle.subLabel}
                </span>
              </div>

              {activeStage === 'stage1' ? (
                <span
                  key={rateChanged ? `rate-${prizeFx.seq}-${rarity}` : `rate-${rarity}`}
                  className={`tyhb-prize-stroke inline-block shrink-0 origin-right font-sans text-[16px] font-extrabold leading-none tracking-tight tabular-nums xl:text-[18px] 2xl:text-[23px] ${
                    tierEmpty ? 'text-white/45' : tierStyle.rateClass
                  } ${rateChanged ? 'tyhb-rate-bump' : ''}`}
                >
                  {tierRate}%
                </span>
              ) : (
                <span
                  key={tierHit ? `rem-${prizeFx.seq}-${rarity}` : `rem-${rarity}`}
                  className={`tyhb-prize-stroke inline-block shrink-0 origin-right text-[12px] font-bold leading-none tabular-nums 2xl:text-[15px] ${
                    tierEmpty ? 'text-white/45' : tierStyle.rateClass
                  } ${tierHit ? 'tyhb-rate-bump' : ''}`}
                >
                  còn {remaining}
                </span>
              )}
            </div>

            {/* Thanh tỉ lệ rõ nét thay cho khung hộp (GPU scaleX) */}
            <div className="relative mt-1 mb-1 h-[3px] w-full overflow-hidden rounded-full bg-white/18 shadow-[inset_0_1px_2px_rgba(0,0,0,0.6)] 2xl:mt-1.5 2xl:mb-2 2xl:h-[3.5px]">
              <div
                className="h-full w-full origin-left rounded-full transition-transform duration-500"
                style={{
                  transform: `scaleX(${
                    activeStage === 'stage1'
                      ? Math.max(tierEmpty ? 0 : 0.05, Math.min(1, (Number(tierRate) || 0) / 100))
                      : tierEmpty
                        ? 0
                        : 1
                  })`,
                  willChange: 'transform',
                  background: tierEmpty ? 'rgba(255,255,255,0.2)' : tierStyle.barColor,
                  boxShadow: tierEmpty ? 'none' : `0 0 8px ${tierStyle.dot}80`,
                }}
              />
              {(tierHit || rateChanged) && (
                <span
                  key={`bar-${prizeFx.seq}-${rarity}`}
                  aria-hidden="true"
                  className="tyhb-bar-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2"
                  style={{
                    background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.92), ${tierStyle.dot}, transparent)`,
                  }}
                />
              )}
            </div>

            {/* Danh sách món quà không khung — tách nền rõ nhưng vẫn nhẹ hơn % */}
            <div className="space-y-0.5 pl-1 2xl:space-y-1.5 2xl:pl-1.5">
              {items.map((prize) => {
                const outOfStock = (Number(prize.remaining) || 0) <= 0;
                const hitDelta = prizeFx?.hitPrizeIds?.[prize.id] || 0;
                const isHit = hitDelta > 0;
                const isSelectedForS2 =
                  activeStage === 'stage2' &&
                  gachaState?.stage2?.selectedPrizeId === prize.id &&
                  !outOfStock;

                return (
                  <button
                    key={prize.id}
                    type="button"
                    disabled={!isAdmin || activeStage !== 'stage2' || outOfStock || isRollingNumber || isSeekingWinner}
                    onClick={() => {
                      handleSelectStage2Prize(prize.id);
                      setShowPrizeDrawer(false);
                    }}
                    title={`${meta.label} · ${prize.name} (còn ${prize.remaining}/${prize.total})`}
                    className={`relative flex w-full items-center gap-2 overflow-visible rounded-lg px-1 py-[2.5px] text-left transition 2xl:gap-2.5 2xl:px-1.5 2xl:py-1 [@media(min-height:840px)]:py-1 ${
                      isSelectedForS2
                        ? 'bg-[#e9c27a]/22 ring-1 ring-[#e9c27a]/75 shadow-[0_0_14px_rgba(233,194,122,0.22)]'
                        : outOfStock && !isHit
                          ? 'opacity-62'
                          : isAdmin && activeStage === 'stage2'
                            ? 'cursor-pointer hover:bg-white/[0.08]'
                            : 'cursor-default'
                    }`}
                  >
                    {isHit && (
                      <>
                        <span
                          key={`glow-${prizeFx.seq}-${prize.id}`}
                          aria-hidden="true"
                          className="tyhb-prize-row-glow pointer-events-none absolute -inset-x-1 inset-y-0 rounded-lg"
                          style={{
                            background: `rgba(${tierStyle.rgb}, 0.24)`,
                            boxShadow: `0 0 18px rgba(${tierStyle.rgb}, 0.42), inset 0 0 0 1px rgba(${tierStyle.rgb}, 0.78)`,
                            willChange: 'opacity',
                          }}
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -inset-x-1 inset-y-0 overflow-hidden rounded-lg"
                        >
                          <span
                            key={`sweep-${prizeFx.seq}-${prize.id}`}
                            className="tyhb-prize-row-sweep absolute inset-y-0 left-0 w-3/4"
                            style={{
                              background: `linear-gradient(90deg, transparent 0%, rgba(${tierStyle.rgb}, 0.42) 38%, rgba(255,255,255,0.72) 52%, rgba(${tierStyle.rgb}, 0.34) 68%, transparent 100%)`,
                            }}
                          />
                        </span>
                      </>
                    )}

                    <span
                      key={isHit ? `thumb-${prizeFx.seq}-${prize.id}` : `thumb-${prize.id}`}
                      className={`relative z-10 shrink-0 ${isHit ? 'tyhb-thumb-pop' : ''}`}
                      style={isHit ? { '--tier-dot': tierStyle.dot } : undefined}
                    >
                      <PrizeThumbnail
                        image={prize.image}
                        name={prize.name}
                        rarity={prize.rarity}
                        size="xs"
                        frameless
                        className="!h-6 !w-6 shrink-0 rounded-md bg-black/32 p-[2px] 2xl:!h-9 2xl:!w-9 [@media(min-height:840px)]:!h-7 [@media(min-height:840px)]:!w-7"
                      />
                    </span>

                    <p
                      className={`tyhb-prize-stroke relative z-10 min-w-0 flex-1 truncate text-[11px] font-semibold leading-tight xl:text-[11.5px] 2xl:line-clamp-2 2xl:whitespace-normal 2xl:text-[13.5px] 2xl:leading-snug [@media(min-height:840px)]:line-clamp-2 [@media(min-height:840px)]:whitespace-normal ${
                        isHit
                          ? 'text-white'
                          : outOfStock
                            ? 'text-[#cbd5d1]/62 line-through'
                            : 'text-[#f5eedc]/92'
                      }`}
                    >
                      {prize.name}
                    </p>

                    <span className="relative z-10 shrink-0">
                      {isHit && (
                        <span
                          key={`minus-${prizeFx.seq}-${prize.id}`}
                          aria-hidden="true"
                          className="tyhb-float-minus pointer-events-none absolute -top-1 right-0 z-20 text-[11px] font-extrabold whitespace-nowrap tabular-nums [text-shadow:0_2px_6px_rgba(0,0,0,0.95)] 2xl:text-[13px]"
                          style={{ color: tierStyle.dot }}
                        >
                          -{hitDelta}
                        </span>
                      )}
                      <span
                        key={isHit ? `qty-${prizeFx.seq}-${prize.id}` : `qty-${prize.id}`}
                        className={`inline-block rounded border px-1 py-[0.5px] text-[9.5px] font-semibold tabular-nums [text-shadow:0_1px_3px_rgba(0,0,0,0.95)] 2xl:px-1.5 2xl:text-[11px] ${
                          isHit
                            ? 'tyhb-qty-flip border-[#fff3c4] bg-[#041b18]/92 text-white'
                            : outOfStock
                              ? 'border-white/10 bg-black/45 text-white/45'
                              : 'border-[#f0cf82]/30 bg-[#021012]/58 text-[#f6dc96]/90'
                        }`}
                        style={
                          isHit
                            ? {
                                borderColor: tierStyle.dot,
                                boxShadow: `0 0 14px rgba(${tierStyle.rgb}, 0.78)`,
                              }
                            : undefined
                        }
                      >
                        ×{prize.remaining}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );

  return (
    <section className="relative flex min-h-dvh flex-col overflow-x-hidden bg-[#061f22] px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:pt-2.5 lg:h-dvh lg:overflow-hidden">
      {/* Nền hồ sen đêm trăng sạch (đã bỏ đài sen giữa hồ, cây đèn lồng cạnh Morgana, rương và cá koi tĩnh) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'url(/landing/img/gacha/stage-bg-moonlit-lotus.png) center center / cover no-repeat, #061f22',
        }}
      />
      {/* Lớp phủ sương tối rất mảnh hai mép trái/phải và trên/dưới để Kho quà & Thứ tự mở nổi tự nhiên không cần đóng khung */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(4, 20, 22, 0.52) 0%, rgba(4, 20, 22, 0.28) 18%, rgba(4, 20, 22, 0) 32%, rgba(4, 20, 22, 0) 74%, rgba(4, 20, 22, 0.28) 100%), linear-gradient(180deg, rgba(4, 22, 24, 0.34) 0%, rgba(4, 22, 24, 0) 14%, rgba(4, 22, 24, 0) 80%, rgba(3, 16, 18, 0.32) 100%)',
        }}
      />
      {/* Lớp sương ngọc tỏa hình elip êm phía sau Kho quà (không viền/không mảng đen dọc) */}
      {showPrizePanel && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -top-16 -left-24 z-0 hidden h-[680px] w-[440px] lg:block xl:h-[700px] xl:w-[460px] 2xl:h-[940px] 2xl:w-[580px]"
          style={{
            background:
              'radial-gradient(ellipse at 44% 46%, rgba(4, 24, 28, 0.64) 0%, rgba(4, 24, 28, 0.40) 42%, rgba(4, 24, 28, 0.12) 68%, transparent 86%)',
          }}
        />
      )}
      <style>{`
        @keyframes gachaChestShake {
          0%, 100% { transform: translate(0, 0) scale(1); }
          20% { transform: translate(-4px, -2px) scale(1.03); }
          40% { transform: translate(4px, 2px) scale(1.04); }
          60% { transform: translate(-4px, 1px) scale(1.03); }
          80% { transform: translate(3px, -2px) scale(1.02); }
        }
        @keyframes gachaRevealPop {
          0% { transform: scale(0.86); opacity: 0; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes gachaLegendaryPop {
          0% { transform: scale(0.78); opacity: 0; }
          65% { transform: scale(1.03); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes gachaWinnerUltraGlow {
          0%, 100% {
            box-shadow: 0 0 28px rgba(255, 232, 148, 0.55), 0 0 64px rgba(233, 194, 122, 0.35), inset 0 0 24px rgba(255, 245, 196, 0.16);
          }
          50% {
            box-shadow: 0 0 44px rgba(255, 245, 196, 0.85), 0 0 92px rgba(233, 194, 122, 0.55), inset 0 0 36px rgba(255, 248, 210, 0.28);
          }
        }
        @keyframes gachaPlayerGlowBtn {
          0%, 100% {
            box-shadow: 0 0 18px rgba(52, 211, 153, 0.55), 0 0 32px rgba(233, 194, 122, 0.35);
          }
          50% {
            box-shadow: 0 0 30px rgba(110, 231, 183, 0.85), 0 0 56px rgba(233, 194, 122, 0.65);
          }
        }
        @keyframes gachaNumberSupernova {
          0%, 100% {
            text-shadow: 0 0 28px rgba(255,255,255,0.9), 0 0 64px rgba(255,235,160,0.75), 0 0 120px rgba(233,194,122,0.55);
            transform: scale(1);
          }
          50% {
            text-shadow: 0 0 40px rgba(255,255,255,1), 0 0 88px rgba(255,242,190,0.95), 0 0 156px rgba(233,194,122,0.75);
            transform: scale(1.03);
          }
        }
        @keyframes gachaMegaRadiance {
          0%, 100% {
            background: radial-gradient(circle, rgba(255, 244, 196, 0.42) 0%, rgba(233, 194, 122, 0.2) 40%, transparent 72%);
            transform: translate(-50%, -50%) scale(0.96);
          }
          50% {
            background: radial-gradient(circle, rgba(255, 250, 224, 0.62) 0%, rgba(233, 194, 122, 0.32) 42%, transparent 74%);
            transform: translate(-50%, -50%) scale(1.08);
          }
        }
        @keyframes gachaUnlockPulse {
          0%, 100% { box-shadow: 0 0 12px rgba(110, 231, 183, 0.35); }
          50% { box-shadow: 0 0 22px rgba(110, 231, 183, 0.7); }
        }
        @keyframes gachaFlashFade {
          0% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes gachaChestFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-7px); }
        }
        @keyframes gachaRipplePulse {
          0%, 100% { transform: translate(-50%, 0) scaleX(0.95) scaleY(0.92); opacity: 0.6; }
          50% { transform: translate(-50%, 0) scaleX(1.06) scaleY(1.04); opacity: 0.95; }
        }
        @keyframes gachaDrawerIn {
          0% { transform: translateX(100%); opacity: 0.6; }
          100% { transform: translateX(0); opacity: 1; }
        }
        .gacha-chest-shake { animation: gachaChestShake 0.45s ease-in-out infinite; }
        .gacha-chest-float { animation: gachaChestFloat 3.6s ease-in-out infinite; }
        .gacha-ripple-pulse { animation: gachaRipplePulse 2.8s ease-in-out infinite; }
        .gacha-drawer-in { animation: gachaDrawerIn 0.28s cubic-bezier(0.2, 0.9, 0.25, 1) both; }
        .gacha-reveal-pop { animation: gachaRevealPop 0.42s cubic-bezier(0.2, 0.9, 0.25, 1) both; }
        .gacha-legendary-pop { animation: gachaLegendaryPop 0.5s cubic-bezier(0.18, 0.92, 0.2, 1) both; }
        .gacha-winner-ultra-glow { animation: gachaWinnerUltraGlow 1.7s ease-in-out infinite; }
        .gacha-player-glow-btn { animation: gachaPlayerGlowBtn 1.6s ease-in-out infinite; }
        .gacha-number-supernova { animation: gachaNumberSupernova 1.5s ease-in-out infinite; }
        .gacha-mega-radiance { animation: gachaMegaRadiance 1.9s ease-in-out infinite; }
        .gacha-unlock-pulse { animation: gachaUnlockPulse 1.6s ease-in-out infinite; }
        .gacha-flash-fade { animation: gachaFlashFade 0.55s ease-out forwards; }
        .tyhb-prize-stroke {
          paint-order: stroke fill;
          -webkit-text-stroke: 2.2px rgba(2, 16, 19, 0.88);
          text-shadow: 0 2px 8px rgba(0, 0, 0, 0.95), 0 0 14px rgba(2, 16, 19, 0.82);
        }
        @keyframes tyhbPrizeRowSweep {
          0% { transform: translateX(-115%) skewX(-18deg); opacity: 0; }
          22% { opacity: 1; }
          100% { transform: translateX(185%) skewX(-18deg); opacity: 0; }
        }
        @keyframes tyhbPrizeRowGlow {
          0% { opacity: 0; }
          24% { opacity: 1; }
          100% { opacity: 0; }
        }
        @keyframes tyhbThumbPop {
          0% { transform: scale(1) rotate(0deg); }
          35% { transform: scale(1.28) rotate(-5deg); }
          68% { transform: scale(0.96) rotate(2deg); }
          100% { transform: scale(1) rotate(0deg); }
        }
        @keyframes tyhbQtyFlip {
          0% { transform: scale(1); }
          34% { transform: scale(1.36); }
          66% { transform: scale(0.94); }
          100% { transform: scale(1); }
        }
        @keyframes tyhbFloatMinus {
          0% { transform: translateY(4px) scale(0.75); opacity: 0; }
          22% { transform: translateY(-10px) scale(1.15); opacity: 1; }
          68% { transform: translateY(-18px) scale(1.05); opacity: 1; }
          100% { transform: translateY(-28px) scale(0.92); opacity: 0; }
        }
        @keyframes tyhbTierDotPing {
          0% { transform: scale(1); opacity: 0.92; }
          100% { transform: scale(3.4); opacity: 0; }
        }
        @keyframes tyhbBarShimmer {
          0% { transform: translateX(-110%); opacity: 0; }
          25% { opacity: 1; }
          100% { transform: translateX(220%); opacity: 0; }
        }
        @keyframes tyhbRateBump {
          0% { transform: scale(1); }
          38% { transform: scale(1.26); }
          100% { transform: scale(1); }
        }
        .tyhb-prize-row-sweep { animation: tyhbPrizeRowSweep 0.95s cubic-bezier(0.2, 0.85, 0.25, 1) both; }
        .tyhb-prize-row-glow { animation: tyhbPrizeRowGlow 1.45s ease-out both; }
        .tyhb-thumb-pop { will-change: transform; animation: tyhbThumbPop 0.75s cubic-bezier(0.18, 1.3, 0.3, 1) both; }
        .tyhb-qty-flip { animation: tyhbQtyFlip 0.65s cubic-bezier(0.18, 1.3, 0.3, 1) both; }
        .tyhb-float-minus { animation: tyhbFloatMinus 1.25s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .tyhb-tier-dot-ping { animation: tyhbTierDotPing 0.9s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .tyhb-bar-shimmer { animation: tyhbBarShimmer 0.95s ease-out both; }
        .tyhb-rate-bump { will-change: transform; animation: tyhbRateBump 0.65s cubic-bezier(0.2, 1.3, 0.35, 1) both; }
        @keyframes tyhbGaEntryPop {
          0% { transform: scale(0.72) translateY(-10px); opacity: 0; }
          65% { transform: scale(1.06) translateY(0); opacity: 1; }
          100% { transform: scale(1) translateY(0); opacity: 1; }
        }
        @keyframes tyhbGaBeaconGlow {
          0%, 100% {
            box-shadow: 0 0 18px rgba(233, 194, 122, 0.55), 0 0 38px rgba(217, 69, 43, 0.38), inset 0 1px 0 rgba(255, 245, 200, 0.55);
          }
          50% {
            box-shadow: 0 0 28px rgba(255, 232, 148, 0.92), 0 0 58px rgba(224, 71, 58, 0.62), inset 0 1px 0 rgba(255, 250, 224, 0.85);
          }
        }
        @keyframes tyhbGaShimmer {
          0% { transform: translateX(-140%) skewX(-22deg); }
          55%, 100% { transform: translateX(260%) skewX(-22deg); }
        }
        .tyhb-ga-entry { animation: tyhbGaEntryPop 0.55s cubic-bezier(0.18, 1.25, 0.32, 1) both; }
        .tyhb-ga-beacon { animation: tyhbGaBeaconGlow 2.1s ease-in-out infinite; }
        .tyhb-ga-shimmer { animation: tyhbGaShimmer 2.8s cubic-bezier(0.22, 0.8, 0.32, 1) infinite; }
      `}</style>

      <LandingDefs />
      <LanternCanvas
        count={3}
        paused={isDrawingStage1 || isRollingNumber || isSeekingWinner || isSpotlightRunning}
        opacity={0.28}
      />

      {/* Canvas pháo giấy / pháo hoa */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-[80] h-full w-full"
      />

      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1880px] flex-1 flex-col gap-2.5 sm:gap-3">
        {/* ================= HEADER CỔ PHONG (TIÊU ĐỀ LỆCH TRÁI GIỐNG ẢNH MẪU) ================= */}
        <header className="relative z-40 flex flex-wrap items-center justify-between gap-2 pb-1.5 sm:gap-4 sm:pb-2">
          {/* Trái: Nút quay lại + | + Tên sự kiện + đường chỉ vàng kéo mờ phải */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Link
              to="/admin"
              aria-label="Trang quản trị"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e9c27a]/48 bg-[#082b29]/82 text-[#fff4d6] transition hover:border-[#ffe49e] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
            <span
              aria-hidden="true"
              className="hidden h-4 w-px shrink-0 bg-[#e9c27a]/45 sm:inline-block"
            />
            <h1 className="hidden truncate font-['Chonburi','Maitree',serif] text-sm font-normal tracking-[0.14em] text-[#fff1c9] uppercase [text-shadow:0_2px_12px_rgba(0,0,0,0.82),0_0_18px_rgba(233,194,122,0.34)] sm:block sm:text-base xl:text-lg">
              Thịnh Yến Hợp Bích
            </h1>
            <span
              aria-hidden="true"
              className="hidden h-px w-24 shrink-0 bg-gradient-to-r from-[#e9c27a]/65 to-transparent md:inline-block lg:w-40"
            />
          </div>

          {/* Giữa trên cùng: Nút GIVEAWAY nổi bật (chỉ xuất hiện khi Admin mở khóa) */}
          {giveawayUnlocked && (
            <div className="tyhb-ga-entry order-3 flex w-full items-center justify-center pt-1 md:pointer-events-none md:order-none md:absolute md:top-1/2 md:left-1/2 md:w-auto md:-translate-x-1/2 md:-translate-y-1/2 md:pt-0">
              {activeStage === 'stage1' ? (
                <button
                  type="button"
                  disabled={isDrawingStage1}
                  onClick={() => {
                    if (isAdmin) {
                      handleSwitchStage('stage2');
                    } else {
                      setAuthError('');
                      setShowAuthModal(true);
                    }
                  }}
                  className="tyhb-ga-beacon group pointer-events-auto relative inline-flex cursor-pointer items-center justify-center gap-2.5 overflow-hidden rounded-full border-2 border-[#ffebaa] bg-gradient-to-b from-[#d9452b] via-[#a32318] to-[#68100a] px-6 py-2 text-[#fff6d6] transition duration-200 hover:scale-[1.04] hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 sm:px-8 sm:py-2.5"
                >
                  <span
                    aria-hidden="true"
                    className="tyhb-ga-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#fff3c4]/55 to-transparent"
                  />
                  <span
                    aria-hidden="true"
                    className="relative h-2 w-2 shrink-0 rounded-full bg-[#ffe69a] shadow-[0_0_10px_#ffe69a] animate-pulse"
                  />
                  <Gift className="relative h-4 w-4 shrink-0 text-[#ffe69a] drop-shadow-[0_0_8px_rgba(255,230,154,0.75)]" />
                  <span className="relative font-['Chonburi','Maitree',serif] text-sm font-normal tracking-[0.18em] uppercase [text-shadow:0_2px_10px_rgba(30,4,0,0.88)] sm:text-base">
                    Giveaway
                  </span>
                  <Sparkles className="relative h-4 w-4 shrink-0 text-[#ffe69a] drop-shadow-[0_0_8px_rgba(255,230,154,0.75)]" />
                </button>
              ) : (
                <div className="pointer-events-auto inline-flex items-center gap-2">
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={isRollingNumber || isSeekingWinner || isSpotlightRunning}
                      onClick={() => handleSwitchStage('stage1')}
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#e9c27a]/48 bg-[#082b29]/88 px-3.5 text-[11px] font-bold tracking-[0.1em] text-[#fff4d6] uppercase transition hover:border-[#ffe49e] hover:text-white disabled:opacity-45"
                    >
                      <ArrowLeft className="h-3.5 w-3.5 text-[#ffe69a]" />
                      <span className="font-['Maitree',serif]">Rương Báu</span>
                    </button>
                  )}
                  <span className="tyhb-ga-beacon inline-flex items-center gap-2 rounded-full border-2 border-[#ffebaa] bg-gradient-to-b from-[#0f4a40] via-[#0a332d] to-[#06201c] px-5 py-1.5 text-[#fff6d6]">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#6ee7b7] shadow-[0_0_10px_#6ee7b7]"
                    />
                    <Gift className="h-3.5 w-3.5 text-[#ffe69a]" />
                    <span className="font-['Chonburi','Maitree',serif] text-xs font-normal tracking-[0.18em] uppercase sm:text-sm">
                      Giveaway
                    </span>
                    <Sparkles className="h-3.5 w-3.5 text-[#ffe69a]" />
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Phải: Lịch sử + Loa + BTC (+ nút mở lại Kho quà khi thu gọn trên desktop hoặc trên mobile) */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!showPrizePanel && (
              <button
                type="button"
                onClick={() => setShowPrizePanel(true)}
                className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#e9c27a]/48 bg-[#082b29]/82 px-3 text-xs font-semibold text-[#fff4d6] transition hover:border-[#ffe49e] hover:text-white lg:inline-flex"
                aria-pressed={showPrizePanel}
                title="Mở Kho quà"
              >
                <Gift className="h-3.5 w-3.5 text-[#ffe69a]" />
                <span className="font-['Maitree',serif] font-bold tracking-[0.06em]">Kho quà</span>
                <span className="font-sans text-[11px] font-bold text-[#ffe69a] tabular-nums">
                  {totalRemaining}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPrizeDrawer(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#e9c27a]/48 bg-[#082b29]/82 px-2.5 text-xs font-semibold text-[#fff4d6] transition hover:border-[#ffe49e] hover:text-white lg:hidden"
              aria-label="Mở Kho quà"
            >
              <Gift className="h-3.5 w-3.5 text-[#ffe69a]" />
              <span className="font-sans text-[11px] font-bold text-[#ffe69a] tabular-nums">
                {totalRemaining}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowHistoryDrawer(true)}
              className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full border border-[#e9c27a]/48 bg-[#082b29]/82 px-3 text-xs font-semibold text-[#fff4d6] transition hover:border-[#ffe49e] hover:text-white"
            >
              <span className="font-['Maitree',serif] font-bold tracking-[0.06em]">Lịch sử</span>
              <span className="font-sans text-[11px] font-bold text-[#ffe69a] tabular-nums">
                {combinedHistory.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e9c27a]/38 bg-[#0a2f2a]/76 text-[#fff4d6]/90 transition hover:border-[#ffe49e] hover:text-white"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 opacity-55" />
              )}
            </button>

            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowUndoModal(true)}
                  disabled={
                    !undoPreview ||
                    isDrawingStage1 ||
                    isRollingNumber ||
                    isSeekingWinner ||
                    isSpotlightRunning
                  }
                  aria-label="Hoàn tác lượt vừa rồi"
                  title={
                    undoPreview
                      ? `Hoàn tác: ${undoPreview.targetLabel}`
                      : 'Chưa có kết quả để hoàn tác'
                  }
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#f5cb6c]/55 bg-[#3b280c]/78 text-[#ffe69a] transition hover:border-[#ffe49e] hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowConfigModal(true)}
                  disabled={isDrawingStage1 || isRollingNumber || isSeekingWinner || isSpotlightRunning}
                  aria-label="Cấu hình"
                  title="Cấu hình"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e9c27a]/40 bg-[#0a2f2a]/76 text-[#fff4d6] transition hover:border-[#ffe49e] hover:text-white disabled:opacity-40"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetModal(true)}
                  disabled={isDrawingStage1 || isRollingNumber || isSeekingWinner || isSpotlightRunning}
                  aria-label="Đặt lại"
                  title="Đặt lại"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#ff7a66]/55 bg-[#4a1611]/78 text-[#ffb2a4] transition hover:border-[#ff8b7a] hover:text-white disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleLockAdmin}
                  aria-label="Khóa BTC"
                  title="Khóa BTC"
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-emerald-300/55 bg-[#0a362e]/78 px-2.5 text-[11px] font-semibold text-emerald-200 transition hover:border-emerald-200"
                >
                  <LockOpen className="h-3 w-3" />
                  <span className="hidden sm:inline">BTC</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setShowAuthModal(true);
                }}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#e9c27a]/55 bg-[#0a2f2a]/76 px-3 text-[11px] font-semibold text-[#ffe8ad] transition hover:border-[#ffe49e]"
              >
                <Lock className="h-3 w-3" />
                <span>BTC</span>
              </button>
            )}
          </div>
        </header>

        {/* Thanh thông báo lỗi (nếu có) */}
        {actionError && (
          <div className="flex items-center justify-between rounded-xl border border-[#ff6b57]/45 bg-[#5c1610]/70 px-4 py-2 text-xs text-[#ffe9b0] backdrop-blur-sm">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError('')}
              className="cursor-pointer text-white/70 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Thanh nút nhập số phát sáng cho thiết bị người rút (khi ở Giai đoạn 2 và không phải BTC) */}
        {activeStage === 'stage2' && !isAdmin && gachaState && (
          <PlayerGiveawayPortal
            gachaState={gachaState}
            onWinnerCelebrate={() =>
              launchConfetti(6, ['#ffffff', '#fff3b0', '#ffd24d', '#f59e0b', '#d9452b'])
            }
          />
        )}

        {/* ================= BỐ CỤC: CUỘN THƯ KHO QUÀ (TRÁI) + RƯƠNG TRUNG TÂM + CỘT THỨ TỰ MỞ (PHẢI) ================= */}
        {gachaState && (
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 sm:gap-3">
            <div className="relative flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:items-stretch">
              {/* SÂN KHẤU TRUNG TÂM (Giai đoạn 1 chiếm 100% chiều rộng để rương nằm chính giữa mặt hồ) */}
              <main className="relative flex min-h-[430px] min-w-0 flex-1 flex-col overflow-visible sm:min-h-[470px] lg:min-h-0">
                {activeStage === 'stage1' ? (
                  <Stage1GachaBanner
                    gachaState={gachaState}
                    isAdmin={isAdmin}
                    isDrawing={isDrawingStage1}
                    drawingRarity={drawingRarity}
                    remoteStep={isAdmin ? null : stage1LiveStep}
                    revealResult={stage1Reveal}
                    audioCtxRef={audioCtxRef}
                    soundEnabled={soundEnabled}
                    onDraw={handleStage1Draw}
                    onStepAdvance={handleStage1StepAdvance}
                    onChestRevealReady={handleStage1ChestRevealReady}
                    onSelectPlayer={handleSelectStage1Player}
                    onOpenAdminUnlock={() => {
                      setAuthError('');
                      setShowAuthModal(true);
                    }}
                    onDismissReveal={handleDismissStage1Reveal}
                  />
                ) : (
                  <Stage2GiveawayStage
                    gachaState={gachaState}
                    isAdmin={isAdmin}
                    isRollingNumber={isRollingNumber}
                    rollingDisplayNumber={rollingDisplayNumber}
                    stage2Seeker={stage2Seeker}
                    onSeekerComplete={handleStage2SeekerComplete}
                    isSpotlightRunning={isSpotlightRunning}
                    spotlightPlayerId={spotlightPlayerId}
                    onSelectPrize={handleSelectStage2Prize}
                    onToggleInputUnlocked={handleToggleInputUnlocked}
                    onToggleExcludeWinners={handleToggleExcludeWinners}
                    onToggleKeepNumbers={handleToggleKeepNumbers}
                    onUpdateGuess={handleUpdateGuess}
                    onFillRandom={handleFillRandom}
                    onClearGuesses={handleClearGuesses}
                    onRollNumber={handleStage2Roll}
                    onRunSpotlightTieBreak={handleRunSpotlightTieBreak}
                    onCancelTieReroll={handleCancelTieReroll}
                    onNextRound={handleNextStage2Round}
                    onOpenAdminUnlock={() => {
                      setAuthError('');
                      setShowAuthModal(true);
                    }}
                  />
                )}
              </main>

              {/* KHO QUÀ — Desktop bên TRÁI, không đóng khung, đối xứng với cột Thứ tự mở bên phải */}
              {showPrizePanel && (
                <aside
                  className={`hidden shrink-0 flex-col overflow-visible transition-opacity duration-300 lg:flex lg:max-h-full lg:self-start ${
                    activeStage === 'stage1'
                      ? `lg:absolute lg:top-1 lg:left-0 lg:z-30 lg:w-[244px] xl:w-[280px] 2xl:top-2 2xl:w-[332px] ${
                          isDrawingStage1 ? 'lg:opacity-45 hover:lg:opacity-100' : 'opacity-100'
                        }`
                      : 'lg:order-first lg:w-[268px] xl:w-[296px] 2xl:w-[332px] lg:self-start'
                  }`}
                >
                  {/* Tiêu đề đồng bộ kiểu header Thứ tự mở */}
                  <div className="mb-2 pr-2 xl:mb-2.5 2xl:mb-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <h2 className="tyhb-prize-stroke font-['Maitree',serif] text-[13px] font-bold tracking-[0.08em] text-[#fff2cc] uppercase xl:text-[15px] 2xl:text-[18.5px]">
                          Kho quà
                        </h2>
                        <span
                          key={prizeFx ? `tot-${prizeFx.seq}` : 'tot-idle'}
                          className={`tyhb-prize-stroke inline-block origin-left text-[11.5px] font-medium text-[#f3e1b4]/78 tabular-nums 2xl:text-[14px] ${
                            prizeFx ? 'tyhb-rate-bump text-[#ffe69a]' : ''
                          }`}
                        >
                          {totalRemaining}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPrizePanel(false)}
                        aria-label="Thu gọn Kho quà"
                        title="Thu gọn Kho quà"
                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#ffe9b0]/60 transition hover:bg-white/10 hover:text-white 2xl:h-6 2xl:w-6"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="h-1 w-1 rotate-45 bg-[#ffe6a3]/85" />
                      <span className="h-px flex-1 bg-gradient-to-r from-[#f3cf7c]/75 via-[#f3cf7c]/35 to-transparent" />
                    </div>
                  </div>

                  {renderPrizeListBody()}
                </aside>
              )}

              {/* CỘT THỨ TỰ MỞ — Desktop Giai đoạn 1: Tinh Bàn Nguyệt Quỹ (Vừa mở · Đang mở · Sắp mở) */}
              {activeStage === 'stage1' && (
                <aside
                  className={`hidden overflow-visible transition-opacity duration-300 lg:absolute lg:top-1/2 lg:right-1 lg:z-30 lg:flex lg:-translate-y-1/2 lg:flex-col xl:right-2 2xl:right-4 ${
                    isDrawingStage1 ? 'lg:opacity-45 hover:lg:opacity-100' : 'opacity-100'
                  }`}
                >
                  <Stage1PlayerDock
                    layout="vertical"
                    players={stage1Players}
                    history={stage1History}
                    nextPlayer={stage1NextPlayer}
                    isAdmin={isAdmin}
                    isDrawing={isDrawingStage1}
                    revealResult={stage1Reveal}
                    onSelectPlayer={handleSelectStage1Player}
                  />
                </aside>
              )}
            </div>

            {/* THANH TUYỂN THỦ DƯỚI ĐÁY (CHỈ MOBILE / TABLET < lg) */}
            {activeStage === 'stage1' && (
              <div className="lg:hidden">
                <Stage1PlayerDock
                  layout="horizontal"
                  players={stage1Players}
                  history={stage1History}
                  nextPlayer={stage1NextPlayer}
                  isAdmin={isAdmin}
                  isDrawing={isDrawingStage1}
                  revealResult={stage1Reveal}
                  onSelectPlayer={handleSelectStage1Player}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================= NGĂN KÉO KHO QUÀ (MOBILE / TABLET) ================= */}
      {showPrizeDrawer && (
        <div
          className="fixed inset-0 z-[65] flex justify-end bg-black/55 backdrop-blur-xs lg:hidden"
          onClick={() => setShowPrizeDrawer(false)}
        >
          <aside
            className="gacha-drawer-in flex h-full w-full max-w-[340px] flex-col border-l border-[#e9c27a]/35 bg-[#041917]/95 shadow-[-20px_0_60px_rgba(0,0,0,0.6)] backdrop-blur-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e9c27a]/20 px-5 py-4">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-['Maitree',serif] text-base font-bold tracking-[0.12em] text-[#f3d48c] uppercase">
                  Kho quà
                </h2>
                <span className="text-xs font-bold text-[#fbefd2]/60 tabular-nums">
                  {totalRemaining}
                </span>
              </div>
              <button
                type="button"
                aria-label="Đóng kho quà"
                onClick={() => setShowPrizeDrawer(false)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:border-[#e9c27a]/60 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderPrizeListBody()}
          </aside>
        </div>
      )}

      {/* ================= NGĂN KÉO LỊCH SỬ TRÚNG ================= */}
      {showHistoryDrawer && (
        <div
          className="fixed inset-0 z-[65] flex justify-end bg-black/55 backdrop-blur-xs"
          onClick={() => setShowHistoryDrawer(false)}
        >
          <aside
            className="gacha-drawer-in flex h-full w-full max-w-[360px] flex-col border-l border-[#e9c27a]/35 bg-[#041917]/95 shadow-[-20px_0_60px_rgba(0,0,0,0.6)] backdrop-blur-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e9c27a]/20 px-5 py-4">
              <div className="flex items-baseline gap-2.5">
                <h2 className="font-['Maitree',serif] text-base font-bold tracking-[0.12em] text-[#f3d48c] uppercase">
                  Lịch sử trúng
                </h2>
                <span className="text-xs font-bold text-[#fbefd2]/60 tabular-nums">
                  {combinedHistory.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && undoPreview && (
                  <button
                    type="button"
                    disabled={
                      isDrawingStage1 ||
                      isRollingNumber ||
                      isSeekingWinner ||
                      isSpotlightRunning
                    }
                    onClick={() => setShowUndoModal(true)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#f5cb6c]/55 bg-[#3b280c]/85 px-2.5 text-[11px] font-bold text-[#ffe69a] transition hover:border-[#ffe49e] hover:text-white disabled:opacity-40"
                  >
                    <Undo2 className="h-3 w-3" />
                    <span>Hoàn tác</span>
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Đóng lịch sử"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:border-[#e9c27a]/60 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="tyhb-hide-scrollbar min-h-0 flex-1 divide-y divide-white/8 overflow-y-auto px-4 py-1">
              {combinedHistory.length === 0 ? (
                <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center">
                  <p className="text-sm text-white/40">Chưa có lượt trúng</p>
                  {stage1NextPlayer && (
                    <p className="mt-1.5 text-xs text-[#e9c27a]/75">
                      {stage1NextPlayer.isGuest
                        ? `KM${stage1NextPlayer.guestIndex}`
                        : `Top ${stage1NextPlayer.rank}`}{' '}
                      · {stage1NextPlayer.name}
                    </p>
                  )}
                </div>
              ) : (
                combinedHistory.map((item) => {
                  const meta = getRarityMeta(item.rarity);
                  const isS2 = item.stage === 'stage2';
                  return (
                    <div key={item.id} className="flex items-center gap-3 py-3">
                      <PrizeThumbnail
                        image={item.image}
                        name={item.prizeName}
                        rarity={item.rarity}
                        size="sm"
                        frameless
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-sm font-bold text-[#fffdf7]">
                            {item.playerName}
                          </p>
                          <span className="shrink-0 text-[10.5px] font-semibold text-[#fbefd2]/50 tabular-nums uppercase">
                            {isS2
                              ? item.isExact
                                ? '±0'
                                : item.diff != null
                                  ? `±${item.diff}`
                                  : `#${item.turn}`
                              : `T${item.rank}`}
                          </span>
                        </div>
                        <p className={`mt-0.5 truncate text-xs font-medium ${meta.textClass}`}>
                          {item.prizeName}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        </div>
      )}

      {/* ================= MODAL MỞ KHÓA PIN BTC ================= */}
      {showAuthModal && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-xs rounded-2xl border border-[#e9c27a]/30 bg-[#081c19] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-['Maitree',serif] text-base font-bold tracking-wide text-[#fffdf7]">
                PIN BTC
              </h3>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="cursor-pointer text-white/55 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleUnlockAdmin} className="space-y-3">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder={isFirebaseConfigured ? 'Mật khẩu BTC' : 'PIN (2026)'}
                autoFocus
                className="w-full rounded-xl border border-[#e9c27a]/28 bg-[#04110f] px-3.5 py-2.5 text-sm text-[#fffdf7] outline-none focus:border-[#e9c27a]"
              />
              {authError && (
                <p className="text-xs text-[#ff9382]">{authError}</p>
              )}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full cursor-pointer rounded-full bg-[#e9c27a] py-2.5 text-xs font-bold tracking-[0.18em] text-[#141008] uppercase hover:brightness-105 disabled:opacity-50"
              >
                {authLoading ? '...' : 'Mở khóa'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL QUẢN TRỊ NHANH ================= */}
      <GachaConfigModal
        open={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        tournament={tournament}
        gachaState={gachaState}
        onSaveConfig={handleSaveConfig}
        onOpenResetConfirm={() => setShowResetModal(true)}
        onToggleGiveawayUnlocked={handleToggleGiveawayUnlocked}
      />

      {/* Preload ẩn clip mở rương nếu có trong public/gacha-clips/ */}
      <GachaVideoPreloader clipMap={clipMap} />

      {/* Overlay phát video cutscene toàn màn hình */}
      {activeCutscene && (
        <GachaVideoCutscene
          src={activeCutscene.src}
          rarity={activeCutscene.drawResult.entry.rarity}
          playerName={activeCutscene.drawResult.entry.playerName}
          rank={activeCutscene.drawResult.entry.rank}
          soundEnabled={soundEnabled}
          onComplete={handleCutsceneComplete}
          onFallback={handleCutsceneFallback}
        />
      )}

      {/* Lớp lóe sáng tan dần ngay sau cutscene để cắt cảnh mượt sang thẻ quà */}
      {revealFlash && (
        <div
          aria-hidden="true"
          className="gacha-flash-fade pointer-events-none fixed inset-0 z-[79]"
          style={{
            background:
              normalizeRarity(revealFlash) === 'tier4'
                ? 'radial-gradient(circle, #ffffff 15%, #fff6cc 55%, #ffd24d 100%)'
                : normalizeRarity(revealFlash) === 'tier3'
                  ? 'radial-gradient(circle, #ffffff 18%, #f5d0fe 60%, #c084fc 100%)'
                  : normalizeRarity(revealFlash) === 'tier2'
                    ? 'radial-gradient(circle, #ffffff 12%, #7dd3fc 52%, #0ea5e9 100%)'
                    : 'radial-gradient(circle, #ffffff 22%, #d1fae5 65%, #6ee7b7 100%)',
          }}
        />
      )}

      {/* ================= MODAL XÁC NHẬN HOÀN TÁC (UNDO) ================= */}
      {showUndoModal && undoPreview && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/82 p-4 backdrop-blur-md"
          onClick={() => setShowUndoModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#f5cb6c]/45 bg-[#12100a] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.72)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#f5cb6c]/55 bg-[#3b280c]/85 text-[#ffe69a]">
                <Undo2 className="h-4 w-4" />
              </span>
              <h3 className="font-['Maitree',serif] text-lg font-bold tracking-wide text-[#fffdf7]">
                {undoPreview.title}
              </h3>
            </div>
            <p className="mt-3 rounded-xl border border-[#e9c27a]/25 bg-black/35 px-3.5 py-2.5 text-sm font-bold text-[#ffe69a]">
              {undoPreview.targetLabel}
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-white/70">
              {undoPreview.detail}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleConfirmUndo}
                className="w-full cursor-pointer rounded-full bg-[#e9c27a] py-2.5 text-xs font-bold tracking-[0.14em] text-[#141008] uppercase hover:brightness-105"
              >
                Xác nhận hoàn tác
              </button>
              <button
                type="button"
                onClick={() => setShowUndoModal(false)}
                className="w-full cursor-pointer rounded-full border border-white/15 py-2 text-xs text-white/65 hover:text-white"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL XÁC NHẬN ĐẶT LẠI PHIÊN QUAY ================= */}
      {showResetModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/82 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl border border-[#ff6b57]/35 bg-[#120d0c] p-6">
            <h3 className="font-['Maitree',serif] text-lg font-bold tracking-wide text-[#fffdf7]">
              Đặt lại phiên quay?
            </h3>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleConfirmReset(false)}
                className="w-full cursor-pointer rounded-full bg-[#e9c27a] py-2.5 text-xs font-bold tracking-[0.14em] text-[#141008] uppercase hover:brightness-105"
              >
                Xóa lịch sử (giữ danh sách)
              </button>
              <button
                type="button"
                onClick={() => handleConfirmReset(true)}
                className="w-full cursor-pointer rounded-full border border-[#ff6b57]/55 bg-[#7a1b13] py-2.5 text-xs font-bold tracking-[0.14em] text-[#fffdf7] uppercase hover:brightness-110"
              >
                Khôi phục mặc định
              </button>
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="w-full cursor-pointer rounded-full border border-white/15 py-2 text-xs text-white/65 hover:text-white"
              >
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
