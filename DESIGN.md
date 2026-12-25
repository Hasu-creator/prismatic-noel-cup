# DESIGN.md — Trang Bảng Điểm `/bang-diem` (*Thịnh Yến Hợp Bích*)

> Tài liệu đặc tả thiết kế hiện tại cho trang bảng xếp hạng giải đấu **TFT Double Up 2v2 · Thịnh Yến Hợp Bích** (`/bang-diem`).

---

## 1. Tổng quan & Concept chủ đề

- **Chủ đề:** **Cổ Phong Đông Phương (*Guochao / Gufeng*)** kết hợp chất liệu kính mờ **iOS / macOS Frosted Glass**, đồng bộ trực tiếp với key visual của giải đấu *Thịnh Yến Hợp Bích* (Year End Party 2026).
- **Ngôn ngữ trình bày:** **Broadcast Sân khấu tối giản (*Minimal Stage Broadcast*)** — khóa trọn toàn bộ giao diện trong **1 khung nhìn tĩnh `100dvh` không scroll** (`html.lb-no-scroll`, `body.lb-no-scroll`), tập trung vào **4 hàng đội**, **huy hiệu Tứ Linh TFT**, **dải ô điểm từng ván**, **cột tổng điểm** và **thanh dock điều khiển phía dưới**.
- **Quy tắc trình bày:**
  - Trên **TV / Projector / Desktop**: hiển thị trọn vẹn bảng điểm 4 đội + dock điều khiển trong đúng `100dvh`, sử dụng `clamp(...vh)` co giãn theo chiều cao màn hình (`1366×768` đến TV 4K).
  - Trên **Mobile (`<= 760px`)**: ẩn tiêu đề cột và thang điểm phụ, mỗi `.lb-row` chuyển sang bố cục 2 tầng (hàng 1: Thứ hạng · Đội · Tổng điểm; hàng 2: dải ô điểm từng ván cuộn ngang nội bộ nếu dài).
  - Chỉ cho phép cuộn nội bộ bên trong ngăn kéo Ban Tổ Chức (`.lb-drawer-body`) hoặc modal.

---

## 2. Hệ thống Màu sắc & Bề mặt (Color Tokens & Surfaces)

Hệ màu được định nghĩa trong `src/components/leaderboard/leaderboard.css` (`.lb`):

| Nhóm màu | Token / Mã Hex | Vai trò sử dụng |
| :--- | :--- | :--- |
| **Ngọc Bích Nền** | `--surface` (`#0f3831`), `--surface-low` (`#12443c`), `--surface-mid` (`#19594f`), `--surface-high` (`#227265`) | Nền radial sân khấu, nền khung bảng `.lb-board`, nền modal & ngăn BTC |
| **Vàng Kim** | `--primary` (`#f5cb6c`), `--gold-ivory` (`#fffdf4`), `--gold-warm` (`#ffe296`), `--outline` (`#d99b38`) | Tiêu đề chính `.lb-headline`, viền khung bảng, hạng `#01`, ô điểm Top 1, nút chính BTC |
| **Ngọc Cyan** | `--secondary` (`#6beed6`), `--jade-glow` (`#c8fff4`), `--outline-variant` (`#348374`) | Hàng hạng `#02`, ô điểm Top 2, chấm báo trạng thái đang đăng nhập BTC (`.lb-btc-dot`) |
| **Đồng Đỏ & Chu Sa** | `--bronze` (`#be7240`), `--tertiary` (`#e04d34`), `--crimson-deep` (`#8f1710`) | Hàng hạng `#03` (`--bronze`), trạng thái **Checkmate**, toast thông báo, ô chốt hạ Vô địch |
| **Màu Nang Thuốc 2D (Active)** | `#e8f6f2` (Bạch Ngọc Sứ · Chặng 1), `#fbf0d6` (Trắng Ngà Sứ · Chặng 2), chữ `#0b2724` | Tách biệt hoàn toàn khỏi màu vàng/ngọc/đỏ đang dùng nhiều trên bảng, tạo điểm nhấn phẳng 2D tương phản cao |

### Chất liệu bề mặt
- **Nền sân khấu (`.lb-bg`):** Ảnh bàn cờ cảng lễ hội `arena-backdrop-harbor.jpg` (`opacity: 0.92`, `saturate(1.16) brightness(1.16)`) phủ gradient tối dọc/ngang và 4 góc hoa văn cổ phong `.lb-corner`.
- **Thẻ bảng điểm chính (`.lb-board`):** Bo góc `28px`, nền kính mờ `linear-gradient(180deg, rgba(29, 90, 80, 0.46), rgba(16, 56, 50, 0.56))`, viền `1px solid rgba(233, 194, 122, 0.34)`, `backdrop-filter: blur(26px) saturate(190%) brightness(1.08)` cùng đường sáng mảnh trên đỉnh (`::before`).
- **Hàng đội (`.lb-row`):** Bo góc `18px`, dải màu định danh bên trái (`::before`), phân tách rõ 4 thứ hạng (`r1` vàng kim, `r2` ngọc cyan, `r3` đồng, `r4` kính mờ) và trạng thái `is-cm` / `is-champ`.

---

## 3. Typography & Thứ bậc chữ (Chuẩn dấu tiếng Việt)

Font trên `/bang-diem` được cấu hình tại `src/components/leaderboard/leaderboard.css` (và kế thừa `'Sans'` từ `src/index.css`):

| Font Family | Trọng lượng | Ứng dụng trên `/bang-diem` |
| :--- | :--- | :--- |
| **`Playfair Display`** | `700`, `800` | Tiêu đề sân khấu `.lb-headline` (*Thịnh Yến Hợp Bích*) và tên đội trên Overlay Vinh danh Quán Quân (`.lb-champ-card h2`) |
| **`Source Serif 4`** (`--font-lb-display`, `--font-lb-cell-num`) | `600`, `700`, `800` (`opsz 8..60`) | Số thứ hạng (`.lb-rank`), tên đội trên bảng (`.lb-team-txt b`), tổng điểm lớn (`.lb-total strong`), điểm KĐ (`.lb-cell-kd`), tổng Chặng 1 (`.lb-c-s1-total`) và hạng ô trận (`.lb-cell-main`) — dùng `lining-nums tabular-nums` |
| **`Plus Jakarta Sans`** (`--font-ios`, fallback `'Sans'` / `Be Vietnam Pro`) | `400`, `500`, `600`, `700`, `800` | Toàn bộ chữ UI, tên 2 tuyển thủ, tiêu đề cột, thanh dock, toggle nang thuốc, modal đăng nhập và toàn bộ chữ/số trong ngăn điều khiển BTC |

---

## 4. Tài sản Đồ họa (Visual Assets)

Thư mục: `public/landing/img/leaderboard/` (tách biệt hoàn toàn với bộ ảnh Poro của trang landing):

| File | Vai trò | Quy cách hiển thị |
| :--- | :--- | :--- |
| `arena-backdrop-harbor.jpg` | Nền sân khấu lễ hội đèn lồng cổ phong | Phủ toàn màn hình (`object-fit: cover`, `object-position: center bottom`) |
| `trophy-crest.png` | Cúp Vô Địch Song Long | Hiển thị trong Overlay Vinh danh Quán Quân (`148×148px`, `border-radius: 24px`) |
| `mascot-choncc.png` | Linh Thú **Choncc** (mặc định Đội 1) | Huy hiệu tròn `.lb-mascot` (`clamp(46px, 6vh, 64px)` desktop / `36px` mobile / `116px` overlay) |
| `mascot-pengu.png` | Linh Thú **Pengu** (mặc định Đội 2) | Huy hiệu tròn `.lb-mascot` |
| `mascot-poro.png` | Linh Thú **Poro** (mặc định Đội 3) | Huy hiệu tròn `.lb-mascot` |
| `mascot-aoshin.png` | Linh Thú **Ao Shin** (mặc định Đội 4) | Huy hiệu tròn `.lb-mascot` |
| `cat-top1.png` | Meme mèo Top 1 (Easter Egg) | Bật nảy phía trên ô tổng điểm hạng `#01` khi hover hoặc chạm/click (`.lb-total--meme-top1`) |
| `cat-top4.png` | Meme mèo Top 4 (Easter Egg) | Ló nghiêng ở góc dưới trái ô tổng điểm hạng `#04` khi hover hoặc chạm/click (`.lb-total--meme-top4`) |

---

## 5. Cấu trúc Bố cục & Breakpoints (Layout & Responsive)

### Sơ đồ phân tầng từ trên xuống
1. **Thanh công cụ nổi góc trên phải (`.lb-top`):**
   - Nút bật/tắt âm thanh (`Volume2` / `VolumeX`).
   - Nút Cổng / Điều khiển BTC (`Settings2` trên `.lb-icon-btn--btc`, kèm chấm xanh `.lb-btc-dot` khi đã đăng nhập và tooltip nổi).
2. **Phần đầu sân khấu (`.lb-hero`):**
   - Tiêu đề gradient vàng kim `.lb-headline` (`Thịnh Yến Hợp Bích`).
   - Nhãn kẻ đường chuyển sắc hai bên: `BẢNG ĐIỂM`.
3. **Khung bảng xếp hạng (`.lb-board`):** Đi thẳng vào hàng tiêu đề cột (`.lb-head`) và 4 hàng đội (`.lb-rows`):
   - **Chế độ Chặng 1 (`is-s1`):** `#` | `Đội thi đấu` | `V1` `V2` · `Tổng C1` | `Điểm KĐ`.
   - **Chế độ Chặng 2 (`is-s2`):** `#` | `Đội thi đấu` | `KĐ` · `V3` `V4` `V5` `V6` `V7`... | `Tổng điểm`.
   - **Cột Tổng điểm (`.lb-total`):** Điểm lớn (`strong`) + thanh tiến trình `.lb-meter` (tính theo `10đ` ở Chặng 1 hoặc `18đ` Checkmate ở Chặng 2) + nhãn phụ.
4. **Thanh Dock 3 cột phía dưới bảng (`.lb-legend-bar`):**
   - **Trái (`.lb-dock-left`):** Viên hiển thị thang điểm (`Điểm: 5 · 4 · 3 · 2` hoặc `Điểm: 7 · 5 · 3 · 2`) + nút `?` mở popover quy đổi KĐ hướng **lên trên** (`.lb-tip-popover`).
   - **Giữa (`.lb-dock-center`):** Toggle **nang thuốc chia đôi 2D phẳng** (`.lb-cap-pill`, `min-width: 320px`) gồm hai nửa `Chặng 1` | `Chặng 2` ngăn bởi đường mảnh `1.5px`. Khi active: Chặng 1 nền `#e8f6f2`, Chặng 2 nền `#fbf0d6`, chữ `#0b2724`.
   - **Phải (`.lb-dock-right`):** Nút `Vinh danh Quán Quân` (`.lb-champ-trigger`, khóa khi chưa có đội vô địch).
5. **Footer tối giản (`.lb-stage-footer`):** `TFT Double Up 2v2 · Thịnh Yến Hợp Bích 2026` (ẩn trên mobile `<= 760px`).

### Breakpoints
- **Desktop mặc định (`> 1360px`):** `.lb-stage-main` rộng `min(1440px, 92vw)`, grid bảng `66px minmax(240px, 286px) 1fr 196px`.
- **Laptop gọn (`<= 1360px`):** Grid bảng co về `60px minmax(215px, 255px) 1fr 172px`.
- **Tablet (`<= 1080px`):** Grid bảng `52px minmax(185px, 220px) 1fr 146px`, `.lb-cap-pill` co về `min-width: 280px`.
- **Top bar tách dòng (`<= 960px`):** `.lb-top` chuyển từ `position: absolute` sang `relative` để không đè lên `.lb-headline`.
- **Mobile No-Scroll (`<= 760px`):** Ẩn `.lb-dock-left`, `.lb-head`, `.lb-stage-footer`; `.lb-row` chuyển 2 tầng (`34px minmax(0, 1fr) auto` ở tầng 1, `.lb-flat-cols` ở tầng 2); `.lb-legend-bar` xếp dọc giữa; `.lb-cap-pill` thu gọn `min-width: 256px`.
- **Drawer Sheet Mobile (`<= 640px`):** `.lb-drawer` bo hai góc trên `22px`, hiển thị thanh kéo `.lb-ios-grabber` và ẩn cụm đèn giao thông macOS.

---

## 6. Trạng thái Trực quan, Hiệu ứng & Âm thanh

### Trạng thái hàng đội & Easter Egg
- **Hạng 1 (`.lb-row.r1`):** Nền chuyển sắc vàng kim, khung `.lb-total` nền tối viền vàng nổi bật.
- **Checkmate (`.lb-row.is-cm`):** Viền đỏ san hô, badge `Checkmate` (`.lb-row-badge--cm`), huy hiệu Linh Thú nhịp `lb-pulse` (`2.4s`), thanh `.lb-meter` chuyển đỏ-cam.
- **Vô địch (`.lb-row.is-champ`):** Viền vàng sáng, badge `Quán Quân` (`.lb-row-badge--champ`), ô ván chốt hạ chuyển sang `.lb-cell--win`.
- **Easter Egg Meme Mèo (`.lb-total--meme`):** Hover (desktop) hoặc bấm vào ô tổng điểm hạng `#01` / `#04` (tự tắt sau 3 giây hoặc khi chạm ra ngoài) để hiện ảnh `cat-top1.png` / `cat-top4.png` kèm chuyển động nhẹ.

### Sân khấu & Phản hồi trực tiếp
- **Checkmate Toast (`.lb-toast`):** Pill nổi đỏ chu sa – viền vàng trượt từ trên xuống khi có đội mới chạm mốc `18đ` (tự ẩn sau 5 giây).
- **Champion Overlay (`.lb-champ`):** Modal toàn màn hình với hạt pháo giấy rơi (`.lb-sparks`), hiển thị `trophy-crest.png` cạnh huy hiệu Linh Thú lớn (`.lb-mascot--lg`), tên đội Quán Quân và 2 tuyển thủ.
- **Âm thanh Web Audio API (`playSoundCue`):** Phát 3 tổ hợp âm thanh tổng hợp nhẹ (`save`, `checkmate`, `champion`) không phụ thuộc file ngoài; có nút tắt/bật ở góc phải.
- **Khả năng tiếp cận (`prefers-reduced-motion`):** Tắt toàn bộ animation trượt, nhịp pulse, meme bob/shock và rơi hạt pháo khi hệ điều hành bật giảm chuyển động.

---

## 7. Thể lệ & Bảng điều khiển Ban Tổ Chức (iOS / macOS Frosted Glass)

### Quy tắc tính điểm (`src/utils/scoring.js`)
- **Quy mô cố định:** **4 đội — 8 người chơi** (bỏ qua dữ liệu cũ khác 4 đội nếu còn lưu trên Firebase/LocalStorage).
- **Chặng 1 — Warm up (2 ván đầu):** Thang điểm `5 – 4 – 3 – 2`. Hạng `1 → 4` quy đổi thành **Điểm Khởi Đầu** là `+7 / +5 / +3 / +2`.
- **Chặng 2 — Chung kết Checkmate (từ Ván 3):** Thang điểm `7 – 5 – 3 – 2`, cộng dồn với Điểm Khởi Đầu.
- **Điều kiện Vô địch (Checkmate `18đ`):**
  1. Đạt tổng từ `18 điểm` trở lên để mở khóa trạng thái **Checkmate** (ván chạm mốc `18đ` không tính vô địch ngay).
  2. Khi đã ở trạng thái Checkmate, giành **Top 1** ở bất kỳ ván tiếp theo nào để **Vô địch** ngay lập tức.
- **Xét hạng khi bằng điểm (Tie-breaker):**
  1. Số lần giành Top 1 nhiều hơn.
  2. Thứ hạng cao hơn ở ván đấu gần nhất.
  3. Số lần giành Top 2 nhiều hơn.

### Khu vực Ban Tổ Chức (ẩn sau xác thực)
- Kết nối đồng bộ realtime qua **Firebase RTDB** hoặc **Local BroadcastChannel** (`src/services/tournamentService.js`), hỗ trợ bấm `Escape` để đóng modal hoặc ngăn kéo.
- **Ngôn ngữ thiết kế iOS / macOS Frosted Glass:**
  - Kính mờ độ bão hòa cao (`backdrop-filter: blur(40px) saturate(210%) brightness(1.06)`) kết hợp viền sáng mảnh trên đỉnh (`::before`) trên nền Ngọc Bích × Vàng Kim.
  - Thanh tiêu đề thống nhất 3 cột (`.lb-drawer-header` / `.lb-modal-bar`) với cụm đèn giao thông macOS (`.lb-mac-lights`, chấm đỏ đóng được cửa sổ) bên trái và nút đóng tròn iOS (`.lb-ios-close-btn`) bên phải.
  - Thanh tab và công tắc dạng Apple Segmented Control lõm sâu (`.lb-drawer-tabs`, `.lb-drawer-seg`), ô nhập liệu lõm (`.lb-drawer-input`, `.lb-drawer-select`), huy hiệu số ván/số thứ tự dạng squircle iOS (`.lb-drawer-no`), và ô Control Center có vòng tròn icon phát sáng (`.lb-drawer-tile-icon`).
- **Admin Login Modal (`.lb-modal-card`):** Hỗ trợ mật khẩu Firebase Auth hoặc mã PIN Local Demo (mặc định `2026`).
- **BTC Slide-over Drawer (`.lb-drawer` — 3 tab):**
  - *Điểm:* Chuyển trạng thái hiển thị Chặng 1 ↔ Chặng 2, bấm chọn nhanh Top 1 → Top 4 trên dải bục podium `.lb-podium-strip`, sửa hoặc xóa ván đã nhập.
  - *Đội:* Chỉnh sửa tên đội, 2 tuyển thủ và chọn Linh Thú (`Choncc`, `Pengu`, `Poro`, `Ao Shin`); tự đồng bộ tên tuyển thủ sang danh sách Vòng quay mà giữ nguyên `spinLeft`.
  - *Hệ thống:* Xuất/Nhập file sao lưu `.json` qua 2 ô Control Center, reset riêng điểm & ván đấu, đăng xuất BTC.

---

## 8. Tài liệu & Mã nguồn liên quan

- Quy tắc khóa cuộn & tài sản riêng: [.agents/rules/leaderboard-no-scroll.md](.agents/rules/leaderboard-no-scroll.md)
- Giao diện & điều khiển bảng điểm: [src/pages/Leaderboard.jsx](src/pages/Leaderboard.jsx)
- Hệ thống style bảng điểm: [src/components/leaderboard/leaderboard.css](src/components/leaderboard/leaderboard.css)
- Logic tính điểm & Checkmate: [src/utils/scoring.js](src/utils/scoring.js)
- Dữ liệu mặc định 4 đội & Tứ Linh: [src/data/mockData.js](src/data/mockData.js)
- Dịch vụ đồng bộ & xác thực BTC: [src/services/tournamentService.js](src/services/tournamentService.js)
- Bộ ảnh đồ họa bảng điểm: `public/landing/img/leaderboard/`
