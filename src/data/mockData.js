export const TEAM_MASCOTS = [
  {
    id: 'choncc',
    name: 'Choncc',
    title: 'Thần Tài Hỷ Lạc',
    image: '/landing/img/leaderboard/mascot-choncc.png',
    accent: '#f0b85a',
  },
  {
    id: 'pengu',
    name: 'Pengu',
    title: 'Hiệp Khách Cổ Phong',
    image: '/landing/img/leaderboard/mascot-pengu.png',
    accent: '#6fd6c2',
  },
  {
    id: 'poro',
    name: 'Poro',
    title: 'Ngọc Bích Liên Hoa',
    image: '/landing/img/leaderboard/mascot-poro.png',
    accent: '#f39c88',
  },
  {
    id: 'aoshin',
    name: 'Ao Shin',
    title: 'Thanh Long Lôi Vân',
    image: '/landing/img/leaderboard/mascot-aoshin.png',
    accent: '#8be0d0',
  },
];

export const teams = [
  {
    id: 1,
    teamName: 'Long Đình Hỷ Lạc',
    player1: 'Minh Khôi',
    player2: 'Gia Bảo',
    mascotId: 'choncc',
    score: 0,
    spinLeft: 2,
  },
  {
    id: 2,
    teamName: 'Bích Ngọc Hiệp Ảnh',
    player1: 'Thảo Vy',
    player2: 'Hoàng Nam',
    mascotId: 'pengu',
    score: 0,
    spinLeft: 2,
  },
  {
    id: 3,
    teamName: 'Liên Hoa Mộng Cảnh',
    player1: 'Anh Tuấn',
    player2: 'Khánh Linh',
    mascotId: 'poro',
    score: 0,
    spinLeft: 2,
  },
  {
    id: 4,
    teamName: 'Thanh Long Lôi Vũ',
    player1: 'Đức Mạnh',
    player2: 'Ngọc Hân',
    mascotId: 'aoshin',
    score: 0,
    spinLeft: 2,
  },
];

const EXTRA_PLAYERS = [
  { id: 9, name: 'Quốc Huy', teamId: 5, teamName: 'Khách Mời #1', spinLeft: 1 },
  { id: 10, name: 'Phương Anh', teamId: 5, teamName: 'Khách Mời #1', spinLeft: 1 },
  { id: 11, name: 'Trung Kiên', teamId: 6, teamName: 'Khách Mời #2', spinLeft: 1 },
  { id: 12, name: 'Thanh Trúc', teamId: 6, teamName: 'Khách Mời #2', spinLeft: 1 },
];

// Danh sách 12 người chơi cá nhân dùng cho Vòng quay may mắn (12 suất quà)
export const players = [
  ...teams.flatMap((team, teamIndex) => [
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
  ]),
  ...EXTRA_PLAYERS,
];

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

export const GACHA_IMAGE_OPTIONS = [
  { label: 'Đồ kê tay TFT Pengu', value: '/landing/img/wrist.webp' },
  { label: 'Áo thun TFT Set 15', value: '/landing/img/tee15.webp' },
  { label: 'Áo thun TFT Set 14', value: '/landing/img/tee14.webp' },
  { label: 'Pack thẻ Pokémon', value: '/landing/img/pokemon.webp' },
  { label: 'Pack TCG Random VSJ', value: '/landing/img/tcg-random.png' },
  { label: 'Phụ kiện / Quà khác', value: '/landing/img/other-gifts.png' },
  { label: 'Nước Mây Tím', value: '/landing/img/sp-maytim-v2.webp' },
  { label: 'Vé Pass TFT', value: '/landing/img/pass.webp' },
  { label: 'Voucher 10% Vy Sisters', value: '#voucher-vsj' },
  { label: 'Code nạp TFT 50K', value: '#voucher' },
  { label: 'Free Drink Mây Tím', value: '#drink-maytim' },
];

export const DEFAULT_RARITY_RATES = {
  legendary: 12,
  epic: 28,
  common: 60,
};

export const DEFAULT_GACHA_PLAYERS = teams.flatMap((team, teamIndex) => [
  {
    id: `p${teamIndex * 2 + 1}`,
    rank: teamIndex * 2 + 1,
    name: team.player1,
    teamId: team.id,
    teamName: team.teamName,
    mascotId: team.mascotId,
  },
  {
    id: `p${teamIndex * 2 + 2}`,
    rank: teamIndex * 2 + 2,
    name: team.player2,
    teamId: team.id,
    teamName: team.teamName,
    mascotId: team.mascotId,
  },
]);

export const DEFAULT_GACHA_PRIZES = [
  {
    id: 'gift-wrist',
    name: 'Đồ kê tay TFT Pengu',
    rarity: 'legendary',
    total: 1,
    remaining: 1,
    image: '/landing/img/wrist.webp',
  },
  {
    id: 'gift-tee15',
    name: 'Áo thun TFT Set 15',
    rarity: 'legendary',
    total: 1,
    remaining: 1,
    image: '/landing/img/tee15.webp',
  },
  {
    id: 'gift-tee14',
    name: 'Áo thun TFT Set 14',
    rarity: 'legendary',
    total: 1,
    remaining: 1,
    image: '/landing/img/tee14.webp',
  },
  {
    id: 'gift-pokemon',
    name: 'Pack thẻ Pokémon 30th Celebration',
    rarity: 'epic',
    total: 2,
    remaining: 2,
    image: '/landing/img/pokemon.webp',
  },
  {
    id: 'gift-tcg-vsj',
    name: 'Pack TCG Random Vy Sisters Japan',
    rarity: 'epic',
    total: 1,
    remaining: 1,
    image: '/landing/img/tcg-random.png',
  },
  {
    id: 'gift-capybara',
    name: 'Gấu bông Capybara',
    rarity: 'epic',
    total: 1,
    remaining: 1,
    image: '/landing/img/other-gifts.png',
  },
  {
    id: 'gift-vsj-voucher',
    name: 'Voucher 10% Vy Sisters Japan',
    rarity: 'common',
    total: 3,
    remaining: 3,
    image: '#voucher-vsj',
  },
  {
    id: 'gift-code-50k',
    name: 'Code nạp TFT 50K',
    rarity: 'common',
    total: 2,
    remaining: 2,
    image: '#voucher',
  },
  {
    id: 'gift-vcs-acc',
    name: 'Phụ kiện VCS (Dây đeo / Bao thẻ / Ví thẻ)',
    rarity: 'common',
    total: 3,
    remaining: 3,
    image: '/landing/img/other-gifts.png',
  },
];

export const initialGachaState = {
  activeStage: 'stage1',
  players: DEFAULT_GACHA_PLAYERS,
  prizes: DEFAULT_GACHA_PRIZES,
  rarityRates: { ...DEFAULT_RARITY_RATES },
  stage1: {
    rolledPlayerIds: [],
    history: [],
  },
  stage2: {
    selectedPrizeId: DEFAULT_GACHA_PRIZES[DEFAULT_GACHA_PRIZES.length - 1].id,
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

export const initialTournamentData = {
  phase: 'warmup',
  teams,
  warmupMatches: [],
  stage2Matches: [],
  players,
  wheelState: initialWheelState,
  gachaState: initialGachaState,
  updatedAt: null,
};

