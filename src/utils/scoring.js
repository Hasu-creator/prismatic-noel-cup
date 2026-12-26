export const TOTAL_MATCHES = 3;
export const MATCH_POINTS = [4, 3, 2, 1];
export const MAX_TOTAL_SCORE = TOTAL_MATCHES * MATCH_POINTS[0];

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

  const normalized = placements.map((id) =>
    id === '' || id === null || id === undefined ? null : Number(id)
  );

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
 * Xác định lý do phân hạng phụ khi 2 đội bằng tổng điểm:
 * 1. Tổng điểm tích lũy cao hơn
 * 2. Số lần giành Top 1 nhiều hơn
 * 3. Thứ hạng cao hơn ở ván đấu gần nhất
 * 4. Số lần giành Top 2 nhiều hơn
 */
function getTieBreakReason(higher, lower) {
  if (!higher || !lower) return null;
  if (higher.topCounts[0] !== lower.topCounts[0]) return 'Hơn số Top 1';
  if (
    higher.lastMatchIndex !== lower.lastMatchIndex ||
    higher.lastMatchRank !== lower.lastMatchRank
  ) {
    return 'Hơn ván gần nhất';
  }
  if (higher.topCounts[1] !== lower.topCounts[1]) return 'Hơn số Top 2';
  return null;
}

/**
 * Tính bảng xếp hạng 3 trận theo điểm rank cộng dồn (+4 / +3 / +2 / +1).
 * Thứ tự ưu tiên khi bằng điểm:
 * 1. Tổng điểm tích lũy cao hơn
 * 2. Số lần giành Top 1 nhiều hơn
 * 3. Thứ hạng cao hơn ở ván đấu gần nhất
 * 4. Số lần giành Top 2 nhiều hơn
 * - Khi hoàn thành 2/3 trận (còn 1 trận cuối): đội dẫn đầu bật trạng thái lửa (isFinalMatchLead).
 * - Khi hoàn thành đủ 3/3 trận: đội hạng 1 sau chỉ số phụ trở thành Nhà Vô Địch (isChampion).
 */
export function calculateStandings(teams = [], matches = []) {
  const safeTeams = Array.isArray(teams) ? teams : [];
  const safeMatches = (Array.isArray(matches) ? matches : []).slice(0, TOTAL_MATCHES);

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
      totalScore: 0,
      matchScores: [],
      topCounts: [0, 0, 0, 0],
      lastMatchIndex: -1,
      lastMatchRank: 99,
      isFinalMatchLead: false,
      isChampion: false,
    });
  }

  safeMatches.forEach((match, matchIndex) => {
    const placements = getPlacementsArray(match);
    placements.slice(0, 4).forEach((teamId, pos) => {
      const entry = statsMap.get(teamId);
      if (!entry) return;
      const pts = MATCH_POINTS[pos] ?? 0;
      entry.totalScore += pts;
      entry.topCounts[pos] += 1;
      entry.lastMatchIndex = matchIndex;
      entry.lastMatchRank = pos + 1;
      entry.matchScores.push({
        matchNumber: matchIndex + 1,
        rank: pos + 1,
        points: pts,
      });
    });
  });

  const hasMatches = safeMatches.length > 0;
  const isFinalMatchStage = safeMatches.length === TOTAL_MATCHES - 1;
  const isTournamentFinished = safeMatches.length >= TOTAL_MATCHES;

  const finalSorted = Array.from(statsMap.values()).sort((a, b) => {
    if (!hasMatches) return a.teamId - b.teamId;
    // 1. Tổng điểm tích lũy cao hơn
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    // 2. Số lần giành Top 1 nhiều hơn
    if (b.topCounts[0] !== a.topCounts[0]) return b.topCounts[0] - a.topCounts[0];
    // 3. Thứ hạng cao hơn ở ván đấu gần nhất
    if (b.lastMatchIndex !== a.lastMatchIndex) {
      return b.lastMatchIndex - a.lastMatchIndex;
    }
    if (a.lastMatchRank !== b.lastMatchRank) {
      return a.lastMatchRank - b.lastMatchRank;
    }
    // 4. Số lần giành Top 2 nhiều hơn
    if (b.topCounts[1] !== a.topCounts[1]) return b.topCounts[1] - a.topCounts[1];
    return a.teamId - b.teamId;
  });

  if (finalSorted.length > 0) {
    if (isTournamentFinished) {
      finalSorted[0].isChampion = true;
    } else if (isFinalMatchStage) {
      finalSorted[0].isFinalMatchLead = true;
    }
  }

  return finalSorted.map((entry, index) => {
    const nextEntry = finalSorted[index + 1];
    let tieBreakNote = null;
    if (hasMatches && nextEntry && entry.totalScore === nextEntry.totalScore) {
      tieBreakNote = getTieBreakReason(entry, nextEntry);
    }

    return {
      ...entry,
      rank: index + 1,
      displayScore: entry.totalScore,
      tieBreakNote,
    };
  });
}
