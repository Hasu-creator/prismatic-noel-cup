export const teams = [
  {
    id: 1,
    teamName: 'Neon Frost',
    player1: 'Minh Khôi',
    player2: 'Gia Bảo',
    score: 2450,
    spinLeft: 2,
  },
  {
    id: 2,
    teamName: 'Cyber Reindeer',
    player1: 'Thảo Vy',
    player2: 'Hoàng Nam',
    score: 2180,
    spinLeft: 1,
  },
  {
    id: 3,
    teamName: 'Prismatic Duo',
    player1: 'Anh Tuấn',
    player2: 'Khánh Linh',
    score: 1960,
    spinLeft: 3,
  },
  {
    id: 4,
    teamName: 'Aurora Pulse',
    player1: 'Đức Mạnh',
    player2: 'Ngọc Hân',
    score: 1740,
    spinLeft: 2,
  },
  {
    id: 5,
    teamName: 'Snowfall Strikers',
    player1: 'Quốc Huy',
    player2: 'Phương Anh',
    score: 1520,
    spinLeft: 0,
  },
  {
    id: 6,
    teamName: 'Violet Starlight',
    player1: 'Trung Kiên',
    player2: 'Thanh Trúc',
    score: 1390,
    spinLeft: 1,
  },
];

// Danh sách 12 người chơi cá nhân dùng cho Vòng quay may mắn (12 suất quà)
export const players = teams.flatMap((team, teamIndex) => [
  {
    id: teamIndex * 2 + 1,
    name: team.player1,
    teamId: team.id,
    teamName: team.teamName,
    spinLeft: 1,
  },
  {
    id: teamIndex * 2 + 2,
    name: team.player2,
    teamId: team.id,
    teamName: team.teamName,
    spinLeft: 1,
  },
]);

// Cơ cấu 12 suất quà công khai
export const prizeCatalog = [
  { id: 'wrist-rest', name: 'Đồ kê tay (Giải độc đắc)', quantity: 1, tier: 'jackpot' },
  { id: 'tshirt', name: 'Áo thun', quantity: 2, tier: 'major' },
  {
    id: 'voucher-pack',
    name: 'Voucher nước Mây Tím + Pack thẻ Pokémon',
    quantity: 9,
    tier: 'standard',
  },
];

// Rổ 9 món quà nhỏ xáo trộn ngẫu nhiên cho Lượt 1 - 9
export const defaultSmallPrizePool = Array.from({ length: 9 }, (_, index) =>
  `Voucher nước Mây Tím + Pack thẻ Pokémon #${index + 1}`
);

export const initialWheelState = {
  currentTurn: 1,
  smallPrizeDeck: [...defaultSmallPrizePool],
  activeStatus: 'idle',
  currentPrize: null,
  lastWinnerIds: [],
  history: [],
};

export const initialTournamentData = {
  phase: 'warmup',
  teams,
  warmupMatches: [],
  stage2Matches: [],
  players,
  wheelState: initialWheelState,
  updatedAt: null,
};

