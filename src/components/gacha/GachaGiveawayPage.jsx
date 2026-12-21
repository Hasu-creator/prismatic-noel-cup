import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Lock,
  LockOpen,
  RotateCcw,
  Settings2,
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
  getNextStage1Player,
  getRarityMeta,
  getSortedPlayers,
  getStage2EligiblePlayers,
  getTotalPrizeSlots,
  getTotalRemainingPrizes,
  pickDefaultNextStage2Prize,
  prepareNextStage2Round,
  RARITY_ORDER,
  resolveStage1Draw,
  resolveStage2TieBySpotlight,
} from '../../utils/gachaGiveaway';
import {
  playChestCharge,
  playGiveawayWin,
  playRarityReveal,
  playTick,
} from '../../utils/gachaAudio';
import { PrizeThumbnail, RarityBadge } from './PrizeVisual';
import Stage1GachaBanner from './Stage1GachaBanner';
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
  const [drawingRarity, setDrawingRarity] = useState('common');
  const [stage1Reveal, setStage1Reveal] = useState(null);
  const [clipMap, setClipMap] = useState({ common: null, epic: null, legendary: null });
  const [activeCutscene, setActiveCutscene] = useState(null);
  const [revealFlash, setRevealFlash] = useState(null);

  // Trạng thái hiệu ứng Giai đoạn 2
  const [isRollingNumber, setIsRollingNumber] = useState(false);
  const [rollingDisplayNumber, setRollingDisplayNumber] = useState(null);
  const [isSpotlightRunning, setIsSpotlightRunning] = useState(false);
  const [spotlightPlayerId, setSpotlightPlayerId] = useState(null);

  // Modals
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);

  // Refs quản lý Audio, Confetti Canvas & Timers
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
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [clearAllTimers]);

  // Hiệu ứng pháo giấy / pháo hoa trên Canvas theo bảng màu độ hiếm
  const launchConfetti = useCallback((burstCount = 3, palette = null) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width || window.innerWidth;
    canvas.height = rect.height || window.innerHeight;

    const colors =
      palette && palette.length > 0
        ? palette
        : ['#fff8d6', '#ffd966', '#f5b942', '#e9c27a', '#d9452b', '#6ee7b7'];

    for (let b = 0; b < burstCount; b += 1) {
      const originX = canvas.width * (0.18 + Math.random() * 0.64);
      const originY = canvas.height * (0.18 + Math.random() * 0.34);
      const count = burstCount >= 5 ? 48 : 30;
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
        p.vy += 0.13;
        p.vx *= 0.985;
        p.rot += p.vRot;
        p.alpha -= p.decay;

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

  const gachaState = tournament?.gachaState || null;
  const activeStage = gachaState?.activeStage === 'stage2' ? 'stage2' : 'stage1';
  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const players = getSortedPlayers(gachaState?.players);
  const stage1History = Array.isArray(gachaState?.stage1?.history)
    ? gachaState.stage1.history
    : [];
  const stage2History = Array.isArray(gachaState?.stage2?.history)
    ? gachaState.stage2.history
    : [];
  const combinedHistory = useMemo(() => {
    const list = [...stage1History, ...stage2History];
    return list.sort((a, b) =>
      String(b.timestamp || '').localeCompare(String(a.timestamp || ''))
    );
  }, [stage1History, stage2History]);

  const totalRemaining = getTotalRemainingPrizes(prizes);
  const totalSlots = getTotalPrizeSlots(prizes);
  const groupedPrizes = useMemo(() => {
    return RARITY_ORDER.map((rarity) => ({
      rarity,
      meta: getRarityMeta(rarity),
      items: prizes.filter((p) => p.rarity === rarity),
      remaining: prizes
        .filter((p) => p.rarity === rarity)
        .reduce((sum, p) => sum + Math.max(0, Number(p.remaining) || 0), 0),
    }));
  }, [prizes]);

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
    if (!gachaState || isDrawingStage1 || isRollingNumber || isSpotlightRunning) return;
    if (!isAdmin) return;
    setActionError('');
    setStage1Reveal(null);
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
      stage2: {
        ...(gachaState.stage2 || {}),
        selectedPrizeId: nextPrizeId,
      },
    });
  };

  // ================= HANDLERS GIAI ĐOẠN 1 =================
  const completeStage1Reveal = useCallback(
    async (drawResult) => {
      const pickedRarity = drawResult.entry.rarity;
      try {
        await persistGachaState(drawResult.nextGachaState);
        setStage1Reveal(drawResult.entry);
        const meta = getRarityMeta(pickedRarity);
        if (soundEnabled) {
          playRarityReveal(audioCtxRef, pickedRarity);
        }
        if (pickedRarity === 'legendary') {
          launchConfetti(6, meta.confettiPalette);
          registerTimer(setTimeout(() => launchConfetti(4, meta.confettiPalette), 420));
        } else if (pickedRarity === 'epic') {
          launchConfetti(3, meta.confettiPalette);
        } else {
          launchConfetti(2, meta.confettiPalette);
        }
      } finally {
        setIsDrawingStage1(false);
      }
    },
    [persistGachaState, soundEnabled, launchConfetti, registerTimer]
  );

  const runBuiltInStage1Chest = useCallback(
    (drawResult) => {
      const pickedRarity = drawResult.entry.rarity;
      setIsDrawingStage1(true);
      setDrawingRarity('common');

      if (soundEnabled) {
        playChestCharge(audioCtxRef, pickedRarity);
        [150, 320, 520, 740, 980, 1220, 1460].forEach((ms, idx) => {
          registerTimer(
            setTimeout(() => {
              playTick(audioCtxRef, 360 + idx * 75, 0.05, 0.045);
            }, ms)
          );
        });
      }

      // Nhá màu tăng dần để tạo cảm giác hồi hộp kiểu TFT
      if (pickedRarity === 'epic' || pickedRarity === 'legendary') {
        registerTimer(setTimeout(() => setDrawingRarity('epic'), 780));
      }
      if (pickedRarity === 'legendary') {
        registerTimer(setTimeout(() => setDrawingRarity('legendary'), 1320));
      }

      registerTimer(
        setTimeout(() => {
          completeStage1Reveal(drawResult);
        }, 1780)
      );
    },
    [soundEnabled, registerTimer, completeStage1Reveal]
  );

  const handleStage1Draw = () => {
    if (!isAdmin || !gachaState || isDrawingStage1 || activeCutscene) return;
    setActionError('');
    setStage1Reveal(null);

    const drawResult = resolveStage1Draw(gachaState);
    if (!drawResult.ok) {
      setActionError(drawResult.reason || 'Không thể mở rương.');
      return;
    }

    const pickedRarity = drawResult.entry.rarity;
    const clipSrc = clipMap[pickedRarity];
    if (clipSrc) {
      setIsDrawingStage1(true);
      setActiveCutscene({ src: clipSrc, drawResult });
      return;
    }

    runBuiltInStage1Chest(drawResult);
  };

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

  const handleStage2Roll = () => {
    if (!isAdmin || !gachaState || isRollingNumber || isSpotlightRunning) return;
    setActionError('');

    const finalNumber = Math.floor(Math.random() * 100) + 1;
    const testEval = evaluateStage2Roll(gachaState, finalNumber);
    if (!testEval.ok) {
      setActionError(testEval.reason || 'Vui lòng kiểm tra lại các số dự đoán.');
      return;
    }

    setIsRollingNumber(true);

    // Chạy hiệu ứng nhảy số hồi hộp từ nhanh đến chậm dần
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
      registerTimer(
        setTimeout(() => {
          const fakeNum = Math.floor(Math.random() * 100) + 1;
          setRollingDisplayNumber(fakeNum);
          if (soundEnabled) {
            playTick(audioCtxRef, 520 + (idx % 6) * 40, 0.04, 0.042);
          }
        }, offsetMs)
      );
    });

    registerTimer(
      setTimeout(async () => {
        setRollingDisplayNumber(finalNumber);
        setIsRollingNumber(false);
        await persistGachaState(testEval.nextGachaState);

        if (testEval.status === 'resolved') {
          if (soundEnabled) {
            playGiveawayWin(audioCtxRef, testEval.winner?.isExact);
          }
          launchConfetti(testEval.winner?.isExact ? 7 : 4, [
            '#ffffff',
            '#fff3b0',
            '#ffd24d',
            '#f59e0b',
            '#d9452b',
          ]);
        } else if (soundEnabled) {
          playTick(audioCtxRef, 300, 0.25, 0.08, 'sawtooth');
        }
      }, t + 140)
    );
  };

  // Đèn định đoạt khi có hòa khoảng cách
  const handleRunSpotlightTieBreak = () => {
    const lastRoll = gachaState?.stage2?.lastRoll;
    if (!isAdmin || !lastRoll || lastRoll.status !== 'tie' || isSpotlightRunning) return;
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
  const handleSaveConfig = async ({ players: nextPlayers, prizes: nextPrizes, rarityRates: nextRates }) => {
    if (!isAdmin || !gachaState || !tournament) return;
    let nextSelected = gachaState.stage2?.selectedPrizeId;
    if (!nextPrizes.some((p) => p.id === nextSelected && p.remaining > 0)) {
      nextSelected = pickDefaultNextStage2Prize(nextPrizes)?.id || null;
    }

    const nextGachaState = {
      ...gachaState,
      players: nextPlayers,
      prizes: nextPrizes,
      rarityRates: nextRates,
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
    const syncedTeams = prevTeams.map((team, teamIdx) => {
      const slot1Id = `p${teamIdx * 2 + 1}`;
      const slot2Id = `p${teamIdx * 2 + 2}`;
      const oldP1 = String(team.player1 || '').trim().toLowerCase();
      const oldP2 = String(team.player2 || '').trim().toLowerCase();

      let members = nextPlayers.filter((p) => Number(p.teamId) === Number(team.id));
      if (members.length === 0) {
        members = nextPlayers.filter((p) => p.id === slot1Id || p.id === slot2Id);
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

      return {
        ...team,
        player1: m1 ? String(m1.name || team.player1).trim() : team.player1,
        player2: m2 ? String(m2.name || team.player2).trim() : team.player2,
      };
    });

    const existingLegacyPlayers = Array.isArray(tournament.players) ? tournament.players : [];
    const syncedLegacyPlayers = existingLegacyPlayers.map((player) => {
      const teamIdx = syncedTeams.findIndex((t) => Number(t.id) === Number(player.teamId));
      if (teamIdx === -1) return player;
      const team = syncedTeams[teamIdx];
      if (Number(player.id) === teamIdx * 2 + 1) {
        return { ...player, name: team.player1, teamName: team.teamName };
      }
      if (Number(player.id) === teamIdx * 2 + 2) {
        return { ...player, name: team.player2, teamName: team.teamName };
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
      restoreDefaults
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

  const handleLockAdmin = async () => {
    await signOutAdmin();
    setIsAdmin(false);
    setShowConfigModal(false);
  };

  const stage1NextPlayer = getNextStage1Player(players, gachaState?.stage1);

  return (
    <section
      className="relative flex min-h-dvh flex-col overflow-x-hidden px-3 py-2 sm:px-5 sm:py-2.5 lg:h-dvh lg:overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, rgba(4, 15, 14, 0.86) 0%, rgba(5, 18, 16, 0.92) 55%, rgba(3, 11, 10, 0.98) 100%), url(/landing/img/bg-ext.webp) center top / cover no-repeat, #040f0e',
      }}
    >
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
        .gacha-chest-shake { animation: gachaChestShake 0.45s ease-in-out infinite; }
        .gacha-reveal-pop { animation: gachaRevealPop 0.42s cubic-bezier(0.2, 0.9, 0.25, 1) both; }
        .gacha-legendary-pop { animation: gachaLegendaryPop 0.5s cubic-bezier(0.18, 0.92, 0.2, 1) both; }
        .gacha-winner-ultra-glow { animation: gachaWinnerUltraGlow 1.7s ease-in-out infinite; }
        .gacha-player-glow-btn { animation: gachaPlayerGlowBtn 1.6s ease-in-out infinite; }
        .gacha-number-supernova { animation: gachaNumberSupernova 1.5s ease-in-out infinite; }
        .gacha-mega-radiance { animation: gachaMegaRadiance 1.9s ease-in-out infinite; }
        .gacha-unlock-pulse { animation: gachaUnlockPulse 1.6s ease-in-out infinite; }
        .gacha-flash-fade { animation: gachaFlashFade 0.55s ease-out forwards; }
      `}</style>

      <LandingDefs />
      <LanternCanvas
        count={3}
        paused={isDrawingStage1 || isRollingNumber || isSpotlightRunning}
        opacity={0.22}
      />

      {/* Canvas pháo giấy / pháo hoa */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-[80] h-full w-full"
      />

      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-[1880px] flex-1 flex-col gap-3">
        {/* ================= HEADER TỐI GIẢN ================= */}
        <header className="flex items-center justify-between gap-3 border-b border-[#e9c27a]/15 pb-2.5">
          {/* Trái: Quay lại & Tên trang */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              aria-label="Trang chủ"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e9c27a]/20 text-[#fbefd2]/80 transition hover:border-[#e9c27a]/60 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
            <h1 className="truncate font-['Playfair_Display',serif] text-sm font-bold tracking-[0.16em] text-[#fffdf7] sm:text-base">
              RÚT THĂM
            </h1>
            <span className="hidden text-xs text-[#e9c27a]/65 tabular-nums sm:inline">
              {totalRemaining}/{totalSlots}
            </span>
          </div>

          {/* Giữa: Tab chuyển Giai đoạn */}
          <div className="flex items-center gap-5">
            <button
              type="button"
              disabled={!isAdmin || isDrawingStage1 || isRollingNumber || isSpotlightRunning}
              onClick={() => handleSwitchStage('stage1')}
              className={`relative cursor-pointer py-1.5 text-xs font-bold tracking-[0.18em] uppercase transition disabled:cursor-default ${
                activeStage === 'stage1'
                  ? 'text-[#fffdf7]'
                  : 'text-[#fbefd2]/45 hover:text-[#fbefd2]/80'
              }`}
            >
              GĐ 1
              <span className="ml-1.5 text-[10.5px] font-medium tabular-nums opacity-70">
                {stage1History.length}/{players.length}
              </span>
              {activeStage === 'stage1' && (
                <span className="absolute right-0 -bottom-[11px] left-0 h-[2px] bg-[#e9c27a]" />
              )}
            </button>
            <button
              type="button"
              disabled={!isAdmin || isDrawingStage1 || isRollingNumber || isSpotlightRunning}
              onClick={() => handleSwitchStage('stage2')}
              className={`relative cursor-pointer py-1.5 text-xs font-bold tracking-[0.18em] uppercase transition disabled:cursor-default ${
                activeStage === 'stage2'
                  ? 'text-[#fffdf7]'
                  : 'text-[#fbefd2]/45 hover:text-[#fbefd2]/80'
              }`}
            >
              GĐ 2
              <span className="ml-1.5 text-[10.5px] font-medium tabular-nums opacity-70">
                {stage2History.length}
              </span>
              {activeStage === 'stage2' && (
                <span className="absolute right-0 -bottom-[11px] left-0 h-[2px] bg-[#e9c27a]" />
              )}
            </button>
          </div>

          {/* Phải: Nút chức năng tối giản */}
          <div className="flex items-center gap-1.5">
            <Link
              to="/bang-diem"
              className="hidden px-2.5 py-1 text-xs font-medium text-[#fbefd2]/55 transition hover:text-[#fffdf7] xl:inline-flex"
            >
              Bảng điểm
            </Link>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e9c27a]/20 text-[#fbefd2]/75 transition hover:border-[#e9c27a]/60 hover:text-white"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 opacity-50" />
              )}
            </button>

            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowConfigModal(true)}
                  disabled={isDrawingStage1 || isRollingNumber || isSpotlightRunning}
                  aria-label="Cấu hình"
                  title="Cấu hình"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e9c27a]/25 text-[#fbefd2]/80 transition hover:border-[#e9c27a] hover:text-white disabled:opacity-40"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetModal(true)}
                  disabled={isDrawingStage1 || isRollingNumber || isSpotlightRunning}
                  aria-label="Đặt lại"
                  title="Đặt lại"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#d9452b]/35 text-[#ff9f8e] transition hover:border-[#d9452b] hover:text-white disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleLockAdmin}
                  aria-label="Khóa BTC"
                  title="Khóa BTC"
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-emerald-400/35 px-2.5 text-[11px] font-semibold text-emerald-300 transition hover:border-emerald-300"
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
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#e9c27a]/35 px-3 text-[11px] font-semibold text-[#e9c27a] transition hover:border-[#e9c27a]"
              >
                <Lock className="h-3 w-3" />
                <span>BTC</span>
              </button>
            )}
          </div>
        </header>

        {/* Thanh thông báo lỗi (nếu có) */}
        {actionError && (
          <div className="flex items-center justify-between border border-[#ff6b57]/40 bg-[#5c1610]/55 px-4 py-2 text-xs text-[#ffe9b0] rounded-xl">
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

        {/* ================= BỐ CỤC 3 CỘT ================= */}
        {gachaState && (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)_230px] xl:grid-cols-[310px_minmax(0,1fr)_265px]">
            {/* CỘT TRÁI: KHO QUÀ — ẢNH LỚN TRỰC QUAN */}
            <aside className="order-2 flex min-h-0 flex-col overflow-hidden border-t border-[#e9c27a]/12 pt-3 lg:order-1 lg:border-t-0 lg:border-r lg:pt-0 lg:pr-3">
              <div className="flex items-baseline justify-between pb-2.5">
                <h2 className="text-[11px] font-bold tracking-[0.22em] text-[#e9c27a]/85 uppercase">
                  Kho quà
                </h2>
                <span className="text-xs font-semibold text-[#fbefd2]/55 tabular-nums">
                  {totalRemaining}
                </span>
              </div>

              <div className="tyhb-hide-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5">
                {groupedPrizes.map(({ rarity, meta, items, remaining }) => (
                  <div key={rarity}>
                    <div className="mb-2 flex items-center justify-between border-b border-white/8 pb-1">
                      <RarityBadge rarity={rarity} />
                      <span className="text-[10.5px] text-white/40 tabular-nums">{remaining}</span>
                    </div>

                    {items.length === 0 ? null : (
                      <div className={rarity === 'legendary' ? 'grid grid-cols-1 gap-2.5' : 'grid grid-cols-2 gap-2'}>
                        {items.map((prize) => {
                          const outOfStock = (Number(prize.remaining) || 0) <= 0;
                          const isSelectedForS2 =
                            activeStage === 'stage2' &&
                            gachaState.stage2?.selectedPrizeId === prize.id &&
                            !outOfStock;
                          const isHeroGroup = rarity === 'legendary';

                          return (
                            <button
                              key={prize.id}
                              type="button"
                              disabled={!isAdmin || activeStage !== 'stage2' || outOfStock || isRollingNumber}
                              onClick={() => handleSelectStage2Prize(prize.id)}
                              className={`group relative flex flex-col items-center rounded-xl border p-2 text-center transition ${
                                isSelectedForS2
                                  ? 'border-[#e9c27a] bg-[#e9c27a]/10'
                                  : outOfStock
                                    ? 'border-white/5 bg-black/15 opacity-30'
                                    : isAdmin && activeStage === 'stage2'
                                      ? 'cursor-pointer border-white/8 bg-[#061816]/50 hover:border-[#e9c27a]/45'
                                      : 'cursor-default border-white/8 bg-[#061816]/40'
                              }`}
                            >
                              <span
                                className={`absolute top-1.5 right-2 text-[10px] font-bold tabular-nums ${
                                  outOfStock ? 'text-white/35' : meta.textClass
                                }`}
                              >
                                ×{prize.remaining}
                              </span>

                              <PrizeThumbnail
                                image={prize.image}
                                name={prize.name}
                                rarity={prize.rarity}
                                size="gallery"
                                frameless
                                className={isHeroGroup ? 'h-24 sm:h-28' : 'h-20 sm:h-24'}
                              />

                              <p
                                className={`mt-1 line-clamp-1 w-full text-[11px] font-medium ${
                                  outOfStock ? 'line-through text-white/40' : 'text-[#fbefd2]/90'
                                }`}
                              >
                                {prize.name}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </aside>

            {/* CỘT GIỮA: SÂN KHẤU CHÍNH */}
            <main className="order-1 flex min-h-[540px] min-w-0 flex-col overflow-hidden lg:order-2 lg:min-h-0">
              {activeStage === 'stage1' ? (
                <Stage1GachaBanner
                  gachaState={gachaState}
                  isAdmin={isAdmin}
                  isDrawing={isDrawingStage1}
                  drawingRarity={drawingRarity}
                  revealResult={stage1Reveal}
                  onDraw={handleStage1Draw}
                  onOpenAdminUnlock={() => {
                    setAuthError('');
                    setShowAuthModal(true);
                  }}
                  onDismissReveal={() => setStage1Reveal(null)}
                  onGoToStage2={() => {
                    if (isAdmin) {
                      handleSwitchStage('stage2');
                    } else {
                      setAuthError('');
                      setShowAuthModal(true);
                    }
                  }}
                />
              ) : (
                <Stage2GiveawayStage
                  gachaState={gachaState}
                  isAdmin={isAdmin}
                  isRollingNumber={isRollingNumber}
                  rollingDisplayNumber={rollingDisplayNumber}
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

            {/* CỘT PHẢI: LỊCH SỬ TRÚNG */}
            <aside className="order-3 flex min-h-0 flex-col overflow-hidden border-t border-[#e9c27a]/12 pt-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-3">
              <div className="flex items-baseline justify-between pb-2.5">
                <h2 className="text-[11px] font-bold tracking-[0.22em] text-[#e9c27a]/85 uppercase">
                  Lịch sử
                </h2>
                <span className="text-xs font-semibold text-[#fbefd2]/55 tabular-nums">
                  {combinedHistory.length}
                </span>
              </div>

              <div className="tyhb-hide-scrollbar min-h-0 flex-1 divide-y divide-white/8 overflow-y-auto pr-0.5">
                {combinedHistory.length === 0 ? (
                  <div className="flex h-full min-h-[140px] flex-col items-center justify-center text-center">
                    <p className="text-xs text-white/35">Chưa có lượt trúng</p>
                    {stage1NextPlayer && (
                      <p className="mt-1 text-[11px] text-[#e9c27a]/65">
                        Top {stage1NextPlayer.rank} · {stage1NextPlayer.name}
                      </p>
                    )}
                  </div>
                ) : (
                  combinedHistory.map((item) => {
                    const meta = getRarityMeta(item.rarity);
                    const isS2 = item.stage === 'stage2';
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 py-2.5"
                      >
                        <PrizeThumbnail
                          image={item.image}
                          name={item.prizeName}
                          rarity={item.rarity}
                          size="sm"
                          frameless
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="truncate text-xs font-bold text-[#fffdf7]">
                              {item.playerName}
                            </p>
                            <span className="shrink-0 text-[10px] font-semibold text-[#fbefd2]/45 tabular-nums uppercase">
                              {isS2
                                ? item.isExact
                                  ? '±0'
                                  : item.diff != null
                                    ? `±${item.diff}`
                                    : `#${item.turn}`
                                : `T${item.rank}`}
                            </span>
                          </div>
                          <p className={`truncate text-[11px] ${meta.textClass}`}>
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
      </div>

      {/* ================= MODAL MỞ KHÓA PIN BTC ================= */}
      {showAuthModal && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-xs rounded-2xl border border-[#e9c27a]/30 bg-[#081c19] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-['Playfair_Display',serif] text-base font-bold tracking-wide text-[#fffdf7]">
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
              revealFlash === 'legendary'
                ? 'radial-gradient(circle, #ffffff 15%, #fff6cc 55%, #ffd24d 100%)'
                : revealFlash === 'epic'
                  ? 'radial-gradient(circle, #ffffff 18%, #f5d0fe 60%, #c084fc 100%)'
                  : 'radial-gradient(circle, #ffffff 25%, #e0f2fe 70%, #7dd3fc 100%)',
          }}
        />
      )}

      {/* ================= MODAL XÁC NHẬN ĐẶT LẠI PHIÊN QUAY ================= */}
      {showResetModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/82 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl border border-[#ff6b57]/35 bg-[#120d0c] p-6">
            <h3 className="font-['Playfair_Display',serif] text-lg font-bold tracking-wide text-[#fffdf7]">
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
