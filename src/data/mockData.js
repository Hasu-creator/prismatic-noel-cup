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

// Cơ cấu 15 suất quà công khai (Pool 2: 3 hiện vật lớn + Pool 1: 12 quà Túi Mù)
export const prizeCatalog = [
  { id: 'wrist-rest', name: 'Đồ kê tay TFT Pengu (Giải Độc Đắc)', quantity: 1, tier: 'jackpot' },
  { id: 'tshirt', name: 'Áo thun TFT (Set 14 & Set 15)', quantity: 2, tier: 'major' },
  { id: 'voucher-maytim', name: 'Voucher nước Mây Tím', quantity: 4, tier: 'standard' },
  { id: 'pokemon-pack', name: 'Pack thẻ Pokémon 30th Celebration', quantity: 3, tier: 'standard' },
  { id: 'code-tft', name: 'Code nạp TFT 50K', quantity: 2, tier: 'standard' },
  { id: 'voucher-vsj', name: 'Voucher 10% Vy Sisters Japan', quantity: 3, tier: 'standard' },
];

// Kho quà Giai đoạn 1 - Túi Mù (Pool 1: 12 món nhỏ đảm bảo 100% ai cũng có quà)
export const blindBagPool = [
  'Voucher nước Mây Tím #1',
  'Voucher nước Mây Tím #2',
  'Voucher nước Mây Tím #3',
  'Voucher nước Mây Tím #4',
  'Pack thẻ Pokémon 30th Celebration #1',
  'Pack thẻ Pokémon 30th Celebration #2',
  'Pack thẻ Pokémon 30th Celebration #3',
  'Code nạp TFT 50K #1',
  'Code nạp TFT 50K #2',
  'Voucher 10% Vy Sisters Japan #1',
  'Voucher 10% Vy Sisters Japan #2',
  'Voucher 10% Vy Sisters Japan #3',
];

// Kho quà Giai đoạn 2 - Banner Thần Thoại đếm ngược 3 món giá trị nhất
export const mythicPrizeSequence = [
  {
    rank: 3,
    badge: 'GIẢI BA · Á HẬU 2',
    id: 'mythic-tshirt-1',
    name: 'Áo thun TFT Set 14 (#1)',
    image: '/landing/img/tee14.webp',
  },
  {
    rank: 2,
    badge: 'GIẢI NHÌ · Á HẬU 1',
    id: 'mythic-tshirt-2',
    name: 'Áo thun TFT Set 15 (#2)',
    image: '/landing/img/tee15.webp',
  },
  {
    rank: 1,
    badge: 'GIẢI ĐỘC ĐẮC · HOA HẬU',
    id: 'mythic-wrist',
    name: 'Đồ kê tay TFT Pengu (Giải Độc Đắc)',
    image: '/landing/img/wrist.webp',
  },
];

// Rổ quà nhỏ tương thích ngược cho các hàm legacy
export const defaultSmallPrizePool = Array.from({ length: 9 }, (_, index) =>
  `Voucher nước Mây Tím + Pack thẻ Pokémon #${index + 1}`
);

export const initialWheelState = {
  stage: 'blind_bag',
  blindBagDeck: [...blindBagPool],
  blindBagHistory: [],
  mythicStep: 0,
  mythicHistory: [],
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

