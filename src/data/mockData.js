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
    teamName: 'Song Huy',
    player1: 'Sói Sam',
    player2: 'Serpent',
    mascotId: 'choncc',
    score: 0,
    spinLeft: 2,
  },
  {
    id: 2,
    teamName: 'Khi cơn mưa dần tới, chờ chút khi mùa đông dần tan',
    player1: '0430 gaja',
    player2: 'sieudaochich',
    mascotId: 'pengu',
    score: 0,
    spinLeft: 2,
  },
  {
    id: 3,
    teamName: 'Chờ gì ạ?',
    player1: 'Dzy',
    player2: 'Phelan',
    mascotId: 'poro',
    score: 0,
    spinLeft: 2,
  },
  {
    id: 4,
    teamName: 'samichu',
    player1: 'hâm và vô tư',
    player2: 's4m1',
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
  { id: 'voucher-vsj', name: 'Voucher 10% Vy Sisters Japan', quantity: 3, tier: 'standard' },
  { id: 'code-tft-nph', name: 'Thẻ code TFT (Nhà phát hành)', quantity: 10, tier: 'standard' },
];

// Kho quà Giai đoạn 1 - Túi Mù (Pool 1)
export const blindBagPool = [
  'Voucher nước Mây Tím #1',
  'Voucher nước Mây Tím #2',
  'Voucher nước Mây Tím #3',
  'Voucher nước Mây Tím #4',
  'Pack thẻ Pokémon 30th Celebration #1',
  'Pack thẻ Pokémon 30th Celebration #2',
  'Pack thẻ Pokémon 30th Celebration #3',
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
    image: '/landing/img/prizes/tee14.webp',
  },
  {
    rank: 2,
    badge: 'GIẢI NHÌ · Á HẬU 1',
    id: 'mythic-tshirt-2',
    name: 'Áo thun TFT Set 15 (#2)',
    image: '/landing/img/prizes/tee15.webp',
  },
  {
    rank: 1,
    badge: 'GIẢI ĐỘC ĐẮC · HOA HẬU',
    id: 'mythic-wrist',
    name: 'Đồ kê tay TFT Pengu (Giải Độc Đắc)',
    image: '/landing/img/prizes/wrist.webp',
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
  { label: 'Đồ kê tay TFT Pengu', value: '/landing/img/prizes/wrist.webp' },
  { label: 'Áo thun TFT Set 15', value: '/landing/img/prizes/tee15.webp' },
  { label: 'Áo thun TFT Set 14', value: '/landing/img/prizes/tee14.webp' },
  { label: 'Pack thẻ Pokémon', value: '/landing/img/prizes/pokemon.webp' },
  { label: 'Pack TCG Random VSJ', value: '/landing/img/prizes/tcg-random.png' },
  { label: 'Bộ vé thẻ code TFT (NPH)', value: '/landing/img/prizes/tft-code-cards.png' },
  { label: 'Phụ kiện / Quà khác', value: '/landing/img/prizes/other-gifts.png' },
  { label: 'Dây đeo thẻ VCS', value: '/landing/img/prizes/vcs-lanyard.png' },
  { label: 'Bao đựng thẻ VCS', value: '/landing/img/prizes/vcs-holder.png' },
  { label: 'Ví đựng thẻ VCS', value: '/landing/img/prizes/vcs-wallet.png' },
  { label: 'Gấu bông Capybara', value: '/landing/img/prizes/capybara.png' },
  { label: 'Nước Mây Tím', value: '/landing/img/sponsors/sp-maytim-v2.webp' },
  { label: 'Vé Pass TFT', value: '/landing/img/prizes/pass.webp' },
  { label: 'Voucher 10% Vy Sisters', value: '#voucher-vsj' },
  { label: 'Thẻ code TFT (SVG cũ)', value: '#voucher' },
  { label: 'Free Drink Mây Tím', value: '#drink-maytim' },
];

export const DEFAULT_RARITY_RATES = {
  tier4: 5,
  tier3: 15,
  tier2: 28,
  tier1: 52,
};

export const DEFAULT_GACHA_PLAYERS = teams.flatMap((team, teamIndex) => [
  {
    id: `p${teamIndex * 2 + 1}`,
    rank: teamIndex * 2 + 1,
    name: team.player1,
    teamId: team.id,
    teamName: team.teamName,
    mascotId: team.mascotId,
    totalRolls: 1,
  },
  {
    id: `p${teamIndex * 2 + 2}`,
    rank: teamIndex * 2 + 2,
    name: team.player2,
    teamId: team.id,
    teamName: team.teamName,
    mascotId: team.mascotId,
    totalRolls: 1,
  },
]);

export const DEFAULT_GACHA_PRIZES = [
  {
    id: 'gift-pokemon',
    name: 'Pack thẻ Pokémon 30th Celebration',
    rarity: 'tier4',
    total: 2,
    remaining: 2,
    image: '/landing/img/prizes/pokemon.webp',
  },
  {
    id: 'gift-wrist',
    name: 'Đồ kê tay TFT Pengu',
    rarity: 'tier3',
    total: 1,
    remaining: 1,
    image: '/landing/img/prizes/wrist.webp',
  },
  {
    id: 'gift-tee15',
    name: 'Áo thun TFT Set 15',
    rarity: 'tier3',
    total: 1,
    remaining: 1,
    image: '/landing/img/prizes/tee15.webp',
  },
  {
    id: 'gift-tee14',
    name: 'Áo thun TFT Set 14',
    rarity: 'tier3',
    total: 1,
    remaining: 1,
    image: '/landing/img/prizes/tee14.webp',
  },
  {
    id: 'gift-vcs-lanyard',
    name: 'Dây đeo thẻ VCS',
    rarity: 'tier2',
    total: 1,
    remaining: 1,
    image: '/landing/img/prizes/vcs-lanyard.png',
  },
  {
    id: 'gift-vcs-holder',
    name: 'Bao đựng thẻ VCS',
    rarity: 'tier2',
    total: 1,
    remaining: 1,
    image: '/landing/img/prizes/vcs-holder.png',
  },
  {
    id: 'gift-vcs-wallet',
    name: 'Ví đựng thẻ VCS',
    rarity: 'tier2',
    total: 1,
    remaining: 1,
    image: '/landing/img/prizes/vcs-wallet.png',
  },
  {
    id: 'gift-capybara',
    name: 'Gấu bông Capybara',
    rarity: 'tier2',
    total: 1,
    remaining: 1,
    image: '/landing/img/prizes/capybara.png',
  },
  {
    id: 'gift-riot-code',
    name: 'Thẻ code TFT (Nhà phát hành)',
    rarity: 'tier1',
    total: 10,
    remaining: 10,
    image: '/landing/img/prizes/tft-code-cards.png',
  },
  {
    id: 'gift-vsj-voucher',
    name: 'Voucher 10% Vy Sisters Japan',
    rarity: 'tier1',
    total: 3,
    remaining: 3,
    image: '#voucher-vsj',
  },
  {
    id: 'gift-tcg-vsj',
    name: 'Pack TCG Random Vy Sisters Japan',
    rarity: 'tier1',
    total: 1,
    remaining: 1,
    image: '/landing/img/prizes/tcg-random.png',
  },
];

export const initialGachaState = {
  activeStage: 'stage1',
  giveawayUnlocked: false,
  players: DEFAULT_GACHA_PLAYERS,
  prizes: DEFAULT_GACHA_PRIZES,
  rarityRates: { ...DEFAULT_RARITY_RATES },
  stage1: {
    activePlayerId: null,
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

