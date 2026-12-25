import {
  DEFAULT_GACHA_PLAYERS,
  DEFAULT_GACHA_PRIZES,
  DEFAULT_RARITY_RATES,
} from '../data/mockData.js';
import { calculateStandings } from './scoring.js';

export const RARITY_ORDER = ['tier4', 'tier3', 'tier2', 'tier1'];

const LEGACY_RARITY_MAP = {
  common: 'tier1',
  rare: 'tier2',
  epic: 'tier3',
  legendary: 'tier4',
};

export function normalizeRarity(rarity) {
  if (RARITY_ORDER.includes(rarity)) return rarity;
  return LEGACY_RARITY_MAP[rarity] || 'tier1';
}

export const RARITY_META = {
  tier4: {
    key: 'tier4',
    mediaKey: 'legendary',
    label: 'Tier 4 · Cực Hiếm',
    shortLabel: 'Vàng Kim',
    badgeClass:
      'border-[#ffe29b]/80 bg-gradient-to-r from-[#b57a29]/45 to-[#e9c27a]/30 text-[#fff3c4]',
    borderClass: 'border-[#ffd97d]/80',
    textClass: 'text-[#ffe69a]',
    glowColor: 'rgba(255, 212, 102, 0.85)',
    chestGradient: 'from-[#fff6cc] via-[#f5bd42] to-[#9b5f10]',
    confettiPalette: ['#fff8d6', '#ffd966', '#f5b942', '#e9c27a', '#ff9f43', '#d9452b'],
  },
  tier3: {
    key: 'tier3',
    mediaKey: 'epic',
    label: 'Tier 3 · Hiếm',
    shortLabel: 'Tím Huyền',
    badgeClass:
      'border-[#c084fc]/75 bg-gradient-to-r from-[#6d28d9]/45 to-[#a855f7]/30 text-[#f3e8ff]',
    borderClass: 'border-[#c084fc]/75',
    textClass: 'text-[#e9d5ff]',
    glowColor: 'rgba(192, 132, 252, 0.8)',
    chestGradient: 'from-[#f3e8ff] via-[#a855f7] to-[#4c1d95]',
    confettiPalette: ['#f5d0fe', '#c084fc', '#a855f7', '#818cf8', '#fffdf7'],
  },
  tier2: {
    key: 'tier2',
    mediaKey: 'common',
    label: 'Tier 2 · Khá',
    shortLabel: 'Lam Ngọc',
    badgeClass:
      'border-[#38bdf8]/75 bg-gradient-to-r from-[#0369a1]/45 to-[#0ea5e9]/28 text-[#bae6fd]',
    borderClass: 'border-[#38bdf8]/75',
    textClass: 'text-[#7dd3fc]',
    glowColor: 'rgba(38, 156, 255, 0.84)',
    chestGradient: 'from-[#bae6fd] via-[#0ea5e9] to-[#0c4a6e]',
    confettiPalette: ['#bae6fd', '#38bdf8', '#0ea5e9', '#3b82f6', '#60a5fa'],
  },
  tier1: {
    key: 'tier1',
    mediaKey: 'common',
    label: 'Tier 1 · Thường',
    shortLabel: 'Xanh Lá',
    badgeClass:
      'border-[#6ee7b7]/60 bg-gradient-to-r from-[#059669]/35 to-[#34d399]/20 text-[#d1fae5]',
    borderClass: 'border-[#6ee7b7]/60',
    textClass: 'text-[#a7f3d0]',
    glowColor: 'rgba(110, 231, 183, 0.72)',
    chestGradient: 'from-[#ecfdf5] via-[#34d399] to-[#065f46]',
    confettiPalette: ['#ffffff', '#d1fae5', '#6ee7b7', '#34d399', '#fbefd2'],
  },
};

export function getRarityMeta(rarity) {
  return RARITY_META[normalizeRarity(rarity)] || RARITY_META.tier1;
}

export function getSortedPlayers(players = []) {
  const safe = Array.isArray(players) ? players : [];
  return [...safe].sort((a, b) => Number(a.rank || 99) - Number(b.rank || 99));
}

export function getTotalRemainingPrizes(prizes = []) {
  const safe = Array.isArray(prizes) ? prizes : [];
  return safe.reduce((sum, item) => sum + Math.max(0, Number(item.remaining) || 0), 0);
}

export function getTotalPrizeSlots(prizes = []) {
  const safe = Array.isArray(prizes) ? prizes : [];
  return safe.reduce((sum, item) => sum + Math.max(0, Number(item.total) || 0), 0);
}

/**
 * Tính % tỉ lệ thực tế cho từng bậc độ hiếm dựa trên những bậc còn quà (remaining > 0).
 */
export function getEffectiveRarityRates(prizes = [], rarityRates = DEFAULT_RARITY_RATES) {
  const safePrizes = Array.isArray(prizes) ? prizes : [];
  const remainingByRarity = { tier4: 0, tier3: 0, tier2: 0, tier1: 0 };

  safePrizes.forEach((p) => {
    const r = normalizeRarity(p.rarity);
    remainingByRarity[r] += Math.max(0, Number(p.remaining) || 0);
  });

  const availableRarities = RARITY_ORDER.filter((r) => remainingByRarity[r] > 0);
  const effective = { tier4: 0, tier3: 0, tier2: 0, tier1: 0 };

  if (availableRarities.length === 0) {
    return effective;
  }

  let weightSum = 0;
  availableRarities.forEach((r) => {
    weightSum += Math.max(0, Number(rarityRates?.[r]) || 0);
  });

  if (weightSum <= 0) {
    const evenShare = 100 / availableRarities.length;
    availableRarities.forEach((r) => {
      effective[r] = Number(evenShare.toFixed(1));
    });
    return effective;
  }

  availableRarities.forEach((r) => {
    const w = Math.max(0, Number(rarityRates?.[r]) || 0);
    effective[r] = Number(((w / weightSum) * 100).toFixed(1));
  });

  return effective;
}

const ROLL_DECAY_FACTORS = {
  tier1: 1.0,
  tier2: 0.72,
  tier3: 0.45,
  tier4: 0.25,
};

const MIN_RESERVED_HIGH_TIER = 2;

function computeAdjustedTierRates(prizes = [], rarityRates = DEFAULT_RARITY_RATES, remainingRolls = 1) {
  const steps = Math.max(0, Number(remainingRolls || 1) - 1);
  if (steps === 0) {
    return getEffectiveRarityRates(prizes, rarityRates);
  }
  const weighted = {};
  RARITY_ORDER.forEach((r) => {
    const base = Math.max(0, Number(rarityRates?.[r]) || 0);
    const decay = ROLL_DECAY_FACTORS[r] ?? 1;
    weighted[r] = base * Math.pow(decay, steps);
  });
  return getEffectiveRarityRates(prizes, weighted);
}

export function getPlayerTotalRolls(player) {
  const raw = Number(player?.totalRolls);
  if (Number.isFinite(raw)) return Math.max(0, Math.floor(raw));
  return 1;
}

export function getPlayerUsedRolls(playerId, stage1History = []) {
  const targetId = String(playerId);
  return (Array.isArray(stage1History) ? stage1History : []).filter(
    (entry) => String(entry?.playerId) === targetId
  ).length;
}

export function getPlayerRemainingRolls(player, stage1History = []) {
  return Math.max(0, getPlayerTotalRolls(player) - getPlayerUsedRolls(player?.id, stage1History));
}

export function getTotalRollsGranted(players = []) {
  return (Array.isArray(players) ? players : []).reduce(
    (sum, player) => sum + getPlayerTotalRolls(player),
    0
  );
}

/**
 * Tìm người chơi tiếp theo còn lượt quay ở banner chính.
 * Ưu tiên stage1.activePlayerId nếu BTC đã chọn và người đó vẫn còn lượt.
 */
export function getNextStage1Player(players = [], stage1 = {}) {
  const sorted =
    Array.isArray(players) && players.some((p) => p?.isGuest)
      ? getSortedPlayers(players)
      : getStage1AllPlayers(players, stage1);
  const history = Array.isArray(stage1?.history) ? stage1.history : [];
  const activeId = stage1?.activePlayerId ? String(stage1.activePlayerId) : null;

  if (activeId) {
    const activePlayer = sorted.find((p) => String(p.id) === activeId);
    if (activePlayer && getPlayerRemainingRolls(activePlayer, history) > 0) {
      return activePlayer;
    }
  }

  return sorted.find((player) => getPlayerRemainingRolls(player, history) > 0) || null;
}

/**
 * Rút 1 phần quà ở banner chính:
 * - Hỗ trợ nhiều lượt mỗi người chơi.
 * - Rút không hoàn lại, không bao giờ mất trắng.
 */
export function resolveStage1Draw(gachaState, randomFn = Math.random, preferredPlayerId = null) {
  const players = getStage1AllPlayers(gachaState?.players, gachaState?.stage1);
  const prizes = Array.isArray(gachaState?.prizes)
    ? gachaState.prizes.map((p) => ({ ...p, rarity: normalizeRarity(p.rarity) }))
    : [];
  const rarityRates = {
    ...DEFAULT_RARITY_RATES,
    ...(gachaState?.rarityRates || {}),
  };
  const stage1 = gachaState?.stage1 || { activePlayerId: null, rolledPlayerIds: [], history: [] };
  const rolledPlayerIds = Array.isArray(stage1.rolledPlayerIds)
    ? [...stage1.rolledPlayerIds]
    : [];
  const history = Array.isArray(stage1.history) ? [...stage1.history] : [];

  const nextPlayer = getNextStage1Player(players, {
    ...stage1,
    activePlayerId: preferredPlayerId ?? stage1.activePlayerId,
    history,
  });
  if (!nextPlayer) {
    return { ok: false, reason: 'Tất cả người chơi đã sử dụng hết lượt quay.' };
  }

  const availablePrizes = prizes.filter((p) => (Number(p.remaining) || 0) > 0);
  if (availablePrizes.length === 0) {
    return { ok: false, reason: 'Kho quà đã hết, không thể rút thêm.' };
  }

  const highTierRemaining = availablePrizes.reduce((sum, p) => {
    if (p.rarity === 'tier3' || p.rarity === 'tier4') {
      return sum + Math.max(0, Number(p.remaining) || 0);
    }
    return sum;
  }, 0);
  const lowerTierAvailable = availablePrizes.filter(
    (p) => p.rarity !== 'tier3' && p.rarity !== 'tier4'
  );
  const drawPool =
    highTierRemaining <= MIN_RESERVED_HIGH_TIER && lowerTierAvailable.length > 0
      ? lowerTierAvailable
      : availablePrizes;

  const remainingRollsBeforeDraw = getPlayerRemainingRolls(nextPlayer, history);
  const effectiveRates = computeAdjustedTierRates(drawPool, rarityRates, remainingRollsBeforeDraw);
  const rollPct = randomFn() * 100;
  let cumulative = 0;
  let pickedRarity = RARITY_ORDER.find((r) => effectiveRates[r] > 0) || drawPool[0].rarity;

  for (const r of RARITY_ORDER) {
    if (effectiveRates[r] <= 0) continue;
    cumulative += effectiveRates[r];
    if (rollPct <= cumulative) {
      pickedRarity = r;
      break;
    }
  }

  let poolInRarity = drawPool.filter((p) => p.rarity === pickedRarity);
  if (poolInRarity.length === 0) {
    poolInRarity = drawPool;
  }

  const qtyTotal = poolInRarity.reduce(
    (sum, p) => sum + Math.max(0, Number(p.remaining) || 0),
    0
  );
  let targetQty = randomFn() * qtyTotal;
  let pickedPrize = poolInRarity[poolInRarity.length - 1];

  for (const item of poolInRarity) {
    targetQty -= Math.max(0, Number(item.remaining) || 0);
    if (targetQty <= 0) {
      pickedPrize = item;
      break;
    }
  }

  const nextPrizes = prizes.map((p) =>
    p.id === pickedPrize.id
      ? { ...p, remaining: Math.max(0, (Number(p.remaining) || 0) - 1) }
      : p
  );

  const nextRolledIds = rolledPlayerIds.some((id) => String(id) === String(nextPlayer.id))
    ? rolledPlayerIds
    : [...rolledPlayerIds, nextPlayer.id];
  const entry = {
    id: `s1_${Date.now().toString(36)}_${history.length + 1}`,
    turn: history.length + 1,
    stage: 'stage1',
    playerId: nextPlayer.id,
    playerName: nextPlayer.name,
    teamName: nextPlayer.teamName || '',
    rank: Number(nextPlayer.rank) || history.length + 1,
    isGuest: Boolean(nextPlayer.isGuest),
    prizeId: pickedPrize.id,
    prizeName: pickedPrize.name,
    rarity: pickedPrize.rarity,
    image: pickedPrize.image || '/landing/img/prizes/other-gifts.png',
    timestamp: new Date().toISOString(),
  };

  const nextHistory = [...history, entry];
  const remainingAfter = getTotalRemainingPrizes(nextPrizes);
  const nextStillHasRolls = getPlayerRemainingRolls(nextPlayer, nextHistory) > 0;
  const nextActivePlayerId = nextStillHasRolls
    ? nextPlayer.id
    : getNextStage1Player(players, { activePlayerId: null, history: nextHistory })?.id || null;
  const stage1Completed = !nextActivePlayerId || remainingAfter === 0;

  let nextSelectedPrizeId = gachaState?.stage2?.selectedPrizeId || null;
  const stillSelected = nextPrizes.find(
    (p) => p.id === nextSelectedPrizeId && (Number(p.remaining) || 0) > 0
  );
  if (!stillSelected) {
    const fallbackNext = pickDefaultNextStage2Prize(nextPrizes);
    nextSelectedPrizeId = fallbackNext ? fallbackNext.id : null;
  }

  return {
    ok: true,
    entry,
    stage1Completed,
    nextGachaState: {
      ...gachaState,
      prizes: nextPrizes,
      stage1: {
        activePlayerId: nextActivePlayerId,
        rolledPlayerIds: nextRolledIds,
        history: nextHistory,
        extraPlayers: normalizeStage1ExtraPlayers(stage1.extraPlayers),
      },
      stage2: {
        ...(gachaState?.stage2 || {}),
        selectedPrizeId: nextSelectedPrizeId,
      },
    },
  };
}

/**
 * Ưu tiên gợi ý quà nhỏ trước cho Giveaway để BTC chủ động xả quà nhỏ trước, giữ quà xịn lượt cuối.
 */
export function pickDefaultNextStage2Prize(prizes = []) {
  const safe = Array.isArray(prizes) ? prizes : [];
  const available = safe.filter((p) => (Number(p.remaining) || 0) > 0);
  if (available.length === 0) return null;
  return (
    available.find((p) => normalizeRarity(p.rarity) === 'tier1') ||
    available.find((p) => normalizeRarity(p.rarity) === 'tier2') ||
    available.find((p) => normalizeRarity(p.rarity) === 'tier3') ||
    available[0]
  );
}

export const MAX_STAGE1_EXTRA_PLAYERS = 4;

/**
 * Chuẩn hóa danh sách người được thêm vào Rút thăm (GĐ1, tối đa 4 người).
 */
export function normalizeStage1ExtraPlayers(extraPlayers = []) {
  if (!Array.isArray(extraPlayers)) return [];
  const seenIds = new Set();
  return extraPlayers.slice(0, MAX_STAGE1_EXTRA_PLAYERS).map((item, idx) => {
    let id = String(item?.id || `s1_guest_${idx + 1}`).trim() || `s1_guest_${idx + 1}`;
    if (seenIds.has(id)) {
      id = `s1_guest_${idx + 1}_${seenIds.size + 1}`;
    }
    seenIds.add(id);
    const defaultName = `Khách mời ${idx + 1}`;
    const name = String(item?.name ?? defaultName).trim() || defaultName;
    const rawRolls = Number(item?.totalRolls);
    const totalRolls = Number.isFinite(rawRolls) ? Math.max(0, Math.floor(rawRolls)) : 1;
    return {
      id,
      name,
      isGuest: true,
      teamName: 'Khách mời Rút thăm',
      avatar: typeof item?.avatar === 'string' && item.avatar.trim() ? item.avatar.trim() : null,
      totalRolls,
    };
  });
}

/**
 * Danh sách toàn bộ người chơi Rút thăm (GĐ1): 8 tuyển thủ bảng điểm trước + 0–4 khách mời sau.
 */
export function getStage1AllPlayers(players = [], stage1 = {}) {
  const base = getSortedPlayers(players);
  const guests = normalizeStage1ExtraPlayers(stage1?.extraPlayers).map((g, idx) => ({
    ...g,
    rank: base.length + idx + 1,
    guestIndex: idx + 1,
  }));
  return [...base, ...guests];
}

/**
 * Danh sách người chơi tham gia Giveaway (GĐ2): cố định 8 tuyển thủ chính trong bảng điểm.
 */
export function getStage2AllPlayers(players = []) {
  return getSortedPlayers(players);
}

/**
 * Danh sách người chơi đủ điều kiện tham gia lượt hiện tại ở Giai đoạn 2.
 */
export function getStage2EligiblePlayers(players = [], stage2 = {}) {
  const sorted = getStage2AllPlayers(players, stage2);
  if (!stage2?.excludeStage2Winners) {
    return sorted;
  }
  const excludedSet = new Set(
    Array.isArray(stage2?.excludedPlayerIds)
      ? stage2.excludedPlayerIds.map(String)
      : []
  );
  const eligible = sorted.filter((p) => !excludedSet.has(String(p.id)));
  return eligible.length > 0 ? eligible : sorted;
}

/**
 * Kiểm tra tính hợp lệ và trùng lặp của số dự đoán (số nguyên 1 - 100).
 */
export function validateStage2Guesses(eligiblePlayers = [], guesses = {}) {
  const missingPlayerIds = [];
  const invalidPlayerIds = [];
  const byNumber = new Map();

  eligiblePlayers.forEach((player) => {
    const raw = guesses?.[player.id];
    if (raw === '' || raw === null || raw === undefined) {
      missingPlayerIds.push(player.id);
      return;
    }
    const str = String(raw).trim();
    if (!/^\d+$/.test(str)) {
      invalidPlayerIds.push(player.id);
      return;
    }
    const num = Number(str);
    if (!Number.isInteger(num) || num < 1 || num > 99) {
      invalidPlayerIds.push(player.id);
      return;
    }
    if (!byNumber.has(num)) {
      byNumber.set(num, []);
    }
    byNumber.get(num).push(player);
  });

  const duplicateMap = {};
  const duplicatePlayerIds = [];
  const duplicateDescriptions = [];

  byNumber.forEach((list, num) => {
    if (list.length >= 2) {
      duplicateMap[num] = list;
      list.forEach((p) => duplicatePlayerIds.push(p.id));
      const names = list.map((p) => p.name).join(', ');
      duplicateDescriptions.push(`số ${num} (${names})`);
    }
  });

  let errorMessage = '';
  if (duplicateDescriptions.length > 0) {
    errorMessage = `Bị trùng ${duplicateDescriptions.join(' · ')}. Vui lòng đổi số trước khi quay!`;
  } else if (invalidPlayerIds.length > 0) {
    errorMessage = 'Mỗi người phải nhập số nguyên hợp lệ từ 1 đến 99.';
  } else if (missingPlayerIds.length > 0) {
    errorMessage = `Còn ${missingPlayerIds.length} người chưa nhập số dự đoán (1–99).`;
  }

  return {
    isValid:
      missingPlayerIds.length === 0 &&
      invalidPlayerIds.length === 0 &&
      duplicatePlayerIds.length === 0 &&
      eligiblePlayers.length > 0,
    missingPlayerIds,
    invalidPlayerIds,
    duplicateMap,
    duplicatePlayerIds,
    errorMessage,
  };
}

/**
 * Điền nhanh số ngẫu nhiên không trùng nhau (1 - 100) cho các người chơi hợp lệ.
 */
export function generateRandomStage2Guesses(
  eligiblePlayers = [],
  existingGuesses = {},
  randomFn = Math.random
) {
  const pool = Array.from({ length: 99 }, (_, idx) => idx + 1);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const next = { ...(existingGuesses || {}) };
  eligiblePlayers.forEach((player, index) => {
    next[player.id] = pool[index % pool.length];
  });
  return next;
}

/**
 * Chốt người thắng Giai đoạn 2, trừ kho quà, ghi lịch sử và xử lý tự mở lại vòng 8 người nếu đã chia đủ.
 */
function finalizeStage2Winner(
  gachaState,
  rolledNumber,
  diffs,
  winnerPlayerId,
  resolvedBy = 'closest'
) {
  const players = getStage2AllPlayers(gachaState?.players, gachaState?.stage2);
  const prizes = Array.isArray(gachaState?.prizes)
    ? gachaState.prizes.map((p) => ({ ...p }))
    : [];
  const stage2 = gachaState?.stage2 || {};
  const history = Array.isArray(stage2.history) ? [...stage2.history] : [];

  const targetPrize =
    prizes.find((p) => p.id === stage2.selectedPrizeId && (Number(p.remaining) || 0) > 0) ||
    pickDefaultNextStage2Prize(prizes);

  if (!targetPrize) {
    return { ok: false, reason: 'Không còn món quà nào trong kho.' };
  }

  const winnerPlayer =
    players.find((p) => String(p.id) === String(winnerPlayerId)) || players[0];
  const winnerDiffObj = diffs.find((d) => String(d.playerId) === String(winnerPlayer.id));

  const nextPrizes = prizes.map((p) =>
    p.id === targetPrize.id
      ? { ...p, remaining: Math.max(0, (Number(p.remaining) || 0) - 1) }
      : p
  );

  const entry = {
    id: `s2_${Date.now().toString(36)}_${history.length + 1}`,
    turn: history.length + 1,
    stage: 'stage2',
    roundId: Number(stage2.roundId) || 1,
    playerId: winnerPlayer.id,
    playerName: winnerPlayer.name,
    teamName: winnerPlayer.teamName || '',
    rank: Number(winnerPlayer.rank) || 0,
    prizeId: targetPrize.id,
    prizeName: targetPrize.name,
    rarity: targetPrize.rarity,
    image: targetPrize.image || '/landing/img/prizes/other-gifts.png',
    rolledNumber: Number(rolledNumber),
    guess: winnerDiffObj ? Number(winnerDiffObj.guess) : null,
    diff: winnerDiffObj ? Number(winnerDiffObj.diff) : null,
    isExact: winnerDiffObj ? Number(winnerDiffObj.diff) === 0 : false,
    resolvedBy,
    timestamp: new Date().toISOString(),
  };

  let nextExcludedIds = Array.isArray(stage2.excludedPlayerIds)
    ? [...stage2.excludedPlayerIds]
    : [];
  let nextCycleCount = Number(stage2.cycleCount) || 1;
  let cycleReopened = false;

  if (stage2.excludeStage2Winners) {
    if (!nextExcludedIds.some((id) => String(id) === String(winnerPlayer.id))) {
      nextExcludedIds.push(winnerPlayer.id);
    }
    const remainingPrizesAfter = getTotalRemainingPrizes(nextPrizes);
    if (nextExcludedIds.length >= players.length && remainingPrizesAfter > 0) {
      nextExcludedIds = [];
      nextCycleCount += 1;
      cycleReopened = true;
    }
  }

  return {
    ok: true,
    status: 'resolved',
    winner: entry,
    cycleReopened,
    nextGachaState: {
      ...gachaState,
      prizes: nextPrizes,
      stage2: {
        ...stage2,
        selectedPrizeId: targetPrize.id,
        inputUnlocked: false,
        excludedPlayerIds: nextExcludedIds,
        cycleCount: nextCycleCount,
        liveRoll: null,
        lastRoll: {
          status: 'resolved',
          rolledNumber: Number(rolledNumber),
          prizeId: targetPrize.id,
          prizeName: targetPrize.name,
          rarity: targetPrize.rarity,
          diffs,
          tiedPlayerIds: [],
          winnerId: winnerPlayer.id,
          winnerName: winnerPlayer.name,
          winnerGuess: entry.guess,
          winnerDiff: entry.diff,
          isExact: entry.isExact,
          resolvedBy,
          cycleReopened,
          timestamp: entry.timestamp,
        },
        history: [...history, entry],
      },
    },
  };
}

/**
 * Đánh giá kết quả quay số 1 - 100 trong Giai đoạn 2:
 * - Tìm độ lệch nhỏ nhất.
 * - Nếu có >= 2 người hòa -> KHÔNG tự chọn ngẫu nhiên, trả về trạng thái tie để BTC định đoạt.
 */
export function evaluateStage2Roll(gachaState, rolledNumber) {
  const players = getSortedPlayers(gachaState?.players);
  const stage2 = gachaState?.stage2 || {};
  const eligible = getStage2EligiblePlayers(players, stage2);
  const validation = validateStage2Guesses(eligible, stage2.guesses || {});

  if (!validation.isValid) {
    return { ok: false, reason: validation.errorMessage };
  }

  const targetNum = Number(rolledNumber);
  const diffs = eligible.map((player) => {
    const guess = Number(stage2.guesses[player.id]);
    const diff = Math.abs(guess - targetNum);
    return {
      playerId: player.id,
      playerName: player.name,
      rank: Number(player.rank) || 0,
      guess,
      diff,
      isExact: diff === 0,
    };
  });

  const minDiff = Math.min(...diffs.map((d) => d.diff));
  const tiedPlayers = diffs.filter((d) => d.diff === minDiff);

  if (tiedPlayers.length === 1) {
    return finalizeStage2Winner(
      gachaState,
      targetNum,
      diffs,
      tiedPlayers[0].playerId,
      'closest'
    );
  }

  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const targetPrize =
    prizes.find((p) => p.id === stage2.selectedPrizeId && (Number(p.remaining) || 0) > 0) ||
    pickDefaultNextStage2Prize(prizes);

  return {
    ok: true,
    status: 'tie',
    tiedPlayers,
    minDiff,
    rolledNumber: targetNum,
    nextGachaState: {
      ...gachaState,
      stage2: {
        ...stage2,
        inputUnlocked: false,
        liveRoll: null,
        lastRoll: {
          status: 'tie',
          rolledNumber: targetNum,
          prizeId: targetPrize ? targetPrize.id : null,
          prizeName: targetPrize ? targetPrize.name : '',
          rarity: targetPrize ? targetPrize.rarity : 'tier1',
          diffs,
          tiedPlayerIds: tiedPlayers.map((t) => t.playerId),
          minDiff,
          winnerId: null,
          winnerName: null,
          winnerGuess: null,
          winnerDiff: minDiff,
          isExact: minDiff === 0,
          resolvedBy: null,
          cycleReopened: false,
          timestamp: new Date().toISOString(),
        },
      },
    },
  };
}

/**
 * BTC chọn phương án 1 (Đèn định đoạt) sau khi có kết quả hòa khoảng cách.
 */
export function resolveStage2TieBySpotlight(gachaState, chosenWinnerId) {
  const lastRoll = gachaState?.stage2?.lastRoll;
  if (!lastRoll || lastRoll.status !== 'tie') {
    return { ok: false, reason: 'Không có lượt hòa nào cần định đoạt.' };
  }
  const diffs = Array.isArray(lastRoll.diffs) ? lastRoll.diffs : [];
  return finalizeStage2Winner(
    gachaState,
    lastRoll.rolledNumber,
    diffs,
    chosenWinnerId,
    'spotlight'
  );
}

/**
 * BTC chọn phương án 2 (Quay lại số mới): hủy số vừa quay, giữ nguyên số các người chơi đã nhập.
 */
export function cancelStage2TieForReroll(gachaState) {
  return {
    ...gachaState,
    stage2: {
      ...(gachaState?.stage2 || {}),
      liveRoll: null,
      lastRoll: null,
    },
  };
}

/**
 * Chuẩn bị lượt tiếp theo cho Giai đoạn 2 (xử lý giữ số cũ hoặc xóa trống sau mỗi lượt).
 */
export function prepareNextStage2Round(gachaState, preferredPrizeId = null) {
  const stage2 = gachaState?.stage2 || {};
  const prizes = Array.isArray(gachaState?.prizes) ? gachaState.prizes : [];
  const keepNumbers = Boolean(stage2.keepNumbersAfterRound);

  let nextPrizeId = preferredPrizeId || stage2.selectedPrizeId;
  const validSelected = prizes.find(
    (p) => p.id === nextPrizeId && (Number(p.remaining) || 0) > 0
  );
  if (!validSelected) {
    const fallbackPrize = pickDefaultNextStage2Prize(prizes);
    nextPrizeId = fallbackPrize ? fallbackPrize.id : null;
  }

  return {
    ...gachaState,
    stage2: {
      ...stage2,
      selectedPrizeId: nextPrizeId,
      inputUnlocked: false,
      roundId: (Number(stage2.roundId) || 1) + 1,
      liveRoll: null,
      lastRoll: null,
      guesses: keepNumbers ? { ...(stage2.guesses || {}) } : {},
      submittedMeta: keepNumbers ? { ...(stage2.submittedMeta || {}) } : {},
    },
  };
}

/**
 * Đồng bộ thứ tự 8 người chơi từ bảng xếp hạng giải đấu (4 đội x 2 tuyển thủ).
 */
export function syncPlayersFromStandings(
  teams = [],
  warmupMatches = [],
  stage2Matches = [],
  phase = 'warmup',
  currentPlayers = DEFAULT_GACHA_PLAYERS
) {
  if (!Array.isArray(teams) || teams.length === 0) {
    return getSortedPlayers(currentPlayers);
  }
  const standings = calculateStandings(teams, warmupMatches, stage2Matches, phase);
  const existingByName = new Map(
    (Array.isArray(currentPlayers) ? currentPlayers : []).map((p) => [
      String(p.name || '').trim().toLowerCase(),
      p,
    ])
  );

  const synced = [];
  let rank = 1;
  standings.forEach((team) => {
    [team.player1, team.player2].forEach((rawName, slotIdx) => {
      const name = String(rawName || `Tuyển thủ ${rank}`).trim();
      const matched = existingByName.get(name.toLowerCase());
      const teamAvatar = slotIdx === 0 ? team.player1Avatar : team.player2Avatar;
      synced.push({
        id: matched?.id || `p${rank}`,
        rank,
        name,
        teamId: team.teamId,
        teamName: team.teamName,
        mascotId: team.mascotId || matched?.mascotId || null,
        avatar: teamAvatar || matched?.avatar || null,
      });
      rank += 1;
    });
  });

  // Đảm bảo ID không bị trùng
  const seenIds = new Set();
  return synced.map((player, index) => {
    let id = player.id;
    if (seenIds.has(id)) {
      id = `p${index + 1}_${Date.now().toString(36).slice(-3)}`;
    }
    seenIds.add(id);
    return { ...player, id };
  });
}

/**
 * Khởi tạo danh sách 8 tuyển thủ cho Gacha/Giveaway trực tiếp từ danh sách 4 đội hiện tại
 * (giữ nguyên tên đội, tên tuyển thủ, linh thú và ảnh đại diện).
 */
export function buildGachaPlayersFromTeams(teams = []) {
  if (!Array.isArray(teams) || teams.length === 0) {
    return DEFAULT_GACHA_PLAYERS.map((p) => ({ ...p }));
  }

  const normAvatar = (val) =>
    typeof val === 'string' && val.trim() ? val.trim() : null;

  return teams.flatMap((team, teamIndex) => {
    const teamId = team?.id ?? teamIndex + 1;
    const teamName = String(team?.teamName || `Đội ${teamIndex + 1}`).trim();
    const mascotId = team?.mascotId || null;
    return [
      {
        id: `p${teamIndex * 2 + 1}`,
        rank: teamIndex * 2 + 1,
        name: String(team?.player1 || `Tuyển thủ ${teamIndex * 2 + 1}`).trim(),
        teamId,
        teamName,
        mascotId,
        avatar: normAvatar(team?.player1Avatar),
        totalRolls: 1,
      },
      {
        id: `p${teamIndex * 2 + 2}`,
        rank: teamIndex * 2 + 2,
        name: String(team?.player2 || `Tuyển thủ ${teamIndex * 2 + 2}`).trim(),
        teamId,
        teamName,
        mascotId,
        avatar: normAvatar(team?.player2Avatar),
        totalRolls: 1,
      },
    ];
  });
}

/**
 * Hoàn tác đúng 1 lượt Rút thăm (GĐ1) gần nhất:
 * - Gỡ bản ghi cuối trong stage1.history
 * - Cộng trả +1 remaining cho đúng món quà trong kho
 * - Trả lượt quay lại cho đúng người vừa mở
 */
export function undoLastStage1Draw(gachaState) {
  const stage1 = gachaState?.stage1 || {};
  const history = Array.isArray(stage1.history) ? [...stage1.history] : [];
  if (history.length === 0) {
    return { ok: false, reason: 'Chưa có lượt rút thăm nào để hoàn tác.' };
  }

  const removed = history[history.length - 1];
  const nextHistory = history.slice(0, -1);

  const nextPrizes = (Array.isArray(gachaState?.prizes) ? gachaState.prizes : []).map((p) => {
    if (p.id !== removed.prizeId) return { ...p };
    const nextRemaining = (Number(p.remaining) || 0) + 1;
    const nextTotal = Math.max(Number(p.total) || 0, nextRemaining);
    return { ...p, remaining: nextRemaining, total: nextTotal };
  });

  const nextRolledIds = Array.from(new Set(nextHistory.map((h) => String(h.playerId))));
  const allStage1Players = getStage1AllPlayers(gachaState?.players, stage1);
  const removedPlayer = allStage1Players.find(
    (p) => String(p.id) === String(removed.playerId)
  );
  const nextActivePlayerId =
    removedPlayer && getPlayerRemainingRolls(removedPlayer, nextHistory) > 0
      ? String(removedPlayer.id)
      : getNextStage1Player(allStage1Players, {
          ...stage1,
          activePlayerId: null,
          history: nextHistory,
        })?.id || null;

  let nextSelectedPrizeId = gachaState?.stage2?.selectedPrizeId || null;
  if (!nextPrizes.some((p) => p.id === nextSelectedPrizeId && (Number(p.remaining) || 0) > 0)) {
    nextSelectedPrizeId = pickDefaultNextStage2Prize(nextPrizes)?.id || null;
  }

  return {
    ok: true,
    undoneEntry: removed,
    nextGachaState: {
      ...gachaState,
      prizes: nextPrizes,
      stage1: {
        ...stage1,
        activePlayerId: nextActivePlayerId,
        rolledPlayerIds: nextRolledIds,
        history: nextHistory,
        liveDraw: null,
      },
      stage2: {
        ...(gachaState?.stage2 || {}),
        selectedPrizeId: nextSelectedPrizeId,
      },
    },
  };
}

/**
 * Hoàn tác đúng 1 lượt Giveaway (GĐ2) gần nhất:
 * - Gỡ bản ghi cuối trong stage2.history
 * - Cộng trả +1 remaining cho đúng món quà trong kho
 * - Hoàn lại quyền tham gia (bao gồm trường hợp vừa tự mở vòng chia đều mới)
 * - Giữ nguyên số dự đoán của mọi người để BTC quay lại ngay nếu muốn
 */
export function undoLastStage2Win(gachaState) {
  const stage2 = gachaState?.stage2 || {};
  const history = Array.isArray(stage2.history) ? [...stage2.history] : [];
  if (history.length === 0) {
    return { ok: false, reason: 'Chưa có lượt Giveaway nào để hoàn tác.' };
  }

  const removed = history[history.length - 1];
  const nextHistory = history.slice(0, -1);

  const nextPrizes = (Array.isArray(gachaState?.prizes) ? gachaState.prizes : []).map((p) => {
    if (p.id !== removed.prizeId) return { ...p };
    const nextRemaining = (Number(p.remaining) || 0) + 1;
    const nextTotal = Math.max(Number(p.total) || 0, nextRemaining);
    return { ...p, remaining: nextRemaining, total: nextTotal };
  });

  const players = getStage2AllPlayers(gachaState?.players);
  let nextExcludedIds = Array.isArray(stage2.excludedPlayerIds)
    ? [...stage2.excludedPlayerIds]
    : [];
  let nextCycleCount = Number(stage2.cycleCount) || 1;

  if (stage2.excludeStage2Winners) {
    if (nextExcludedIds.some((id) => String(id) === String(removed.playerId))) {
      nextExcludedIds = nextExcludedIds.filter(
        (id) => String(id) !== String(removed.playerId)
      );
    } else if (nextExcludedIds.length === 0 && nextCycleCount > 1) {
      nextCycleCount -= 1;
      nextExcludedIds = players
        .filter((p) => String(p.id) !== String(removed.playerId))
        .map((p) => p.id);
    }
  }

  let nextSelectedPrizeId = stage2.selectedPrizeId || null;
  if (nextPrizes.some((p) => p.id === removed.prizeId && (Number(p.remaining) || 0) > 0)) {
    nextSelectedPrizeId = removed.prizeId;
  } else if (!nextPrizes.some((p) => p.id === nextSelectedPrizeId && (Number(p.remaining) || 0) > 0)) {
    nextSelectedPrizeId = pickDefaultNextStage2Prize(nextPrizes)?.id || null;
  }

  const currentRoundId = Number(stage2.roundId) || 1;
  const removedRoundId = Number(removed.roundId);
  const nextRoundId =
    Number.isFinite(removedRoundId) && removedRoundId >= 1 && currentRoundId > removedRoundId
      ? removedRoundId
      : currentRoundId;

  return {
    ok: true,
    undoneEntry: removed,
    nextGachaState: {
      ...gachaState,
      prizes: nextPrizes,
      stage2: {
        ...stage2,
        selectedPrizeId: nextSelectedPrizeId,
        inputUnlocked: false,
        roundId: nextRoundId,
        excludedPlayerIds: nextExcludedIds,
        cycleCount: nextCycleCount,
        liveRoll: null,
        lastRoll: null,
        history: nextHistory,
      },
    },
  };
}

/**
 * Tạo trạng thái reset phiên quay mới (tùy chọn giữ danh sách quà/người chơi hiện tại hoặc khôi phục mặc định).
 */
export function createResetGachaState(
  currentPlayers = DEFAULT_GACHA_PLAYERS,
  currentPrizes = DEFAULT_GACHA_PRIZES,
  currentRates = DEFAULT_RARITY_RATES,
  restoreDefaults = false,
  currentStage1ExtraPlayers = [],
  currentTeams = null
) {
  const players = restoreDefaults
    ? Array.isArray(currentTeams) && currentTeams.length > 0
      ? buildGachaPlayersFromTeams(currentTeams)
      : DEFAULT_GACHA_PLAYERS.map((p) => ({ ...p }))
    : getSortedPlayers(currentPlayers).map((p, idx) => ({
        ...p,
        rank: Number(p.rank) || idx + 1,
      }));

  const prizes = restoreDefaults
    ? DEFAULT_GACHA_PRIZES.map((p) => ({ ...p }))
    : (Array.isArray(currentPrizes) && currentPrizes.length > 0
        ? currentPrizes
        : DEFAULT_GACHA_PRIZES
      ).map((p) => ({
        ...p,
        remaining: Math.max(0, Number(p.total) || 0),
      }));

  const rarityRates = restoreDefaults
    ? { ...DEFAULT_RARITY_RATES }
    : {
        tier4: Math.max(0, Number(currentRates?.tier4) ?? DEFAULT_RARITY_RATES.tier4),
        tier3: Math.max(0, Number(currentRates?.tier3) ?? DEFAULT_RARITY_RATES.tier3),
        tier2: Math.max(0, Number(currentRates?.tier2) ?? DEFAULT_RARITY_RATES.tier2),
        tier1: Math.max(0, Number(currentRates?.tier1) ?? DEFAULT_RARITY_RATES.tier1),
      };

  const defaultPrize = pickDefaultNextStage2Prize(prizes);

  return {
    activeStage: 'stage1',
    giveawayUnlocked: false,
    players: players.map((p) => ({
      ...p,
      totalRolls: restoreDefaults ? 1 : getPlayerTotalRolls(p),
    })),
    prizes,
    rarityRates,
    stage1: {
      activePlayerId: null,
      rolledPlayerIds: [],
      history: [],
      extraPlayers: restoreDefaults
        ? []
        : normalizeStage1ExtraPlayers(currentStage1ExtraPlayers).map((g) => ({
            ...g,
            totalRolls: getPlayerTotalRolls(g),
          })),
      liveDraw: null,
    },
    stage2: {
      selectedPrizeId: defaultPrize ? defaultPrize.id : null,
      inputUnlocked: false,
      roundId: 1,
      excludeStage2Winners: true,
      keepNumbersAfterRound: false,
      excludedPlayerIds: [],
      extraPlayers: [],
      cycleCount: 1,
      guesses: {},
      submittedMeta: {},
      liveRoll: null,
      lastRoll: null,
      history: [],
    },
  };
}
