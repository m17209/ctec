# CTEC Design System & Starter Guide (Dùng để tạo trang mới tiết kiệm token)

Khi bạn muốn tạo một trang mới cho website CTEC mà **không cần gửi toàn bộ source code lên AI**, chỉ cần gửi **file này** kèm **`page-template.html`** (hoặc mô tả ngắn) là AI có thể tạo ra trang mới tương thích 100% với hệ thống hiện tại.

---

## 1. Quy chuẩn Thương hiệu (Neo-Brutalism + Squircle)
- **Thẩm mỹ**: Neo-Brutalism kết hợp **vát góc Squircle** (`corner-shape: squircle` + fallback `clip-path` trong `workspace/assets/squircle.css`).
- **Viền & Bóng đổ cứng**:
  - Light Mode: viền `2.5px solid #000000`, bóng `4px 4px 0 #000000`.
  - Dark Mode: viền card `2.5px solid #8ECAE6`, bóng `4px 4px 0 #FFB703` (hoặc `#000000` cho nút nhỏ).
- **Logo**: `workspace/assets/CTEC.svg` (luôn nằm trong khung lót `#FAF9F6` viền đen `2px`, kích thước tối thiểu `48×48px` cho avatar/hero hoặc `34–38px` trong header).
- **Font chữ (100% Sans-serif)**:
  - Tiêu đề (`h1`, `h2`, `.font-display`, nút chính): `Space Grotesk` (Bold 700).
  - Nội dung & bảng biểu (`body`, `p`, `input`, `h3`): `Inter` (Regular/SemiBold/Bold).
  - Code / số liệu / tag kỹ thuật: `JetBrains Mono`.

---

## 2. Quy tắc màu sắc 60% – 30% – 10% (`workspace/assets/tokens.css`)
| Tỷ lệ | Vai trò | Light Mode | Dark Mode (`html.dark`) |
|---|---|---|---|
| **60%** | Nền chính (`--color-bg`) | `#FAF9F6` (Off-White) | `#023047` (Prussian Navy) |
| **60%** | Bề mặt Card (`--color-surface`) | `#FFFFFF` / `#E2F1F9` | `#002060` (Deep Royal) / `#000000` |
| **30%** | Chữ chính (`--color-text`) | `#023047` (Prussian Navy) | `#FAF9F6` (Off-White) |
| **30%** | Chữ phụ (`--color-text-muted`) | `#002060` (Deep Royal) | `#8ECAE6` (Sky Cyan) |
| **30%** | Màu thương hiệu | `#8ECAE6` (Sky), `#219EBC` (Teal), `#FFB703` (Gold) | `#8ECAE6`, `#219EBC`, `#FFB703` |
| **10%** | Điểm nhấn / CTA (`--color-accent`) | `#FB8500` (Vibrant Orange, chữ `#000000`) | `#FB8500` / `#FFC71F` (chữ `#000000`) |

**Màu Badge trạng thái (luôn dùng chữ `#000000` trên nền pastel để đạt WCAG AA ở cả Light & Dark):**
- Mở / Thành công: `#96EABC` (Mint)
- Nổi bật / Lưu ý: `#F1E3B8` (Sand)
- Hạn chót / Lỗi: `#EEA8AD` (Coral)
- Chuyên mục / Info: `#A5DFFE` (Sky)

---

## 3. Các Class CSS dùng sẵn (không cần viết lại)
- **Góc Squircle + Viền Neo-Brutalism**: Gắn một trong các class `.ctec-module-card` (kèm `.is-sky`, `.is-amber`, `.is-emerald`, `.is-violet`, `.is-indigo`, `.is-slate`), `.ctec-banner`, `.ctec-setting-card`, `.portal-card`.
- **Nút bấm Neo-Brutalism**: `.nb-btn` kết hợp `.nb-btn-accent` (`#FB8500`), `.nb-btn-gold` (`#FFB703`), hoặc `.nb-btn-sky` (`#8ECAE6`).
- **Lưới Responsive**: Dùng Tailwind class `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6` trong container `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`.

---

## 4. API JS có sẵn từ `window.CTEC` (`workspace/assets/ctec-core.js`)
- `CTEC.getSavedLang()` → trả về `'vi'` hoặc `'en'`.
- `CTEC.getSavedTheme()` → trả về `'light'` hoặc `'dark'`.
- Sự kiện khi người dùng đổi ngôn ngữ/giao diện trên header hoặc trang Cài đặt:
  - `window.addEventListener('ctec:langchange', (e) => { /* e.detail.lang */ })`
  - `window.addEventListener('ctec:themechange', (e) => { /* e.detail.theme */ })`
- `CTEC.fetchWorkerJson('/api/events')` → gọi API từ Cloudflare Worker (`roster`, `fund`, `events`, `wish-tree`, `radio`).
- `CTEC.confirmDialog({ title, message, confirmText, cancelText })` → hộp thoại xác nhận chuẩn hệ thống.

---

## 5. Checklist 3 bước khi thêm trang mới
1. Tạo thư mục mới (vd. `workshop/quiz/` hoặc `workspace/projects/`), copy 3 file trong `starter-kit/` (`page-template.html` → `index.html`, `page-app.css`, `page-app.js`).
2. Kiểm tra đường dẫn tương đối (`../` nếu ở cấp 1, `../../` nếu ở cấp 2 như `workshop/quiz/`).
3. Giữ nguyên thứ tự nạp CSS: `tokens.css` → `ctec-core.css` → `page-app.css` → `squircle.css` → `ctec-tw.css`.

## 6. Quy tắc Điều hướng & Header (Toàn web)
- **Logo CTEC (`#homeLink`)**: Luôn dẫn về **Portal** (`./index.html`, `../index.html`, hoặc `../../index.html` tùy độ sâu thư mục).
- **Nút Back (`.ctec-back-btn`)**: Luôn dẫn về **trang cha bao hàm trực tiếp trang đó** (ví dụ: Wish Tree / Radio → Workshop; Roster / Fund / Schedule / Admin → Workspace; Workshop / Workspace / Setting → Portal).
- **Banner Header**: Chỉ giữ nút bánh răng dẫn tới `setting/index.html`, **không** đặt nút chuyển nhanh Sáng/Tối hay VI/EN trên banner.
