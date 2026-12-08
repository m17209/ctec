#!/usr/bin/env sh
# Build lại workshop/wish-tree/wish-tree-tw.css (chạy từ thư mục gốc của repo).
# Cần Node.js. Chạy lại mỗi khi thêm / đổi class Tailwind trong wish-tree/index.html hoặc wish-tree-app.js.
set -e
TMP="$(mktemp -d)"
printf '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' > "$TMP/in.css"
npx --yes tailwindcss@3.4.17 \
  -c tools/tailwind.wish-tree.config.js \
  -i "$TMP/in.css" \
  -o workshop/wish-tree/wish-tree-tw.css \
  --minify
rm -rf "$TMP"
echo "Đã build workshop/wish-tree/wish-tree-tw.css"
