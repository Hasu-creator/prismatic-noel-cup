import {
  blindBagPool,
  defaultSmallPrizePool,
  mythicPrizeSequence,
} from '../data/mockData.js';

/**
 * Xáo trộn danh sách phần quà theo thuật toán Fisher-Yates.
 */
export function shufflePrizes(list = [], randomFn = Math.random) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Lấy danh sách người chơi còn lượt quay (spinLeft > 0).
 */
export function getEligiblePlayers(players = []) {
  return (Array.isArray(players) ? players : []).filter(
    (player) => Number(player.spinLeft) > 0
  );
}

/**
 * Xác định chế độ hiển thị, tỉ lệ trúng và phần quà mục tiêu theo số người còn lại.
 */
export function getTurnMetadata(remainingCount, smallPrizeDeck = []) {
  if (remainingCount >= 4) {
    return {
      mode: 'wheel',
      turnLabel: 'Lượt 1 – 9 (Quà nhỏ ngẫu nhiên)',
      probabilityPercent: Number((100 / remainingCount).toFixed(2)),
      nextPrize:
        smallPrizeDeck[0] ?? 'Voucher nước Mây Tím + Pack thẻ Pokémon',
    };
  }

  if (remainingCount === 3) {
    return {
      mode: 'top3_wheel',
      turnLabel: 'Lượt 10 (Top 3 mở khóa hiện vật lớn)',
      probabilityPercent: Number((100 / 3).toFixed(2)),
      nextPrize: 'Áo thun #1',
    };
  }

  if (remainingCount === 2) {
    return {
      mode: 'finale_duel',
      turnLabel: 'Lượt 11 & 12 (Chung kết 2 ô phát sáng 50/50)',
      probabilityPercent: 50,
      nextPrize: 'Đồ kê tay (Giải độc đắc) & Áo thun #2',
    };
  }

  return {
    mode: 'finished',
    turnLabel: 'Đã hoàn tất toàn bộ 12 lượt quay',
    probabilityPercent: 0,
    nextPrize: null,
  };
}

/**
 * Xử lý 1 lần bấm quay của BTC theo đúng luật 12 lượt:
 * - Lượt 1-9: Rút 1 quà nhỏ ngẫu nhiên từ rổ 9 suất đã xáo trộn -> chọn 1 người.
 * - Lượt 10 (còn 3 người): Quay cho Áo thun #1.
 * - Lượt 11 & 12 (còn 2 người): Chạy 1 lần định đoạt Đồ kê tay + Áo thun #2.
 */
export function resolveNextSpin(
  players = [],
  wheelState = {},
  forcedRandomFn = Math.random,
  preferredPrize = null
) {
  const safePlayers = Array.isArray(players) ? players.map((p) => ({ ...p })) : [];
  const eligible = getEligiblePlayers(safePlayers);
  const existingHistory = Array.isArray(wheelState?.history)
    ? [...wheelState.history]
    : [];

  if (eligible.length === 0) {
    return {
      players: safePlayers,
      wheelState: {
        ...wheelState,
        activeStatus: 'finished',
        history: existingHistory,
      },
      winners: [],
      finished: true,
    };
  }

  let smallPrizeDeck = Array.isArray(wheelState?.smallPrizeDeck)
    ? [...wheelState.smallPrizeDeck]
    : [];

  if (existingHistory.length === 0 && smallPrizeDeck.length === 0) {
    smallPrizeDeck = shufflePrizes(defaultSmallPrizePool, forcedRandomFn);
  }

  const nowIso = new Date().toISOString();

  // Chung kết 2 người cuối (Lượt 11 & 12): Chạy 1 lần duy nhất định đoạt 2 giải
  if (eligible.length === 2) {
    const jackpotIndex = Math.floor(forcedRandomFn() * 2);
    const runnerUpIndex = jackpotIndex === 0 ? 1 : 0;

    const jackpotWinner = eligible[jackpotIndex];
    const secondWinner = eligible[runnerUpIndex];

    const updatedPlayers = safePlayers.map((p) =>
      p.id === jackpotWinner.id || p.id === secondWinner.id
        ? { ...p, spinLeft: 0 }
        : p
    );

    const turn11 = existingHistory.length + 1;
    const turn12 = existingHistory.length + 2;

    const newEntries = [
      {
        turn: turn11,
        playerId: jackpotWinner.id,
        playerName: jackpotWinner.name,
        teamName: jackpotWinner.teamName,
        prize: 'Đồ kê tay (Giải độc đắc)',
        timestamp: nowIso,
      },
      {
        turn: turn12,
        playerId: secondWinner.id,
        playerName: secondWinner.name,
        teamName: secondWinner.teamName,
        prize: 'Áo thun #2',
        timestamp: nowIso,
      },
    ];

    return {
      players: updatedPlayers,
      wheelState: {
        ...wheelState,
        currentTurn: turn12,
        smallPrizeDeck,
        activeStatus: 'finished',
        currentPrize: 'Đồ kê tay (Giải độc đắc) & Áo thun #2',
        lastWinnerIds: [jackpotWinner.id, secondWinner.id],
        history: [...existingHistory, ...newEntries],
      },
      winners: newEntries,
      finished: true,
    };
  }

  // Trường hợp còn 1 người duy nhất (nếu dữ liệu có lẻ)
  if (eligible.length === 1) {
    const onlyPlayer = eligible[0];
    const prize = smallPrizeDeck.shift() ?? 'Áo thun #2';
    const updatedPlayers = safePlayers.map((p) =>
      p.id === onlyPlayer.id ? { ...p, spinLeft: 0 } : p
    );
    const turn = existingHistory.length + 1;
    const entry = {
      turn,
      playerId: onlyPlayer.id,
      playerName: onlyPlayer.name,
      teamName: onlyPlayer.teamName,
      prize,
      timestamp: nowIso,
    };
    return {
      players: updatedPlayers,
      wheelState: {
        ...wheelState,
        currentTurn: turn,
        smallPrizeDeck,
        activeStatus: 'finished',
        currentPrize: prize,
        lastWinnerIds: [onlyPlayer.id],
        history: [...existingHistory, entry],
      },
      winners: [entry],
      finished: true,
    };
  }

  // Lượt 10 (còn 3 người): mặc định quay cho Áo thun #1
  // Lượt 1-9 (còn >= 4 người): rút ngẫu nhiên 1 món từ smallPrizeDeck
  let selectedPrize = 'Áo thun #1';
  if (eligible.length >= 4) {
    if (smallPrizeDeck.length === 0) {
      smallPrizeDeck = shufflePrizes(defaultSmallPrizePool, forcedRandomFn);
    }
    const preferredIndex = preferredPrize
      ? smallPrizeDeck.indexOf(preferredPrize)
      : -1;
    const prizeIndex =
      preferredIndex !== -1
        ? preferredIndex
        : Math.floor(forcedRandomFn() * smallPrizeDeck.length);
    selectedPrize = smallPrizeDeck.splice(prizeIndex, 1)[0];
  }

  const winnerIndex = Math.floor(forcedRandomFn() * eligible.length);
  const winner = eligible[winnerIndex];

  const updatedPlayers = safePlayers.map((p) =>
    p.id === winner.id ? { ...p, spinLeft: 0 } : p
  );

  const turn = existingHistory.length + 1;
  const entry = {
    turn,
    playerId: winner.id,
    playerName: winner.name,
    teamName: winner.teamName,
    prize: selectedPrize,
    timestamp: nowIso,
  };

  return {
    players: updatedPlayers,
    wheelState: {
      ...wheelState,
      currentTurn: turn + 1,
      smallPrizeDeck,
      activeStatus: 'idle',
      currentPrize: selectedPrize,
      lastWinnerIds: [winner.id],
      history: [...existingHistory, entry],
    },
    winners: [entry],
    finished: false,
  };
}

/**
 * Lấy danh sách người chơi chưa mở rương Túi Mù ở Giai đoạn 1.
 */
export function getBlindBagEligiblePlayers(players = [], wheelState = {}) {
  const safePlayers = Array.isArray(players) ? players : [];
  const rolledIds = new Set(
    (Array.isArray(wheelState?.blindBagHistory)
      ? wheelState.blindBagHistory
      : []
    ).map((entry) => entry.playerId)
  );
  return safePlayers.filter((player) => !rolledIds.has(player.id));
}

/**
 * Xử lý 1 lần bấm "Roll 1x" ở Giai đoạn 1 - Túi Mù (Banner Tiêu Chuẩn):
 * - Rút ngẫu nhiên 1 món từ Pool 1 (blindBagDeck).
 * - Ghi nhận vào blindBagHistory & history chung, KHÔNG loại người chơi khỏi Giai đoạn 2.
 */
export function resolveBlindBagRoll(
  players = [],
  wheelState = {},
  targetPlayerId = null,
  forcedRandomFn = Math.random
) {
  const safePlayers = Array.isArray(players) ? players.map((p) => ({ ...p })) : [];
  const eligible = getBlindBagEligiblePlayers(safePlayers, wheelState);
  const existingBlindHistory = Array.isArray(wheelState?.blindBagHistory)
    ? [...wheelState.blindBagHistory]
    : [];
  const existingHistory = Array.isArray(wheelState?.history)
    ? [...wheelState.history]
    : [];

  if (eligible.length === 0) {
    return {
      players: safePlayers,
      wheelState: {
        ...wheelState,
        blindBagHistory: existingBlindHistory,
        history: existingHistory,
      },
      winner: null,
      stage1Completed: true,
    };
  }

  const targetPlayer =
    (targetPlayerId !== null &&
      eligible.find((p) => String(p.id) === String(targetPlayerId))) ||
    eligible[0];

  let deck =
    Array.isArray(wheelState?.blindBagDeck) && wheelState.blindBagDeck.length > 0
      ? [...wheelState.blindBagDeck]
      : shufflePrizes(blindBagPool, forcedRandomFn);

  const prizeIndex = Math.floor(forcedRandomFn() * deck.length);
  const selectedPrize = deck.splice(prizeIndex, 1)[0];

  const turn = existingBlindHistory.length + 1;
  const entry = {
    turn,
    stage: 'blind_bag',
    playerId: targetPlayer.id,
    playerName: targetPlayer.name,
    teamName: targetPlayer.teamName,
    prize: selectedPrize,
    timestamp: new Date().toISOString(),
  };

  const nextBlindHistory = [...existingBlindHistory, entry];
  const remainingAfter = eligible.length - 1;

  return {
    players: safePlayers,
    wheelState: {
      ...wheelState,
      stage: wheelState?.stage || 'blind_bag',
      blindBagDeck: deck,
      blindBagHistory: nextBlindHistory,
      currentPrize: selectedPrize,
      lastWinnerIds: [targetPlayer.id],
      history: [...existingHistory, entry],
    },
    winner: entry,
    stage1Completed: remainingAfter === 0,
  };
}

/**
 * Lấy danh sách người chơi còn trong Vòng Xoay Thần Thoại (Giai đoạn 2: 12 -> 11 -> 10).
 */
export function getMythicEligiblePlayers(players = [], wheelState = {}) {
  const safePlayers = Array.isArray(players) ? players : [];
  const wonIds = new Set(
    (Array.isArray(wheelState?.mythicHistory)
      ? wheelState.mythicHistory
      : []
    ).map((entry) => entry.playerId)
  );
  return safePlayers.filter((player) => !wonIds.has(player.id));
}

/**
 * Lấy món quà Thần Thoại hiện tại theo thứ tự đếm ngược (Giải Ba -> Giải Nhì -> Độc Đắc).
 */
export function getCurrentMythicPrize(wheelState = {}) {
  const step = Number.isFinite(Number(wheelState?.mythicStep))
    ? Number(wheelState.mythicStep)
    : 0;
  return mythicPrizeSequence[step] ?? null;
}

/**
 * Xử lý 1 lần bấm quay ở Giai đoạn 2 - Banner Thần Thoại (đếm ngược 3 món giá trị nhất):
 * - Quay vòng xoay cho món quà hiện tại (rank 3 -> rank 2 -> rank 1).
 * - Trúng ai gọi tên người đó lên nhận món hiện tại và loại khỏi lượt quay Thần Thoại tiếp theo.
 */
export function resolveMythicWheelSpin(
  players = [],
  wheelState = {},
  forcedRandomFn = Math.random
) {
  const safePlayers = Array.isArray(players) ? players.map((p) => ({ ...p })) : [];
  const eligible = getMythicEligiblePlayers(safePlayers, wheelState);
  const currentStep = Number.isFinite(Number(wheelState?.mythicStep))
    ? Number(wheelState.mythicStep)
    : 0;
  const currentPrize = mythicPrizeSequence[currentStep] ?? null;
  const existingMythicHistory = Array.isArray(wheelState?.mythicHistory)
    ? [...wheelState.mythicHistory]
    : [];
  const existingHistory = Array.isArray(wheelState?.history)
    ? [...wheelState.history]
    : [];

  if (!currentPrize || eligible.length === 0) {
    return {
      players: safePlayers,
      wheelState: {
        ...wheelState,
        stage: 'finished',
        activeStatus: 'finished',
        mythicHistory: existingMythicHistory,
        history: existingHistory,
      },
      winner: null,
      finished: true,
    };
  }

  const winnerIndex = Math.floor(forcedRandomFn() * eligible.length);
  const winner = eligible[winnerIndex];

  const turn = existingMythicHistory.length + 1;
  const entry = {
    turn,
    stage: 'mythic_wheel',
    rank: currentPrize.rank,
    badge: currentPrize.badge,
    playerId: winner.id,
    playerName: winner.name,
    teamName: winner.teamName,
    prize: currentPrize.name,
    timestamp: new Date().toISOString(),
  };

  const nextStep = currentStep + 1;
  const finished = nextStep >= mythicPrizeSequence.length;

  return {
    players: safePlayers,
    wheelState: {
      ...wheelState,
      stage: finished ? 'finished' : 'mythic_wheel',
      mythicStep: nextStep,
      mythicHistory: [...existingMythicHistory, entry],
      activeStatus: finished ? 'finished' : 'idle',
      currentPrize: currentPrize.name,
      lastWinnerIds: [winner.id],
      history: [...existingHistory, entry],
    },
    winner: entry,
    finished,
  };
}

/**
 * Tạo trạng thái vòng quay mới cho lượt Reset của BTC (cả Giai đoạn 1 Túi Mù & Giai đoạn 2 Thần Thoại).
 */
export function createResetWheelState(randomFn = Math.random) {
  return {
    stage: 'blind_bag',
    blindBagDeck: shufflePrizes(blindBagPool, randomFn),
    blindBagHistory: [],
    mythicStep: 0,
    mythicHistory: [],
    currentTurn: 1,
    smallPrizeDeck: shufflePrizes(defaultSmallPrizePool, randomFn),
    activeStatus: 'idle',
    currentPrize: null,
    lastWinnerIds: [],
    history: [],
  };
}
