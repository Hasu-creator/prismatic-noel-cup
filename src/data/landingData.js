export const HERO_DATA = {
  eyebrow: 'GIẢI ĐẤU YEAR END PARTY 2026',
  titleLabel: 'Thịnh Yến Hợp Bích',
  keyVisual: '/landing/img/kv-1440.webp',
  keyVisualAlt: 'Teamfight Tactics Gufeng key visual',
  infoCards: [
    { value: '27.12', label: 'Chủ Nhật' },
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
    { className: 'poro3', src: '/landing/img/ch-poro3.webp', delay: '.2s' },
    { className: 'poro1', src: '/landing/img/ch-poro1.webp', delay: '.35s' },
    { className: 'poro2', src: '/landing/img/ch-poro2.webp', delay: '.5s' },
  ],
};

export const PRIZE_CARDS = [
  {
    id: 'champ',
    isChamp: true,
    tab: 'CẶP ĐÔI VÔ ĐỊCH',
    title: 'Cặp vé Pass TFT Set\u00A019',
    value: 'Trị giá 400.000đ',
    bgPos: '70% 32%',
    artType: 'duo-img',
    image: '/landing/img/pass.webp',
    alt: 'Vé Pass TFT',
  },
  {
    id: 'pokemon',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: '2 pack Pokémon 30th Celebration',
    bgPos: '20% 20%',
    artType: 'duo-pk',
    image: '/landing/img/pokemon.webp',
    alt: 'Pokémon 30th Celebration',
  },
  {
    id: 'code-tft',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: '2 code nạp TFT 50K',
    bgPos: '60% 55%',
    artType: 'duo-voucher',
    image: '#voucher',
    alt: 'Code nạp TFT 50K',
  },
  {
    id: 'vsj',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: '3 voucher 10% Vy Sisters Japan',
    bgPos: '35% 70%',
    artType: 'trio-vsj',
    image: '#voucher-vsj',
    alt: 'Voucher giảm 10% Vy Sisters Japan',
  },
  {
    id: 'tee15',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: 'Áo thun TFT Set 15',
    bgPos: '10% 60%',
    artType: 'single-img',
    image: '/landing/img/tee15.webp',
    alt: 'Áo thun TFT Set 15',
  },
  {
    id: 'tee14',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: 'Áo thun TFT Set 14',
    bgPos: '40% 80%',
    artType: 'single-img',
    image: '/landing/img/tee14.webp',
    alt: 'Áo thun TFT Set 14',
  },
  {
    id: 'wrist',
    isChamp: false,
    tab: 'QUÀ TẶNG MAY MẮN',
    title: 'Đồ kê tay TFT Pengu',
    bgPos: '90% 95%',
    artType: 'single-img',
    image: '/landing/img/wrist.webp',
    alt: 'Đồ kê tay TFT Pengu',
  },
];

export const FORMAT_DATA = {
  eyebrow: 'Thể lệ',
  heading: 'Thịnh Yến Hợp Bích',
  metaChips: ['Double Up 2v2', 'Cố định đồng đội', '5 – 6 ván'],
  nodes: [
    { iconText: '01', title: 'Phân hạng', subtitle: 'Tích điểm', isWin: false },
    { iconText: '02', title: 'Chung kết', subtitle: 'Checkmate', isWin: false },
    { iconText: null, title: 'Vô địch', subtitle: 'Top 1 chốt hạ', isWin: true },
  ],
  breakLabel: 'Break-time',
  breakTooltip: 'Nghỉ giữa Chặng 1 & Chặng 2 để các đội nạp năng lượng và lên chiến thuật.',
  stage1: {
    no: '01',
    subtitle: 'Chặng 1',
    title: 'Vòng Phân Hạng',
    tag: 'Tích điểm',
    ruleTitle: 'Đấu số ván cố định',
    ruleBadge: 'Không Checkmate',
    ruleSummary: 'Tính điểm xếp hạng các đội từ cao xuống thấp.',
    advantageFlow: {
      from: 'Hạng Chặng 1',
      to: 'Điểm Khởi Đầu',
    },
    advantageSummary: 'Hạng càng cao, Điểm Khởi Đầu Chặng 2 càng lớn.',
    advantageTooltip:
      'Điểm Khởi Đầu lớn giúp đội bạn chạm ngưỡng Checkmate sớm hơn và cần ít ván thắng hơn đối thủ.',
  },
  stage2: {
    no: '02',
    subtitle: 'Chặng 2',
    title: 'Vòng Chung Kết',
    tag: 'Checkmate',
    carryFormula: [
      { title: 'Điểm Khởi Đầu', sub: 'Từ Chặng 1', isAccent: false },
      { title: 'Điểm Chặng 2', sub: 'Tích lũy từng ván', isAccent: true },
    ],
    carryTooltip:
      'Toàn bộ Điểm Khởi Đầu quy đổi từ Chặng 1 được cộng dồn trực tiếp cùng điểm Chặng 2 để chạm ngưỡng Checkmate.',
    arenaTitle: 'Cuộc đua dứt điểm',
    steps: [
      {
        id: 's2-step1',
        title: 'Bật Checkmate',
        summary: 'Chạm ngưỡng điểm BTC',
        tooltip:
          'Khi tổng điểm chạm ngưỡng quy định của BTC, đội sẽ kích hoạt trạng thái Checkmate từ ván kế tiếp.',
        isWin: false,
      },
      {
        id: 's2-step2',
        title: 'Đăng quang',
        summary: 'Top 1 ván kế tiếp',
        tooltip:
          'Đang ở trạng thái Checkmate, chỉ cần giành Top 1 ở ván tiếp theo để vô địch và kết thúc giải đấu ngay lập tức.',
        isWin: true,
      },
    ],
    railLabels: ['Khởi đầu', 'Checkmate', 'Vô địch'],
  },
  footerSummary: 'Bảng điểm chi tiết, số ván & lịch thi đấu công bố sau khi chốt đăng ký.',
  footerTooltip:
    'Quy mô sảnh đấu sẽ được BTC chốt theo số đội đăng ký thực tế, sau đó công bố bảng điểm từng chặng và lịch thi đấu chính thức.',
};

export const CREDITS_DATA = {
  organiserLabel: 'Được tổ chức bởi',
  organiserName: 'CÂU LẠC BỘ SINH HOẠT',
  sponsorsLabel: 'Với sự tài trợ của',
  sponsors: [
    {
      name: 'Mây Tím',
      src: '/landing/img/sp-maytim-v2.webp',
      className: '',
      delay: '.1s',
    },
    {
      name: 'Vy Sisters Japan',
      src: '/landing/img/sp-vysisters.webp',
      className: 'vy',
      delay: '.2s',
    },
  ],
};
