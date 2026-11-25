export const WARMUP_POINTS = [5, 4, 3, 2];
export const SEED_BONUS_BY_RANK = [7, 5, 3, 2, 0, 0];
export const STAGE2_POINTS = [7, 5, 3, 2];
export const CHECKMATE_THRESHOLD = 18;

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

/**
 * Tính bảng xếp hạng toàn giải: Warm up (5-4-3-2) -> Hạt giống (+7/+5/+3/+2)
 * -> Chặng 2 (7-5-3-2) -> Checkmate (>= 18 điểm) & Vô địch chuẩn TFT.
 */
export function calculateStandings(
  teams = [],
  warmupMatches = [],
  stage2Matches = [],
  phase = 'warmup'
) {
  const safeTeams = Array.isArray(teams) ? teams : [];
  const safeWarmup = Array.isArray(warmupMatches) ? warmupMatches : [];
  const safeStage2 = Array.isArray(stage2Matches) ? stage2Matches : [];

  const statsMap = new Map();

  for (const team of safeTeams) {
    statsMap.set(Number(team.id), {
      teamId: Number(team.id),
      teamName: team.teamName,
      player1: team.player1,
      player2: team.player2,
      warmupPoints: 0,
      warmupMatchScores: [],
      warmupTopCounts: [0, 0, 0, 0],
      lastWarmupMatchIndex: -1,
      lastWarmupRank: 99,
      warmupRank: 0,
      seedBonus: 0,
      stage2MatchScores: [],
      stage2TopCounts: [0, 0, 0, 0],
      stage2PointsOnly: 0,
      totalStage2Score: 0,
      isCheckmate: false,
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
      entry.lastWarmupMatchIndex = matchIndex;
      entry.lastWarmupRank = pos + 1;
      entry.warmupMatchScores.push({
        matchNumber: matchIndex + 1,
        rank: pos + 1,
        points: pts,
      });
    });
  });

  // Bước 2: Xếp hạng Warm up và quy đổi điểm hạt giống (+7 / +5 / +3 / +2)
  const warmupSorted = Array.from(statsMap.values()).sort((a, b) => {
    if (b.warmupPoints !== a.warmupPoints) return b.warmupPoints - a.warmupPoints;
    for (let i = 0; i < 4; i += 1) {
      if (b.warmupTopCounts[i] !== a.warmupTopCounts[i]) {
        return b.warmupTopCounts[i] - a.warmupTopCounts[i];
      }
    }
    if (b.lastWarmupMatchIndex !== a.lastWarmupMatchIndex) {
      return b.lastWarmupMatchIndex - a.lastWarmupMatchIndex;
    }
    if (a.lastWarmupRank !== b.lastWarmupRank) {
      return a.lastWarmupRank - b.lastWarmupRank;
    }
    return a.teamId - b.teamId;
  });

  warmupSorted.forEach((entry, index) => {
    entry.warmupRank = index + 1;
    entry.seedBonus = safeWarmup.length > 0 ? (SEED_BONUS_BY_RANK[index] ?? 0) : 0;
    entry.totalStage2Score = entry.seedBonus;
    entry.isCheckmate = entry.totalStage2Score >= CHECKMATE_THRESHOLD;
  });

  // Bước 3: Chặng 2 (7 - 5 - 3 - 2) + Kiểm tra Checkmate chuẩn TFT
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
      entry.stage2MatchScores.push({
        matchNumber: matchIndex + 1,
        rank: pos + 1,
        points: pts,
      });
    });

    // Cập nhật trạng thái Checkmate sau khi kết thúc ván đấu
    for (const entry of statsMap.values()) {
      if (entry.totalStage2Score >= CHECKMATE_THRESHOLD) {
        entry.isCheckmate = true;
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
    if (b.stage2TopCounts[0] !== a.stage2TopCounts[0]) {
      return b.stage2TopCounts[0] - a.stage2TopCounts[0];
    }
    if (b.warmupPoints !== a.warmupPoints) {
      return b.warmupPoints - a.warmupPoints;
    }
    return a.teamId - b.teamId;
  });

  return finalSorted.map((entry, index) => ({
    ...entry,
    rank: index + 1,
    displayScore: isWarmupView ? entry.warmupPoints : entry.totalStage2Score,
  }));
}
