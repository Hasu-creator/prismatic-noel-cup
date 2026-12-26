import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { get, onValue, ref, set } from 'firebase/database';
import { initialTournamentData } from '../data/mockData';
import { auth, db, isFirebaseConfigured } from '../lib/firebase';
import { normalizeAvatarValue } from '../utils/avatarUpload';
import { normalizeCheckmateThreshold } from '../utils/scoring';

const LOCAL_STORAGE_KEY = 'prismatic_noel_tournament_v2';
const ADMIN_SESSION_KEY = 'prismatic_noel_admin_session';
const BROADCAST_CHANNEL_NAME = 'prismatic-noel-realtime';
const TOURNAMENT_DB_PATH = 'tournament';
const SYNC_CLIENT_ID = `cli_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const localListeners = new Set();

export function getSyncClientId() {
  return SYNC_CLIENT_ID;
}

function cloneDefaultData() {
  return JSON.parse(JSON.stringify(initialTournamentData));
}

export function getStorageModeLabel() {
  if (isFirebaseConfigured) return 'Firebase Cloud';
  return 'Local Demo';
}

function normalizeGachaState(rawGacha, fallbackGacha) {
  const fb = fallbackGacha || {};
  if (!rawGacha || typeof rawGacha !== 'object') {
    return fb;
  }

  const legacyRarityMap = {
    common: 'tier1',
    rare: 'tier2',
    epic: 'tier3',
    legendary: 'tier4',
  };
  const legacyImageMap = {
    '/landing/img/pass.webp': '/landing/img/prizes/pass.webp',
    '/landing/img/pokemon.webp': '/landing/img/prizes/pokemon.webp',
    '/landing/img/tee14.webp': '/landing/img/prizes/tee14.webp',
    '/landing/img/tee15.webp': '/landing/img/prizes/tee15.webp',
    '/landing/img/wrist.webp': '/landing/img/prizes/wrist.webp',
    '/landing/img/tcg-random.png': '/landing/img/prizes/tcg-random.png',
    '/landing/img/other-gifts.png': '/landing/img/prizes/other-gifts.png',
    '/landing/img/sp-maytim-v2.webp': '/landing/img/sponsors/sp-maytim-v2.webp',
    '/landing/img/sp-vysisters.webp': '/landing/img/sponsors/sp-vysisters.webp',
  };
  const normalizeImage = (val) => {
    const raw = String(val || '/landing/img/prizes/other-gifts.png');
    return legacyImageMap[raw] || raw;
  };

  const validRarities = new Set(['tier4', 'tier3', 'tier2', 'tier1']);
  const normalizeRarity = (val) => {
    if (validRarities.has(val)) return val;
    return legacyRarityMap[val] || 'tier1';
  };

  const players =
    Array.isArray(rawGacha.players) && rawGacha.players.length > 0
      ? rawGacha.players.map((p, idx) => ({
          id: String(p?.id || `p${idx + 1}`),
          rank: Number.isFinite(Number(p?.rank)) ? Number(p.rank) : idx + 1,
          name: String(p?.name || `Người chơi ${idx + 1}`),
          teamId: p?.teamId ?? null,
          teamName: String(p?.teamName || ''),
          avatar: normalizeAvatarValue(p?.avatar),
          totalRolls: Number.isFinite(Number(p?.totalRolls))
            ? Math.max(0, Math.floor(Number(p.totalRolls)))
            : 1,
        }))
      : fb.players;

  const rawPrizes = Array.isArray(rawGacha.prizes) ? rawGacha.prizes : [];
  const hasSplitVcsIds = rawPrizes.some(
    (item) =>
      item?.id === 'gift-vcs-lanyard' ||
      item?.id === 'gift-vcs-holder' ||
      item?.id === 'gift-vcs-wallet'
  );
  const normalizeEntryImage = (entry) => {
    const img = normalizeImage(entry?.image);
    if (entry?.prizeId === 'gift-capybara' && img === '/landing/img/prizes/other-gifts.png') {
      return '/landing/img/prizes/capybara.png';
    }
    return img;
  };

  const prizes =
    rawPrizes.length > 0
      ? rawPrizes.flatMap((item, idx) => {
          const total = Math.max(0, Number(item?.total) || 0);
          const rawRem = Number(item?.remaining);
          const remaining = Number.isFinite(rawRem) ? Math.max(0, Math.min(rawRem, total)) : total;
          const rarity = normalizeRarity(item?.rarity);
          const id = String(item?.id || `gift-${idx + 1}`);

          if (id === 'gift-vcs-acc' && !hasSplitVcsIds) {
            const extraTotal = Math.max(0, total - 3);
            const extraRem = Math.min(extraTotal, Math.max(0, remaining - 3));
            return [
              {
                id: 'gift-vcs-lanyard',
                name: 'Dây đeo thẻ VCS',
                rarity,
                total: 1 + extraTotal,
                remaining: (remaining >= 1 ? 1 : 0) + extraRem,
                image: '/landing/img/prizes/vcs-lanyard.png',
              },
              {
                id: 'gift-vcs-holder',
                name: 'Bao đựng thẻ VCS',
                rarity,
                total: 1,
                remaining: remaining >= 2 ? 1 : 0,
                image: '/landing/img/prizes/vcs-holder.png',
              },
              {
                id: 'gift-vcs-wallet',
                name: 'Ví đựng thẻ VCS',
                rarity,
                total: 1,
                remaining: remaining >= 3 ? 1 : 0,
                image: '/landing/img/prizes/vcs-wallet.png',
              },
            ];
          }

          let image = normalizeImage(item?.image);
          if (id === 'gift-capybara' && image === '/landing/img/prizes/other-gifts.png') {
            image = '/landing/img/prizes/capybara.png';
          }

          return [
            {
              id,
              name: String(item?.name || `Phần quà ${idx + 1}`),
              rarity,
              total,
              remaining,
              image,
            },
          ];
        })
      : fb.prizes;

  const rawRates = rawGacha.rarityRates || {};
  const hasNewRates =
    rawRates.tier1 !== undefined ||
    rawRates.tier2 !== undefined ||
    rawRates.tier3 !== undefined ||
    rawRates.tier4 !== undefined;
  const rarityRates = hasNewRates
    ? {
        tier4: Number.isFinite(Number(rawRates.tier4))
          ? Math.max(0, Number(rawRates.tier4))
          : fb.rarityRates.tier4,
        tier3: Number.isFinite(Number(rawRates.tier3))
          ? Math.max(0, Number(rawRates.tier3))
          : fb.rarityRates.tier3,
        tier2: Number.isFinite(Number(rawRates.tier2))
          ? Math.max(0, Number(rawRates.tier2))
          : fb.rarityRates.tier2,
        tier1: Number.isFinite(Number(rawRates.tier1))
          ? Math.max(0, Number(rawRates.tier1))
          : fb.rarityRates.tier1,
      }
    : { ...fb.rarityRates };

  const rawS1 = rawGacha.stage1 || {};
  const rawLiveDraw = rawS1.liveDraw;
  const liveDraw =
    rawLiveDraw &&
    typeof rawLiveDraw === 'object' &&
    rawLiveDraw.drawId &&
    rawLiveDraw.entry &&
    typeof rawLiveDraw.entry === 'object'
      ? {
          drawId: String(rawLiveDraw.drawId),
          phase: rawLiveDraw.phase === 'revealed' ? 'revealed' : 'opening',
          rarity: normalizeRarity(rawLiveDraw.rarity || rawLiveDraw.entry.rarity),
          startedAt: Number.isFinite(Number(rawLiveDraw.startedAt))
            ? Number(rawLiveDraw.startedAt)
            : 0,
          entry: {
            ...rawLiveDraw.entry,
            rarity: normalizeRarity(rawLiveDraw.entry.rarity),
            image: normalizeEntryImage(rawLiveDraw.entry),
          },
        }
      : null;

  const stage1 = {
    activePlayerId: rawS1.activePlayerId ? String(rawS1.activePlayerId) : null,
    rolledPlayerIds: Array.isArray(rawS1.rolledPlayerIds)
      ? rawS1.rolledPlayerIds.map(String)
      : [],
    history: Array.isArray(rawS1.history)
      ? rawS1.history.map((entry) => ({
          ...entry,
          rarity: normalizeRarity(entry?.rarity),
          image: normalizeEntryImage(entry),
        }))
      : [],
    extraPlayers: Array.isArray(rawS1.extraPlayers)
      ? rawS1.extraPlayers.slice(0, 4).map((item, idx) => ({
          id: String(item?.id || `s1_guest_${idx + 1}`).trim() || `s1_guest_${idx + 1}`,
          name: String(item?.name || `Khách mời ${idx + 1}`).trim() || `Khách mời ${idx + 1}`,
          isGuest: true,
          teamName: 'Khách mời Rút thăm',
          avatar: normalizeAvatarValue(item?.avatar),
          totalRolls: Number.isFinite(Number(item?.totalRolls))
            ? Math.max(0, Math.floor(Number(item.totalRolls)))
            : 1,
        }))
      : [],
    liveDraw,
  };

  const rawS2 = rawGacha.stage2 || {};
  const rawGuesses =
    rawS2.guesses && typeof rawS2.guesses === 'object' ? rawS2.guesses : {};
  const guesses = {};
  Object.keys(rawGuesses).forEach((key) => {
    const val = rawGuesses[key];
    if (val !== null && val !== undefined && val !== '') {
      guesses[String(key)] = Number.isFinite(Number(val)) ? Number(val) : String(val);
    }
  });

  const rawMeta =
    rawS2.submittedMeta && typeof rawS2.submittedMeta === 'object'
      ? rawS2.submittedMeta
      : {};
  const submittedMeta = {};
  Object.keys(rawMeta).forEach((key) => {
    const meta = rawMeta[key];
    if (meta && typeof meta === 'object') {
      submittedMeta[String(key)] = {
        submittedName: String(meta.submittedName || ''),
        source: meta.source === 'player' ? 'player' : 'admin',
        updatedAt: meta.updatedAt || null,
      };
    }
  });

  const rawLastRoll = rawS2.lastRoll;
  const lastRoll =
    rawLastRoll && typeof rawLastRoll === 'object' && rawLastRoll.status
      ? {
          status: rawLastRoll.status === 'tie' ? 'tie' : 'resolved',
          rolledNumber: Number(rawLastRoll.rolledNumber) || 0,
          prizeId: rawLastRoll.prizeId ?? null,
          prizeName: String(rawLastRoll.prizeName || ''),
          rarity: normalizeRarity(rawLastRoll.rarity),
          diffs: Array.isArray(rawLastRoll.diffs) ? rawLastRoll.diffs : [],
          tiedPlayerIds: Array.isArray(rawLastRoll.tiedPlayerIds)
            ? rawLastRoll.tiedPlayerIds.map(String)
            : [],
          minDiff: Number.isFinite(Number(rawLastRoll.minDiff))
            ? Number(rawLastRoll.minDiff)
            : null,
          winnerId: rawLastRoll.winnerId ?? null,
          winnerName: rawLastRoll.winnerName ?? null,
          winnerGuess:
            rawLastRoll.winnerGuess !== undefined && rawLastRoll.winnerGuess !== null
              ? Number(rawLastRoll.winnerGuess)
              : null,
          winnerDiff:
            rawLastRoll.winnerDiff !== undefined && rawLastRoll.winnerDiff !== null
              ? Number(rawLastRoll.winnerDiff)
              : null,
          isExact: Boolean(rawLastRoll.isExact),
          resolvedBy: rawLastRoll.resolvedBy ?? null,
          cycleReopened: Boolean(rawLastRoll.cycleReopened),
          timestamp: rawLastRoll.timestamp ?? null,
        }
      : null;

  const fallbackSelected =
    prizes.find((p) => p.remaining > 0 && p.rarity === 'tier1')?.id ||
    prizes.find((p) => p.remaining > 0 && p.rarity === 'tier2')?.id ||
    prizes.find((p) => p.remaining > 0)?.id ||
    prizes[0]?.id ||
    null;

  const rawLiveRoll = rawS2.liveRoll;
  const liveRoll =
    rawLiveRoll &&
    typeof rawLiveRoll === 'object' &&
    rawLiveRoll.rollId &&
    Number.isFinite(Number(rawLiveRoll.finalNumber))
      ? {
          rollId: String(rawLiveRoll.rollId),
          finalNumber: Number(rawLiveRoll.finalNumber),
          status: rawLiveRoll.status === 'tie' ? 'tie' : 'resolved',
          targetPlayerIds: Array.isArray(rawLiveRoll.targetPlayerIds)
            ? rawLiveRoll.targetPlayerIds.map(String)
            : [],
          eligiblePlayerIds: Array.isArray(rawLiveRoll.eligiblePlayerIds)
            ? rawLiveRoll.eligiblePlayerIds.map(String)
            : [],
          startedAt: Number.isFinite(Number(rawLiveRoll.startedAt))
            ? Number(rawLiveRoll.startedAt)
            : 0,
        }
      : null;

  const stage2 = {
    selectedPrizeId:
      rawS2.selectedPrizeId && prizes.some((p) => p.id === rawS2.selectedPrizeId)
        ? String(rawS2.selectedPrizeId)
        : fallbackSelected,
    inputUnlocked: Boolean(rawS2.inputUnlocked),
    roundId: Number.isFinite(Number(rawS2.roundId)) ? Math.max(1, Number(rawS2.roundId)) : 1,
    excludeStage2Winners:
      typeof rawS2.excludeStage2Winners === 'boolean'
        ? rawS2.excludeStage2Winners
        : true,
    keepNumbersAfterRound: Boolean(rawS2.keepNumbersAfterRound),
    excludedPlayerIds: Array.isArray(rawS2.excludedPlayerIds)
      ? rawS2.excludedPlayerIds.map(String)
      : [],
    extraPlayers: [],
    cycleCount: Number.isFinite(Number(rawS2.cycleCount))
      ? Math.max(1, Number(rawS2.cycleCount))
      : 1,
    guesses,
    submittedMeta,
    lastRoll,
    liveRoll,
    history: Array.isArray(rawS2.history)
      ? rawS2.history.map((entry) => ({
          ...entry,
          image: normalizeEntryImage(entry),
        }))
      : [],
  };

  return {
    activeStage: rawGacha.activeStage === 'stage2' ? 'stage2' : 'stage1',
    giveawayUnlocked: Boolean(rawGacha.giveawayUnlocked),
    players,
    prizes,
    rarityRates,
    stage1,
    stage2,
  };
}

/**
 * Đối chiếu & đồng bộ 2 chiều avatar + thông tin đội giữa `teams` (/bang-diem) và `gachaState.players` (/vong-quay).
 * - Nếu 1 bên có avatar mà bên kia null (vd sau khi reset mặc định), tự bù lại để 2 trang luôn khớp.
 * - Nếu cả 2 bên đều null (đã xóa ở cả 2 bên), giữ nguyên null (hiển thị Thủy Thần mặc định).
 * - Chặn hoàn toàn đường dẫn ảnh linh thú cũ thông qua `normalizeAvatarValue`.
 */
function reconcileTeamAndGachaPlayers(teams, gachaPlayers) {
  const nextTeams = (Array.isArray(teams) ? teams : []).map((t) => {
    const { mascotId: _ignoredMascot, ...rest } = t || {};
    return { ...rest };
  });
  const nextGachaPlayers = (Array.isArray(gachaPlayers) ? gachaPlayers : []).map((p) => {
    const { mascotId: _ignoredMascot, ...rest } = p || {};
    return { ...rest };
  });
  const claimedIndices = new Set();

  nextTeams.forEach((team, teamIdx) => {
    const slot1Id = `p${teamIdx * 2 + 1}`;
    const slot2Id = `p${teamIdx * 2 + 2}`;
    const p1Name = String(team.player1 || '').trim().toLowerCase();
    const p2Name = String(team.player2 || '').trim().toLowerCase();

    const memberIndices = [];
    nextGachaPlayers.forEach((p, idx) => {
      if (
        !claimedIndices.has(idx) &&
        p?.teamId != null &&
        Number(p.teamId) === Number(team.id)
      ) {
        memberIndices.push(idx);
      }
    });
    if (memberIndices.length < 2) {
      nextGachaPlayers.forEach((p, idx) => {
        if (
          !claimedIndices.has(idx) &&
          !memberIndices.includes(idx) &&
          (p?.id === slot1Id || p?.id === slot2Id)
        ) {
          memberIndices.push(idx);
        }
      });
    }

    let idx1 = memberIndices.find(
      (i) => p1Name !== '' && String(nextGachaPlayers[i]?.name || '').trim().toLowerCase() === p1Name
    );
    let idx2 = memberIndices.find(
      (i) =>
        i !== idx1 &&
        p2Name !== '' &&
        String(nextGachaPlayers[i]?.name || '').trim().toLowerCase() === p2Name
    );
    if (idx1 === undefined) {
      idx1 = memberIndices.find((i) => i !== idx2 && nextGachaPlayers[i]?.id === slot1Id);
    }
    if (idx2 === undefined) {
      idx2 = memberIndices.find((i) => i !== idx1 && nextGachaPlayers[i]?.id === slot2Id);
    }
    if (idx1 === undefined) {
      idx1 = memberIndices.find((i) => i !== idx2);
    }
    if (idx2 === undefined) {
      idx2 = memberIndices.find((i) => i !== idx1);
    }

    if (idx1 !== undefined) {
      claimedIndices.add(idx1);
      const gp1 = nextGachaPlayers[idx1];
      const resolvedAvatar1 =
        normalizeAvatarValue(team.player1Avatar) || normalizeAvatarValue(gp1.avatar) || null;
      team.player1Avatar = resolvedAvatar1;
      nextGachaPlayers[idx1] = {
        ...gp1,
        teamId: team.id,
        teamName: team.teamName || gp1.teamName,
        avatar: resolvedAvatar1,
      };
    }

    if (idx2 !== undefined) {
      claimedIndices.add(idx2);
      const gp2 = nextGachaPlayers[idx2];
      const resolvedAvatar2 =
        normalizeAvatarValue(team.player2Avatar) || normalizeAvatarValue(gp2.avatar) || null;
      team.player2Avatar = resolvedAvatar2;
      nextGachaPlayers[idx2] = {
        ...gp2,
        teamId: team.id,
        teamName: team.teamName || gp2.teamName,
        avatar: resolvedAvatar2,
      };
    }
  });

  return { teams: nextTeams, gachaPlayers: nextGachaPlayers };
}

/**
 * Chuẩn hóa dữ liệu đọc từ Firebase RTDB (vì Firebase bỏ qua mảng rỗng []).
 */
export function normalizeTournamentData(raw) {
  const fallback = cloneDefaultData();
  if (!raw || typeof raw !== 'object' || Object.keys(raw).length === 0) {
    return fallback;
  }

  const rawStage = raw.wheelState?.stage;
  const stage =
    rawStage === 'mythic_wheel' || rawStage === 'finished'
      ? rawStage
      : 'blind_bag';

  const rawEvent = raw.lastScoreEvent;
  const lastScoreEvent =
    rawEvent && typeof rawEvent === 'object' && rawEvent.id
      ? {
          id: String(rawEvent.id),
          type: String(rawEvent.type || 'match_add'),
          stage: rawEvent.stage === 'stage2' ? 'stage2' : 'warmup',
          matchNumber: Number.isFinite(Number(rawEvent.matchNumber))
            ? Number(rawEvent.matchNumber)
            : null,
          label: rawEvent.label ? String(rawEvent.label) : null,
          placements: Array.isArray(rawEvent.placements)
            ? rawEvent.placements.map(Number)
            : [],
          updatedAt: rawEvent.updatedAt ?? raw.updatedAt ?? null,
          clientId: rawEvent.clientId ? String(rawEvent.clientId) : null,
        }
      : null;

  const baseTeams = (Array.isArray(raw.teams) && raw.teams.length > 0 ? raw.teams : fallback.teams).map(
    (team, idx) => {
      const { mascotId: _ignoredMascot, ...rest } = team || {};
      return {
        ...rest,
        id: Number(rest?.id ?? idx + 1),
        avatar: normalizeAvatarValue(rest?.avatar),
        player1Avatar: normalizeAvatarValue(rest?.player1Avatar),
        player2Avatar: normalizeAvatarValue(rest?.player2Avatar),
      };
    }
  );

  const normalizedGacha = normalizeGachaState(raw.gachaState, fallback.gachaState);
  const { teams: reconciledTeams, gachaPlayers: reconciledGachaPlayers } =
    reconcileTeamAndGachaPlayers(baseTeams, normalizedGacha.players);

  return {
    phase: raw.phase === 'stage2' ? 'stage2' : 'warmup',
    checkmateThreshold: normalizeCheckmateThreshold(
      raw.checkmateThreshold,
      fallback.checkmateThreshold
    ),
    teams: reconciledTeams,
    warmupMatches: Array.isArray(raw.warmupMatches) ? raw.warmupMatches : [],
    stage2Matches: Array.isArray(raw.stage2Matches) ? raw.stage2Matches : [],
    players:
      Array.isArray(raw.players) && raw.players.length > 0
        ? raw.players
        : fallback.players,
    wheelState: {
      stage,
      blindBagDeck: Array.isArray(raw.wheelState?.blindBagDeck)
        ? raw.wheelState.blindBagDeck
        : fallback.wheelState.blindBagDeck,
      blindBagHistory: Array.isArray(raw.wheelState?.blindBagHistory)
        ? raw.wheelState.blindBagHistory
        : [],
      mythicStep: Number.isFinite(Number(raw.wheelState?.mythicStep))
        ? Number(raw.wheelState.mythicStep)
        : 0,
      mythicHistory: Array.isArray(raw.wheelState?.mythicHistory)
        ? raw.wheelState.mythicHistory
        : [],
      currentTurn: raw.wheelState?.currentTurn ?? 1,
      smallPrizeDeck: Array.isArray(raw.wheelState?.smallPrizeDeck)
        ? raw.wheelState.smallPrizeDeck
        : fallback.wheelState.smallPrizeDeck,
      activeStatus: raw.wheelState?.activeStatus ?? 'idle',
      currentPrize: raw.wheelState?.currentPrize ?? null,
      lastWinnerIds: Array.isArray(raw.wheelState?.lastWinnerIds)
        ? raw.wheelState.lastWinnerIds
        : [],
      history: Array.isArray(raw.wheelState?.history) ? raw.wheelState.history : [],
    },
    gachaState: {
      ...normalizedGacha,
      players: reconciledGachaPlayers,
    },
    lastScoreEvent,
    updatedAt: raw.updatedAt ?? null,
  };
}

function readLocalTournamentData() {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return cloneDefaultData();
    return normalizeTournamentData(JSON.parse(raw));
  } catch {
    return cloneDefaultData();
  }
}

function writeLocalTournamentData(data) {
  const normalized = normalizeTournamentData({
    ...data,
    updatedAt: new Date().toISOString(),
  });
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalized));

  localListeners.forEach((listener) => {
    listener(normalized);
  });

  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.postMessage({
      type: 'TOURNAMENT_UPDATE',
      senderId: SYNC_CLIENT_ID,
      payload: normalized,
    });
    channel.close();
  }
  return normalized;
}

/**
 * Lắng nghe dữ liệu giải đấu theo thời gian thực (Firebase RTDB hoặc Local BroadcastChannel).
 */
export function subscribeTournamentData(onChange, onError) {
  let lastDeliveredFingerprint = null;
  let disposed = false;

  const deliver = (data) => {
    if (disposed) return;
    const fp = JSON.stringify(data);
    if (fp === lastDeliveredFingerprint) return;
    lastDeliveredFingerprint = fp;
    onChange(data);
  };

  if (isFirebaseConfigured && db) {
    const tournamentRef = ref(db, TOURNAMENT_DB_PATH);
    const unsubValue = onValue(
      tournamentRef,
      (snapshot) => {
        const data = snapshot.exists()
          ? normalizeTournamentData(snapshot.val())
          : cloneDefaultData();
        deliver(data);
      },
      (error) => {
        if (typeof onError === 'function') onError(error);
      }
    );

    const resyncFromCloud = () => {
      if (disposed) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      get(tournamentRef)
        .then((snapshot) => {
          const data = snapshot.exists()
            ? normalizeTournamentData(snapshot.val())
            : cloneDefaultData();
          deliver(data);
        })
        .catch((error) => {
          if (typeof onError === 'function') onError(error);
        });
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', resyncFromCloud);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pageshow', resyncFromCloud);
      window.addEventListener('online', resyncFromCloud);
    }

    return () => {
      disposed = true;
      unsubValue();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', resyncFromCloud);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('pageshow', resyncFromCloud);
        window.removeEventListener('online', resyncFromCloud);
      }
    };
  }

  // Fallback Local Realtime: phát ngay dữ liệu hiện tại + đồng bộ tức thì cùng tab và giữa các tab
  localListeners.add(deliver);
  deliver(readLocalTournamentData());

  const handleStorage = (event) => {
    if (event.key === LOCAL_STORAGE_KEY) {
      deliver(readLocalTournamentData());
    }
  };

  window.addEventListener('storage', handleStorage);

  let channel = null;
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    channel.onmessage = (event) => {
      if (
        event.data?.type === 'TOURNAMENT_UPDATE' &&
        event.data?.senderId !== SYNC_CLIENT_ID
      ) {
        deliver(normalizeTournamentData(event.data.payload));
      }
    };
  }

  const resyncFromLocal = () => {
    if (disposed) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    deliver(readLocalTournamentData());
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', resyncFromLocal);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', resyncFromLocal);
    window.addEventListener('focus', resyncFromLocal);
    window.addEventListener('online', resyncFromLocal);
  }

  return () => {
    disposed = true;
    localListeners.delete(deliver);
    window.removeEventListener('storage', handleStorage);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', resyncFromLocal);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pageshow', resyncFromLocal);
      window.removeEventListener('focus', resyncFromLocal);
      window.removeEventListener('online', resyncFromLocal);
    }
    if (channel) channel.close();
  };
}

/**
 * Theo dõi trạng thái kết nối đồng bộ thời gian thực (Firebase RTDB hoặc Local Demo).
 */
export function subscribeSyncStatus(onStatus) {
  const isOffline = () =>
    typeof navigator !== 'undefined' && navigator.onLine === false;

  if (isFirebaseConfigured && db) {
    let connected = false;
    const emitFirebaseStatus = () => {
      onStatus({
        state: connected ? 'live' : isOffline() ? 'offline' : 'reconnecting',
        mode: 'firebase',
      });
    };

    emitFirebaseStatus();
    const unsubConn = onValue(ref(db, '.info/connected'), (snapshot) => {
      connected = Boolean(snapshot.val());
      emitFirebaseStatus();
    });

    const handleNetworkChange = () => emitFirebaseStatus();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleNetworkChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleNetworkChange);
      window.addEventListener('offline', handleNetworkChange);
      window.addEventListener('pageshow', handleNetworkChange);
    }

    return () => {
      unsubConn();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleNetworkChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleNetworkChange);
        window.removeEventListener('offline', handleNetworkChange);
        window.removeEventListener('pageshow', handleNetworkChange);
      }
    };
  }

  const emitLocalStatus = () => {
    onStatus({
      state: isOffline() ? 'offline' : 'local',
      mode: 'local',
    });
  };

  emitLocalStatus();
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', emitLocalStatus);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', emitLocalStatus);
    window.addEventListener('offline', emitLocalStatus);
    window.addEventListener('pageshow', emitLocalStatus);
  }

  return () => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', emitLocalStatus);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', emitLocalStatus);
      window.removeEventListener('offline', emitLocalStatus);
      window.removeEventListener('pageshow', emitLocalStatus);
    }
  };
}

/**
 * Gửi tên & số dự đoán Giveaway (1–100) từ thiết bị người chơi về sân khấu chính.
 */
export async function submitPlayerGiveawayGuess({ playerId, playerName, guessNumber }) {
  const num = Number(guessNumber);
  if (!Number.isInteger(num) || num < 1 || num > 99) {
    return {
      ok: false,
      error: 'Vui lòng nhập số nguyên hợp lệ từ 1 đến 99.',
    };
  }
  const safeId = String(playerId || '').trim();
  const safeName = String(playerName || '').trim();
  if (!safeId) {
    return { ok: false, error: 'Vui lòng chọn tên người chơi.' };
  }

  const meta = {
    submittedName: safeName,
    source: 'player',
    updatedAt: new Date().toISOString(),
  };

  if (isFirebaseConfigured && db) {
    try {
      await Promise.all([
        set(ref(db, `${TOURNAMENT_DB_PATH}/gachaState/stage2/guesses/${safeId}`), num),
        set(ref(db, `${TOURNAMENT_DB_PATH}/gachaState/stage2/submittedMeta/${safeId}`), meta),
      ]);
      return { ok: true, synced: true, permissionDenied: false };
    } catch (err) {
      const code = String(err?.code || err?.message || '').toLowerCase();
      if (code.includes('permission') || code.includes('denied')) {
        return { ok: true, synced: false, permissionDenied: true };
      }
      return {
        ok: true,
        synced: false,
        permissionDenied: false,
        warning: err?.message || 'Chưa đồng bộ được lên Firebase.',
      };
    }
  }

  // Local Realtime Demo: kiểm tra trùng số & cập nhật tức thì qua localStorage + BroadcastChannel
  const current = readLocalTournamentData();
  const gacha = current.gachaState;
  const stage2 = gacha.stage2 || {};
  const guesses = { ...(stage2.guesses || {}) };
  const submittedMeta = { ...(stage2.submittedMeta || {}) };

  const duplicateEntry = Object.entries(guesses).find(
    ([otherId, otherVal]) => otherId !== safeId && Number(otherVal) === num
  );
  if (duplicateEntry) {
    const allStage2Players = Array.isArray(gacha.players) ? gacha.players : [];
    const otherPlayer = allStage2Players.find((p) => String(p.id) === duplicateEntry[0]);
    const otherName = otherPlayer?.name || 'người chơi khác';
    return {
      ok: false,
      duplicate: true,
      error: `Số ${num} đã được ${otherName} chọn! Vui lòng chọn số khác.`,
    };
  }

  guesses[safeId] = num;
  submittedMeta[safeId] = meta;

  writeLocalTournamentData({
    ...current,
    gachaState: {
      ...gacha,
      stage2: {
        ...stage2,
        guesses,
        submittedMeta,
      },
    },
  });

  return { ok: true, synced: true, permissionDenied: false };
}

/**
 * Lưu trạng thái giải đấu lên Firebase RTDB (hoặc Local Store khi dev).
 */
export async function saveTournamentData(nextData) {
  const payload = normalizeTournamentData({
    ...nextData,
    updatedAt: new Date().toISOString(),
  });

  if (isFirebaseConfigured && db) {
    await set(ref(db, TOURNAMENT_DB_PATH), payload);
    return payload;
  }

  return writeLocalTournamentData(payload);
}

/**
 * Khôi phục toàn bộ dữ liệu giải đấu về mặc định ban đầu.
 */
export async function resetTournamentData() {
  return saveTournamentData(cloneDefaultData());
}

/**
 * Xuất bản sao lưu dự phòng (.json) về máy BTC.
 */
export function downloadBackupJson(data) {
  const normalized = normalizeTournamentData(data);
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const blob = new Blob([JSON.stringify(normalized, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `thinh-yen-hop-bich-backup-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/**
 * Đọc và kiểm tra cấu trúc file backup .json trước khi khôi phục.
 */
export async function parseBackupJsonFile(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.teams)) {
    throw new Error('File backup không đúng định dạng giải đấu Thịnh Yến Hợp Bích.');
  }
  return normalizeTournamentData(parsed);
}

/**
 * Đăng nhập trang quản trị /admin (Firebase Auth hoặc PIN Local Demo).
 */
export async function signInAdmin(pinOrPassword) {
  const trimmed = String(pinOrPassword ?? '').trim();
  if (!trimmed) {
    throw new Error('Vui lòng nhập mã PIN hoặc mật khẩu BTC.');
  }

  if (isFirebaseConfigured && auth) {
    const adminEmail =
      import.meta.env.VITE_ADMIN_EMAIL || 'admin@prismatic-noel.local';
    await signInWithEmailAndPassword(auth, adminEmail, trimmed);
    return true;
  }

  const expectedPin = String(import.meta.env.VITE_ADMIN_PIN || '2026');
  if (trimmed !== expectedPin) {
    throw new Error('Mã PIN không chính xác.');
  }
  window.sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
  return true;
}

export async function signOutAdmin() {
  if (isFirebaseConfigured && auth) {
    await signOut(auth);
    return;
  }
  window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
}

export function subscribeAdminSession(onChange) {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, (user) => {
      onChange(Boolean(user));
    });
  }

  onChange(window.sessionStorage.getItem(ADMIN_SESSION_KEY) === '1');
  return () => {};
}
