export const WARMUP_MATCH_COUNT = 2;
export const WARMUP_POINTS = [5, 4, 3, 2];
export const SEED_BONUS_BY_RANK = [7, 5, 3, 2];
export const STAGE2_POINTS = [7, 5, 3, 2];
export const MIN_CHECKMATE_THRESHOLD = 8;
export const MAX_CHECKMATE_THRESHOLD = 50;
export const DEFAULT_CHECKMATE_THRESHOLD = 12;
export const CHECKMATE_THRESHOLD = DEFAULT_CHECKMATE_THRESHOLD;

/**
 * Chuẩn hóa mốc điểm Checkmate về số nguyên hợp lệ [8..50].
 * Giới hạn tối thiểu là 8 (> điểm khởi đầu cao nhất +7) để Chặng 1 không thể mở Checkmate sớm.
 */
export function normalizeCheckmateThreshold(value, fallback = DEFAULT_CHECKMATE_THRESHOLD) {
  const safeFallback = Number.isFinite(Number(fallback))
    ? Math.max(MIN_CHECKMATE_THRESHOLD, Math.min(MAX_CHECKMATE_THRESHOLD, Math.round(Number(fallback))))
    : DEFAULT_CHECKMATE_THRESHOLD;
  if (value === null || value === undefined || value === '') return safeFallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return safeFallback;
  return Math.max(MIN_CHECKMATE_THRESHOLD, Math.min(MAX_CHECKMATE_THRESHOLD, Math.round(num)));
}

/**
 * Ước tính số ván tối thiểu toàn giải (tính cả vòng loại Chặng 1) để có đội vô địch theo mốc Checkmate.
 */
export function estimateMinGamesForCheckmate(threshold = DEFAULT_CHECKMATE_THRESHOLD) {
  const safeThreshold = normalizeCheckmateThreshold(threshold);
  const maxSeedBonus = SEED_BONUS_BY_RANK[0] ?? 7;
  const maxStage2Gain = STAGE2_POINTS[0] ?? 7;
  const stage2MatchesToUnlock = Math.max(
    1,
    Math.ceil(Math.max(1, safeThreshold - maxSeedBonus) / maxStage2Gain)
  );
  return WARMUP_MATCH_COUNT + stage2MatchesToUnlock + 1;
}

/**
 * Kiểm tra dữ liệu 4 vị trí Top 1 - Top 4 của một ván đấu.
 */
export function validateMatchPlacements(placements, validTeamIds = null) {
  if (!Array.isArray(placements) || placements.length !== 4) {
    return {
      valid: false,
      error: 'Vui lòng chọn đủ 4 đội cho Top 1 đến Top 4.',
    };
  }

  const normalized = placements.map((id) => (id === '' || id === null || id === undefined ? null : Number(id)));

  if (normalized.some((id) => id === null || Number.isNaN(id))) {
    return {
      valid: false,
      error: 'Không được để trống bất kỳ thứ hạng nào (Top 1 – Top 4).',
    };
  }

  if (new Set(normalized).size !== 4) {
    return {
      valid: false,
      error: 'Không được chọn trùng tên đội trong cùng một ván đấu.',
    };
  }

  if (Array.isArray(validTeamIds) && validTeamIds.length > 0) {
    const validSet = new Set(validTeamIds.map(Number));
    if (normalized.some((id) => !validSet.has(id))) {
      return {
        valid: false,
        error: 'Có mã đội không hợp lệ trong danh sách giải đấu.',
      };
    }
  }

  return { valid: true };
}

function getPlacementsArray(match) {
  if (Array.isArray(match)) return match.map(Number);
  if (Array.isArray(match?.placements)) return match.placements.map(Number);
  return [];
}

function getTieBreakReason(higher, lower, isWarmupView, hasStage2) {
  if (!higher || !lower) return null;
  if (isWarmupView) {
    if (higher.warmupTopCounts[0] !== lower.warmupTopCounts[0]) return 'Hơn số Top 1';
    if (
      higher.lastWarmupMatchIndex !== lower.lastWarmupMatchIndex ||
      higher.lastWarmupRank !== lower.lastWarmupRank
    ) {
      return 'Hơn ván gần nhất';
    }
    if (higher.warmupTopCounts[1] !== lower.warmupTopCounts[1]) return 'Hơn số Top 2';
    return null;
  }

  if (hasStage2) {
    if (
      higher.stage2TopCounts[0] !== lower.stage2TopCounts[0] ||
      higher.totalTopCounts[0] !== lower.totalTopCounts[0]
    ) {
      return 'Hơn số Top 1';
    }
    if (
      higher.lastStage2MatchIndex !== lower.lastStage2MatchIndex ||
      higher.lastStage2Rank !== lower.lastStage2Rank
    ) {
      return 'Hơn ván gần nhất';
    }
    if (
      higher.stage2TopCounts[1] !== lower.stage2TopCounts[1] ||
      higher.totalTopCounts[1] !== lower.totalTopCounts[1]
    ) {
      return 'Hơn số Top 2';
    }
  }

  if (higher.warmupRank !== lower.warmupRank) return 'Hơn hạng Warm up';
  return null;
}

/**
 * Tính bảng xếp hạng toàn giải: Warm up (5-4-3-2) -> Điểm khởi đầu (+7/+5/+3/+2)
 * -> Chặng 2 (7-5-3-2) -> Checkmate (>= checkmateThreshold) & Vô địch chuẩn TFT.
 */
export function calculateStandings(
  teams = [],
  warmupMatches = [],
  stage2Matches = [],
  phase = 'warmup',
  checkmateThreshold = CHECKMATE_THRESHOLD
) {
  const safeTeams = Array.isArray(teams) ? teams : [];
  const safeWarmup = Array.isArray(warmupMatches) ? warmupMatches : [];
  const safeStage2 = Array.isArray(stage2Matches) ? stage2Matches : [];
  const threshold = normalizeCheckmateThreshold(checkmateThreshold);

  const statsMap = new Map();

  for (const team of safeTeams) {
    statsMap.set(Number(team.id), {
      teamId: Number(team.id),
      teamName: team.teamName,
      player1: team.player1,
      player2: team.player2,
      avatar: team.avatar || null,
      player1Avatar: team.player1Avatar || null,
      player2Avatar: team.player2Avatar || null,
      warmupPoints: 0,
      warmupMatchScores: [],
      warmupTopCounts: [0, 0, 0, 0],
      lastWarmupMatchIndex: -1,
      lastWarmupRank: 99,
      warmupRank: 0,
      seedBonus: 0,
      stage2MatchScores: [],
      stage2TopCounts: [0, 0, 0, 0],
      lastStage2MatchIndex: -1,
      lastStage2Rank: 99,
      totalTopCounts: [0, 0, 0, 0],
      lastOverallMatchIndex: -1,
      lastOverallRank: 99,
      stage2PointsOnly: 0,
      totalStage2Score: 0,
      isCheckmate: false,
      unlockedCheckmateInMatch: null,
      isChampion: false,
      championMatchIndex: null,
    });
  }

  // Bước 1: Tính điểm vòng Warm up (5 - 4 - 3 - 2)
  safeWarmup.forEach((match, matchIndex) => {
    const placements = getPlacementsArray(match);
    placements.slice(0, 4).forEach((teamId, pos) => {
      const entry = statsMap.get(teamId);
      if (!entry) return;
      const pts = WARMUP_POINTS[pos] ?? 0;
      entry.warmupPoints += pts;
      entry.warmupTopCounts[pos] += 1;
      entry.totalTopCounts[pos] += 1;
      entry.lastWarmupMatchIndex = matchIndex;
      entry.lastWarmupRank = pos + 1;
      entry.lastOverallMatchIndex = matchIndex;
      entry.lastOverallRank = pos + 1;
      entry.warmupMatchScores.push({
        matchNumber: matchIndex + 1,
        rank: pos + 1,
        points: pts,
      });
    });
  });

  // Bước 2: Xếp hạng Warm up (Số Top 1 -> Hạng ván gần nhất -> Số Top 2) & Điểm Khởi Đầu (+7/+5/+3/+2)
  const warmupSorted = Array.from(statsMap.values()).sort((a, b) => {
    if (b.warmupPoints !== a.warmupPoints) return b.warmupPoints - a.warmupPoints;
    if (b.warmupTopCounts[0] !== a.warmupTopCounts[0]) {
      return b.warmupTopCounts[0] - a.warmupTopCounts[0];
    }
    if (b.lastWarmupMatchIndex !== a.lastWarmupMatchIndex) {
      return b.lastWarmupMatchIndex - a.lastWarmupMatchIndex;
    }
    if (a.lastWarmupRank !== b.lastWarmupRank) {
      return a.lastWarmupRank - b.lastWarmupRank;
    }
    if (b.warmupTopCounts[1] !== a.warmupTopCounts[1]) {
      return b.warmupTopCounts[1] - a.warmupTopCounts[1];
    }
    return a.teamId - b.teamId;
  });

  warmupSorted.forEach((entry, index) => {
    entry.warmupRank = index + 1;
    entry.seedBonus = safeWarmup.length > 0 ? (SEED_BONUS_BY_RANK[index] ?? 0) : 0;
    entry.totalStage2Score = entry.seedBonus;
    entry.isCheckmate = entry.totalStage2Score >= threshold;
  });

  // Bước 3: Chặng 2 (7 - 5 - 3 - 2) + Kiểm tra Checkmate (>= threshold) & Vô địch chuẩn TFT
  let championFound = false;

  safeStage2.forEach((match, matchIndex) => {
    const placements = getPlacementsArray(match);

    // Kiểm tra vô địch TRƯỚC khi cộng điểm ván mới:
    // Đội đạt Top 1 ván này và ĐÃ bật Checkmate trước khi ván này diễn ra -> Vô địch!
    if (!championFound && placements[0] != null) {
      const winnerCandidate = statsMap.get(placements[0]);
      if (winnerCandidate && winnerCandidate.isCheckmate) {
        winnerCandidate.isChampion = true;
        winnerCandidate.championMatchIndex = matchIndex + 1;
        championFound = true;
      }
    }

    // Cộng điểm ván Chặng 2
    placements.slice(0, 4).forEach((teamId, pos) => {
      const entry = statsMap.get(teamId);
      if (!entry) return;
      const pts = STAGE2_POINTS[pos] ?? 0;
      entry.stage2PointsOnly += pts;
      entry.totalStage2Score += pts;
      entry.stage2TopCounts[pos] += 1;
      entry.totalTopCounts[pos] += 1;
      entry.lastStage2MatchIndex = matchIndex;
      entry.lastStage2Rank = pos + 1;
      entry.lastOverallMatchIndex = safeWarmup.length + matchIndex;
      entry.lastOverallRank = pos + 1;
      entry.stage2MatchScores.push({
        matchNumber: matchIndex + 1,
        rank: pos + 1,
        points: pts,
      });
    });

    // Cập nhật trạng thái Checkmate sau khi kết thúc ván đấu
    for (const entry of statsMap.values()) {
      if (!entry.isCheckmate && entry.totalStage2Score >= threshold) {
        entry.isCheckmate = true;
        entry.unlockedCheckmateInMatch = matchIndex + 1;
      }
    }
  });

  // Bước 4: Sắp xếp bảng xếp hạng cuối cùng
  const isWarmupView = phase === 'warmup' && safeStage2.length === 0;
  const finalSorted = Array.from(statsMap.values()).sort((a, b) => {
    if (isWarmupView) {
      return a.warmupRank - b.warmupRank;
    }
    if (a.isChampion !== b.isChampion) return a.isChampion ? -1 : 1;
    if (b.totalStage2Score !== a.totalStage2Score) {
      return b.totalStage2Score - a.totalStage2Score;
    }
    if (safeStage2.length > 0) {
      if (b.stage2TopCounts[0] !== a.stage2TopCounts[0]) {
        return b.stage2TopCounts[0] - a.stage2TopCounts[0];
      }
      if (b.totalTopCounts[0] !== a.totalTopCounts[0]) {
        return b.totalTopCounts[0] - a.totalTopCounts[0];
      }
      if (b.lastStage2MatchIndex !== a.lastStage2MatchIndex) {
        return b.lastStage2MatchIndex - a.lastStage2MatchIndex;
      }
      if (a.lastStage2Rank !== b.lastStage2Rank) {
        return a.lastStage2Rank - b.lastStage2Rank;
      }
      if (b.stage2TopCounts[1] !== a.stage2TopCounts[1]) {
        return b.stage2TopCounts[1] - a.stage2TopCounts[1];
      }
      if (b.totalTopCounts[1] !== a.totalTopCounts[1]) {
        return b.totalTopCounts[1] - a.totalTopCounts[1];
      }
    }
    if (a.warmupRank !== b.warmupRank) {
      return a.warmupRank - b.warmupRank;
    }
    return a.teamId - b.teamId;
  });

  const hasMatches = safeWarmup.length > 0 || safeStage2.length > 0;

  return finalSorted.map((entry, index) => {
    const displayScore = isWarmupView ? entry.warmupPoints : entry.totalStage2Score;
    const nextEntry = finalSorted[index + 1];
    const nextScore = nextEntry
      ? (isWarmupView ? nextEntry.warmupPoints : nextEntry.totalStage2Score)
      : null;

    let tieBreakNote = null;
    if (
      hasMatches &&
      nextEntry &&
      !entry.isChampion &&
      displayScore === nextScore
    ) {
      tieBreakNote = getTieBreakReason(
        entry,
        nextEntry,
        isWarmupView,
        safeStage2.length > 0
      );
    }

    return {
      ...entry,
      rank: index + 1,
      displayScore,
      tieBreakNote,
    };
  });
}
