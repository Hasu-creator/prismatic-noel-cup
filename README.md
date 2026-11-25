# PRISMATIC NOEL

Dự án web khung sườn (Skeleton) cho giải đấu **PRISMATIC NOEL**, xây dựng bằng **Vite + React (JavaScript) + Tailwind CSS**, tích hợp `react-router-dom` và `lucide-react`.

## Cấu trúc thư mục chính

```text
src/
├── components/
│   ├── layout/
│   │   ├── Navbar.jsx             # Thanh điều hướng cố định + menu mobile
│   │   └── Footer.jsx             # Chân trang thông tin giải đấu
│   └── modals/
│       └── RegisterModal.jsx      # Popup đăng ký (gửi ngầm về Google Form)
├── data/
│   └── mockData.js                # Dữ liệu mẫu: teams (6 đội), players (12 người), prizeCatalog
├── lib/
│   └── firebase.js                # Khởi tạo Firebase Auth & Realtime Database
├── pages/
│   ├── Home.jsx                   # Trang chủ (Landing Page)
│   ├── Leaderboard.jsx            # Tab Bảng điểm (Read-only Realtime)
│   ├── LuckyWheel.jsx             # Tab Vòng quay may mắn (12 người)
│   └── Admin.jsx                  # Trang nhập điểm /admin (khóa PIN + Backup JSON)
├── services/
│   └── tournamentService.js       # Đồng bộ Realtime (Firebase / Local fallback) & Backup
├── utils/
│   ├── scoring.js                 # Tính điểm Warm up, Hạt giống, Chặng 2 & Checkmate TFT
│   └── luckyWheel.js              # Logic quay 12 lượt (1-9, Top 3, Chung kết 50/50)
├── App.jsx                        # Cấu hình BrowserRouter & layout chung
├── index.css                      # Cấu hình Tailwind CSS
└── main.jsx                       # Điểm khởi chạy React
```
vercel.json                        # Cấu hình rewrite cho Vercel (tránh 404 khi F5)
.env.example                       # Mẫu biến môi trường Firebase, Admin PIN & Google Form

## Hướng dẫn cài đặt và chạy dự án

1. Cài đặt các thư viện cần thiết:

```bash
npm install
```

2. Khởi chạy môi trường phát triển (Dev Server):

```bash
npm run dev
```

3. Đóng gói kiểm tra bản build production:

```bash
npm run build
```

## Quy ước chia nhánh Git cho nhóm 2 người

Để tránh xung đột mã nguồn khi làm việc song song, nhóm thống nhất làm việc trên 2 nhánh tính năng tách từ `main`:

- **`feat/landing-page`** (Thành viên 1):
  - Phát triển giao diện chính Landing Page tại `src/pages/Home.jsx` (và các section/component riêng của Trang chủ nếu cần).
- **`feat/features-tabs`** (Thành viên 2):
  - Phát triển giao diện cho `src/pages/Leaderboard.jsx`, `src/pages/LuckyWheel.jsx` và `src/components/modals/RegisterModal.jsx` dựa trên các hàm dùng chung đã dựng sẵn:
    - Lắng nghe dữ liệu realtime: `subscribeTournamentData` từ `src/services/tournamentService.js`.
    - Tính bảng xếp hạng & Checkmate: `calculateStandings` từ `src/utils/scoring.js`.
    - Điều khiển vòng quay 12 người: `getTurnMetadata`, `resolveNextSpin` từ `src/utils/luckyWheel.js`.

## Cấu hình Firebase, Vercel & Google Form

1. Sao chép `.env.example` thành `.env.local` (file này không đẩy lên Git) và điền thông tin Firebase Realtime Database + `VITE_GOOGLE_FORM_ACTION_URL`.
2. Nếu chưa điền key Firebase, web tự động chạy chế độ **Local Realtime Demo** (mã PIN mặc định `2026`, tự đồng bộ tức thì giữa các tab trình duyệt qua `BroadcastChannel`).
3. Khi deploy lên **Vercel**, giữ nguyên file `vercel.json` ở thư mục gốc và khai báo các biến môi trường tương ứng trong phần *Project Settings -> Environment Variables*.

### Quy trình thao tác nhanh

```bash
# Tạo và chuyển sang nhánh của bạn
git checkout -b feat/landing-page
# hoặc
git checkout -b feat/features-tabs

# Lưu thay đổi và đẩy lên GitHub
git add .
git commit -m "feat: mô tả ngắn gọn thay đổi"
git push -u origin <tên-nhánh>
```

Sau khi hoàn thành, tạo **Pull Request** từ nhánh tính năng vào `main` để kiểm tra và gộp code.
