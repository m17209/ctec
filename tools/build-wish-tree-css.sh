#!/usr/bin/env sh
# Build lại workspace/assets/ctec-tw.css (chạy từ thư mục gốc của repo).
# Cần Node.js. Chạy lại mỗi khi thêm / đổi class Tailwind trong bất kỳ .html / .js nào của dự án.
# (workshop/wish-tree/wish-tree-tw.css vẫn build riêng bằng tools/build-wish-tree-css.sh)
set -e
TMP="$(mktemp -d)"
printf '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' > "$TMP/in.css"
npx --yes tailwindcss@3.4.17 \
  -c tools/tailwind.ctec.config.js \
  -i "$TMP/in.css" \
  -o workspace/assets/ctec-tw.css \
  --minify
rm -rf "$TMP"
echo "Đã build workspace/assets/ctec-tw.css"
