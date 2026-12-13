/* Cấu hình Tailwind (v3.4.17) dùng chung cho toàn dự án → build ra workspace/assets/ctec-tw.css
 * Quét mọi .html và .js của Portal, Workspace, Workshop, Setting (không quét tools/).
 * Giữ nguyên cấu hình trước đây nằm trong từng trang (tailwind.config của bản CDN):
 * darkMode theo class `html.dark` và bộ font Inter / Cormorant Garamond (+ JetBrains Mono cho font-mono).
 * Lưu ý: Tailwind chỉ thấy class viết NGUYÊN VĂN trong file; đừng ghép tên class bằng chuỗi (vd. `bg-${color}-50`),
 * hoặc thêm class đó vào `safelist` bên dưới. */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './portal-app.js',
    './setting/**/*.{html,js}',
    './workshop/**/*.{html,js}',
    './workspace/**/*.{html,js}'
  ],
  safelist: [],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', '"Times New Roman"', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace']
      }
    }
  }
};
