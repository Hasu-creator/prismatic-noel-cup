export const HERO_DATA = {
  eyebrow: 'GIẢI ĐẤU YEAR END PARTY 2026',
  titleLabel: 'Thịnh Yến Hợp Bích',
  keyVisual: '/landing/img/landing/kv-1440.webp',
  keyVisualMobile: '/landing/img/landing/kv-768.webp',
  keyVisualAlt: 'Teamfight Tactics Gufeng key visual',
  infoCards: [
    { value: '26.12', label: 'Thứ Bảy' },
    { value: '13:00', label: 'Bắt đầu' },
    { value: '2V2', label: 'Double Up' },
  ],
  ctaText: 'ĐĂNG KÝ NGAY',
  registerUrl:
    'https://docs.google.com/forms/d/e/1FAIpQLSfUw5Vw2dSVXi4vOQyyuyowSvAyjazY0cdm3S1TLxSnXZM-og/viewform',
};

export const PRIZE_POOL_DATA = {
  label: 'TỔNG GIẢI THƯỞNG',
  amount: 2500000,
  formatted: '2.500.000',
  poros: [
    { className: 'poro3', src: '/landing/img/landing/ch-poro3.webp', delay: '.2s' },
    { className: 'poro1', src: '/landing/img/landing/ch-poro1.webp', delay: '.35s' },
    { className: 'poro2', src: '/landing/img/landing/ch-poro2.webp', delay: '.5s' },
  ],
};

export const PRIZE_CARDS = [
  {
    id: 'champ',
    isChamp: true,
    tab: 'CẶP ĐÔI VÔ ĐỊCH',
    title: 'Cặp vé Pass TFT Set\u00A019',
    value: 'Trị giá 2590RP',
    bgPos: '70% 32%',
    artType: 'duo-img',
    image: '/landing/img/prizes/pass.webp',
    alt: 'Vé Pass TFT',
  },
  {
    id: 'maytim-breaktime',
    isChamp: false,
    variant: 'sponsor',
    tab: 'QUÀ THAM GIA',
    title: '1 ly nước tự chọn\nMây Tím',
    value: 'Breaktime gift',
    bgPos: '50% 35%',
    artType: 'trio-vsj',
    image: '#drink-maytim',
    alt: '1 ly nước tự chọn Mây Tím',
  },
  {
    id: 'pokemon',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: '2 pack Pokémon 30th Celebration',
    bgPos: '20% 20%',
    artType: 'duo-pk',
    image: '/landing/img/prizes/pokemon.webp',
    alt: 'Pokémon 30th Celebration',
  },
  {
    id: 'tee15',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: 'Áo thun TFT Set 15',
    bgPos: '10% 60%',
    artType: 'single-img',
    image: '/landing/img/prizes/tee15.webp',
    alt: 'Áo thun TFT Set 15',
  },
  {
    id: 'tee14',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: 'Áo thun TFT Set 14',
    bgPos: '40% 80%',
    artType: 'single-img',
    image: '/landing/img/prizes/tee14.webp',
    alt: 'Áo thun TFT Set 14',
  },
  {
    id: 'wrist',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: 'Đồ kê tay TFT Pengu',
    bgPos: '90% 95%',
    artType: 'single-img',
    image: '/landing/img/prizes/wrist.webp',
    alt: 'Đồ kê tay TFT Pengu',
  },
  {
    id: 'other-gifts',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: 'Nhiều phần quà khác',
    bgPos: '60% 45%',
    artType: 'single-img',
    image: '/landing/img/prizes/other-gifts.png',
    alt: 'Dây đeo thẻ VCS, bao đựng thẻ VCS, gấu bông Capybara và ví đựng thẻ VCS',
  },
  {
    id: 'vsj',
    isChamp: false,
    variant: 'sponsor-pink',
    tab: 'QUÀ TẶNG MAY MẮN',
    title: '3 voucher 10%\nVy Sisters Japan',
    bgPos: '35% 70%',
    artType: 'trio-vsj',
    image: '#voucher-vsj',
    alt: 'Voucher giảm 10% Vy Sisters Japan',
  },
  {
    id: 'vsj-tcg',
    isChamp: false,
    variant: 'sponsor-pink',
    tab: 'QUÀ TẶNG MAY MẮN',
    title: '1 pack TCG Random\nVy Sisters Japan',
    bgPos: '20% 20%',
    artType: 'single-img',
    image: '/landing/img/prizes/tcg-random.png',
    alt: '1 pack TCG Random Vy Sisters Japan',
  },
];

export const FORMAT_DATA = {
  eyebrow: 'Thể lệ',
  heading: 'Thịnh Yến Hợp Bích',
  metaChips: ['Double Up 2v2', 'Cố định đồng đội', 'Dự kiến 5 – 6 ván'],
  nodes: [
    { iconText: '01', title: 'Phân hạng', subtitle: 'Đấu xếp hạng', isWin: false },
    { iconText: '02', title: 'Chung kết', subtitle: 'Checkmate', isWin: false },
    { iconText: null, title: 'Vô địch', subtitle: 'Top 1 khi Checkmate', isWin: true },
  ],
  breakLabel: 'Nghỉ giữa chặng',
  stage1: {
    no: '01',
    subtitle: 'Chặng 1',
    title: 'Vòng Phân Hạng',
    tag: 'Xếp hạng',
    ruleTitle: 'Đấu cố định số ván',
    ruleBadge: 'Điểm không cộng dồn',
    ruleSummary: 'Tính điểm xếp hạng các đội từ cao xuống thấp.',
    advantageFlow: {
      from: 'Hạng Chặng 1',
      to: 'Điểm Khởi Đầu',
    },
    advantageSummary:
      'Thứ hạng Chặng 1 quy đổi thành Điểm Khởi Đầu Chặng 2 — hạng càng cao, điểm khởi đầu càng lớn.',
  },
  stage2: {
    no: '02',
    subtitle: 'Chặng 2',
    title: 'Vòng Chung Kết',
    tag: 'Checkmate',
    carryFormula: [
      { title: 'Điểm Khởi Đầu', sub: 'Quy đổi từ Chặng 1', isAccent: false },
      { title: 'Điểm Chặng 2', sub: 'Tích lũy từng ván', isAccent: true },
    ],
    arenaTitle: 'Điều kiện vô địch',
    steps: [
      {
        id: 's2-step1',
        title: 'Checkmate',
        summary: 'Tổng điểm chạm ngưỡng quy định của BTC.',
        isWin: false,
      },
      {
        id: 's2-step2',
        title: 'Vô địch',
        summary: 'Đang Checkmate và giành Top 1 ở ván tiếp theo.',
        isWin: true,
      },
    ],
  },
  footerSummary:
    'Quy mô sảnh đấu, bảng điểm chi tiết và lịch thi đấu chính thức sẽ được BTC công bố sau khi chốt danh sách đăng ký.',
};

export const CREDITS_DATA = {
  organiserLabel: 'Được tổ chức bởi',
  organiserName: 'CÂU LẠC BỘ SINH HOẠT',
  sponsorsLabel: 'Với sự tài trợ của',
  sponsors: [
    {
      name: 'Mây Tím',
      src: '/landing/img/sponsors/sp-maytim-v2.webp',
      className: '',
      delay: '.1s',
    },
    {
      name: 'Vy Sisters Japan',
      src: '/landing/img/sponsors/sp-vysisters.webp',
      className: 'vy',
      delay: '.2s',
    },
  ],
};
