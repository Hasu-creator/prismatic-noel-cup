import {
  DEFAULT_GACHA_PLAYERS,
  DEFAULT_GACHA_PRIZES,
  DEFAULT_RARITY_RATES,
} from '../data/mockData.js';
import { calculateStandings } from './scoring.js';

export const RARITY_ORDER = ['legendary', 'epic', 'common'];

export const RARITY_META = {
  legendary: {
    key: 'legendary',
    label: 'Quà Lớn',
    shortLabel: 'Vàng Kim',
    badgeClass:
      'border-[#ffe29b]/80 bg-gradient-to-r from-[#b57a29]/45 to-[#e9c27a]/30 text-[#fff3c4]',
    borderClass: 'border-[#ffd97d]/80',
    textClass: 'text-[#ffe69a]',
    glowColor: 'rgba(255, 212, 102, 0.85)',
    chestGradient: 'from-[#fff6cc] via-[#f5bd42] to-[#9b5f10]',
    confettiPalette: ['#fff8d6', '#ffd966', '#f5b942', '#e9c27a', '#ff9f43', '#d9452b'],
  },
  epic: {
    key: 'epic',
    label: 'Quà Vừa',
    shortLabel: 'Tím Huyền',
    badgeClass:
      'border-[#c084fc]/75 bg-gradient-to-r from-[#6d28d9]/45 to-[#a855f7]/30 text-[#f3e8ff]',
    borderClass: 'border-[#c084fc]/75',
    textClass: 'text-[#e9d5ff]',
    glowColor: 'rgba(192, 132, 252, 0.8)',
    chestGradient: 'from-[#f3e8ff] via-[#a855f7] to-[#4c1d95]',
    confettiPalette: ['#f5d0fe', '#c084fc', '#a855f7', '#818cf8', '#fffdf7'],
  },
  common: {
    key: 'common',
    label: 'Quà Nhỏ',
    shortLabel: 'Xanh Ngọc',
    badgeClass:
      'border-[#7dd3fc]/60 bg-gradient-to-r from-[#0284c7]/35 to-[#38bdf8]/20 text-[#e0f2fe]',
    borderClass: 'border-[#7dd3fc]/60',
    textClass: 'text-[#bae6fd]',
    glowColor: 'rgba(125, 211, 252, 0.72)',
    chestGradient: 'from-[#f0f9ff] via-[#38bdf8] to-[#0c4a6e]',
    confettiPalette: ['#ffffff', '#e0f2fe', '#7dd3fc', '#67e8f9', '#fbefd2'],
  },
};

export function getRarityMeta(rarity) {
  return RARITY_META[rarity] || RARITY_META.common;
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
  const remainingByRarity = { legendary: 0, epic: 0, common: 0 };

  safePrizes.forEach((p) => {
    const r = RARITY_ORDER.includes(p.rarity) ? p.rarity : 'common';
    remainingByRarity[r] += Math.max(0, Number(p.remaining) || 0);
  });

  const availableRarities = RARITY_ORDER.filter((r) => remainingByRarity[r] > 0);
  const effective = { legendary: 0, epic: 0, common: 0 };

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

/**
 * Tìm người chơi tiếp theo theo thứ tự bảng xếp hạng Top 1 -> Top 8 chưa quay GĐ1.
 */
export function getNextStage1Player(players = [], stage1 = {}) {
  const sorted = getSortedPlayers(players);
  const rolledSet = new Set(
    Array.isArray(stage1?.rolledPlayerIds) ? stage1.rolledPlayerIds.map(String) : []
  );
  return sorted.find((player) => !rolledSet.has(String(player.id))) || null;
}

/**
 * Rút 1 phần quà ở Giai đoạn 1 (Banner Gacha kiểu TFT):
 * - Thứ tự Top 1 -> Top 8, mỗi người 1 lượt.
 * - Rút không hoàn lại, không bao giờ mất trắng.
 */
export function resolveStage1Draw(gachaState, randomFn = Math.random) {
  const players = getSortedPlayers(gachaState?.players);
  const prizes = Array.isArray(gachaState?.prizes)
    ? gachaState.prizes.map((p) => ({ ...p }))
    : [];
  const rarityRates = {
    ...DEFAULT_RARITY_RATES,
    ...(gachaState?.rarityRates || {}),
  };
  const stage1 = gachaState?.stage1 || { rolledPlayerIds: [], history: [] };
  const rolledPlayerIds = Array.isArray(stage1.rolledPlayerIds)
    ? [...stage1.rolledPlayerIds]
    : [];
  const history = Array.isArray(stage1.history) ? [...stage1.history] : [];

  const nextPlayer = getNextStage1Player(players, { rolledPlayerIds });
  if (!nextPlayer) {
    return { ok: false, reason: 'Cả 8 người chơi đã hoàn tất lượt quay Giai đoạn 1.' };
  }

  const availablePrizes = prizes.filter((p) => (Number(p.remaining) || 0) > 0);
  if (availablePrizes.length === 0) {
    return { ok: false, reason: 'Kho quà đã hết, không thể rút thêm.' };
  }

  const effectiveRates = getEffectiveRarityRates(prizes, rarityRates);
  const rollPct = randomFn() * 100;
  let cumulative = 0;
  let pickedRarity = RARITY_ORDER.find((r) => effectiveRates[r] > 0) || availablePrizes[0].rarity;

  for (const r of RARITY_ORDER) {
    if (effectiveRates[r] <= 0) continue;
    cumulative += effectiveRates[r];
    if (rollPct <= cumulative) {
      pickedRarity = r;
      break;
    }
  }

  let poolInRarity = availablePrizes.filter((p) => p.rarity === pickedRarity);
  if (poolInRarity.length === 0) {
    poolInRarity = availablePrizes;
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

  const nextRolledIds = [...rolledPlayerIds, nextPlayer.id];
  const entry = {
    id: `s1_${Date.now().toString(36)}_${history.length + 1}`,
    turn: history.length + 1,
    stage: 'stage1',
    playerId: nextPlayer.id,
    playerName: nextPlayer.name,
    teamName: nextPlayer.teamName || '',
    rank: Number(nextPlayer.rank) || history.length + 1,
    prizeId: pickedPrize.id,
    prizeName: pickedPrize.name,
    rarity: pickedPrize.rarity,
    image: pickedPrize.image || '/landing/img/other-gifts.png',
    timestamp: new Date().toISOString(),
  };

  const remainingAfter = getTotalRemainingPrizes(nextPrizes);
  const stage1Completed = nextRolledIds.length >= players.length || remainingAfter === 0;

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
        rolledPlayerIds: nextRolledIds,
        history: [...history, entry],
      },
      stage2: {
        ...(gachaState?.stage2 || {}),
        selectedPrizeId: nextSelectedPrizeId,
      },
    },
  };
}

/**
 * Ưu tiên gợi ý quà nhỏ trước cho Giai đoạn 2 để BTC chủ động xả quà nhỏ trước, giữ quà xịn lượt cuối.
 */
export function pickDefaultNextStage2Prize(prizes = []) {
  const safe = Array.isArray(prizes) ? prizes : [];
  const available = safe.filter((p) => (Number(p.remaining) || 0) > 0);
  if (available.length === 0) return null;
  return (
    available.find((p) => p.rarity === 'common') ||
    available.find((p) => p.rarity === 'epic') ||
    available[0]
  );
}

/**
 * Danh sách người chơi đủ điều kiện tham gia lượt hiện tại ở Giai đoạn 2.
 */
export function getStage2EligiblePlayers(players = [], stage2 = {}) {
  const sorted = getSortedPlayers(players);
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
    if (!Number.isInteger(num) || num < 1 || num > 100) {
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
    errorMessage = 'Mỗi người phải nhập số nguyên hợp lệ từ 1 đến 100.';
  } else if (missingPlayerIds.length > 0) {
    errorMessage = `Còn ${missingPlayerIds.length} người chưa nhập số dự đoán (1–100).`;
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
  const pool = Array.from({ length: 100 }, (_, idx) => idx + 1);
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
  const players = getSortedPlayers(gachaState?.players);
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
    image: targetPrize.image || '/landing/img/other-gifts.png',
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
        lastRoll: {
          status: 'tie',
          rolledNumber: targetNum,
          prizeId: targetPrize ? targetPrize.id : null,
          prizeName: targetPrize ? targetPrize.name : '',
          rarity: targetPrize ? targetPrize.rarity : 'common',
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
    [team.player1, team.player2].forEach((rawName) => {
      const name = String(rawName || `Tuyển thủ ${rank}`).trim();
      const matched = existingByName.get(name.toLowerCase());
      synced.push({
        id: matched?.id || `p${rank}`,
        rank,
        name,
        teamId: team.teamId,
        teamName: team.teamName,
        mascotId: team.mascotId || matched?.mascotId || null,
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
 * Tạo trạng thái reset phiên quay mới (tùy chọn giữ danh sách quà/người chơi hiện tại hoặc khôi phục mặc định).
 */
export function createResetGachaState(
  currentPlayers = DEFAULT_GACHA_PLAYERS,
  currentPrizes = DEFAULT_GACHA_PRIZES,
  currentRates = DEFAULT_RARITY_RATES,
  restoreDefaults = false
) {
  const players = restoreDefaults
    ? DEFAULT_GACHA_PLAYERS.map((p) => ({ ...p }))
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
        legendary: Math.max(0, Number(currentRates?.legendary) ?? DEFAULT_RARITY_RATES.legendary),
        epic: Math.max(0, Number(currentRates?.epic) ?? DEFAULT_RARITY_RATES.epic),
        common: Math.max(0, Number(currentRates?.common) ?? DEFAULT_RARITY_RATES.common),
      };

  const defaultPrize = pickDefaultNextStage2Prize(prizes);

  return {
    activeStage: 'stage1',
    players,
    prizes,
    rarityRates,
    stage1: {
      rolledPlayerIds: [],
      history: [],
    },
    stage2: {
      selectedPrizeId: defaultPrize ? defaultPrize.id : null,
      inputUnlocked: false,
      roundId: 1,
      excludeStage2Winners: true,
      keepNumbersAfterRound: false,
      excludedPlayerIds: [],
      cycleCount: 1,
      guesses: {},
      submittedMeta: {},
      lastRoll: null,
      history: [],
    },
  };
}
