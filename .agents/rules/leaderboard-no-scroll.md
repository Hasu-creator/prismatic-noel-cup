# Quy tắc Bảng Điểm `/bang-diem` — Khóa Không Scroll & Tài Sản Riêng

- **Phạm vi áp dụng:** Trang Bảng Điểm (`src/pages/Leaderboard.jsx` và `src/components/leaderboard/leaderboard.css`).
- **Bắt buộc KHÔNG ĐƯỢC SCROLL trang chính:**
  - Toàn bộ sân khấu bảng điểm (thanh trên, Hero, bảng xếp hạng 4 đội, thanh chú giải và footer) phải nằm trọn trong đúng 1 khung nhìn `100dvh` (`height: 100dvh; max-height: 100dvh; overflow: hidden; overscroll-behavior: none;`).
  - Khi mount `Leaderboard`, gắn class `lb-no-scroll` lên `document.documentElement` và `document.body` để khóa cuộn toàn trang, và gỡ bỏ sạch sẽ khi unmount sang route khác.
  - Mọi kích thước theo chiều dọc (padding, khoảng cách hàng, font chữ, huy hiệu linh thú, chip điểm) phải dùng `clamp(...vh)` co giãn linh hoạt để không bị tràn hay cắt chữ trên cả màn hình laptop thấp (`1366×768`, `1080p` scaling 125%–150%) lẫn màn hình TV/Desktop.
  - Chỉ cho phép cuộn nội bộ bên trong ngăn kéo Ban Tổ Chức (BTC Drawer) hoặc modal khi nội dung dài.
- **Tài sản hình ảnh riêng biệt:** Không tái sử dụng các hình Poro của trang landing (`ch-poro1.webp`, `ch-poro2.webp`, `ch-poro3.webp`, `cta-poro.webp`) trên `/bang-diem`; sử dụng bộ linh thú / chibi TFT Cổ Phong riêng trong `public/landing/img/leaderboard/`.
