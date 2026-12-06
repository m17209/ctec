#!/usr/bin/env node
/* ============================================================================
 * Tạo workspace/assets/radio-achieve/playlist.json từ các file âm thanh trong thư mục.
 * Chạy lại mỗi khi thêm / xoá / đổi tên bài:   node tools/build-radio-playlist.js
 * (Trang tĩnh không thể tự liệt kê thư mục, nên Radio đọc danh sách từ playlist.json.)
 * ========================================================================== */
const fs = require('fs');
const path = require('path');

const DIR = path.resolve(__dirname, '..', 'workspace', 'assets', 'radio-achieve');
const AUDIO_RE = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i;

function walk(dir, base = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const rel = base ? `${base}/${d.name}` : d.name;
    if (d.isDirectory()) return walk(path.join(dir, d.name), rel);
    return AUDIO_RE.test(d.name) ? [rel] : [];
  });
}

if (!fs.existsSync(DIR)) { console.error('Không thấy thư mục:', DIR); process.exit(1); }
const files = walk(DIR).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
fs.writeFileSync(path.join(DIR, 'playlist.json'), JSON.stringify({ files }, null, 2) + '\n');
console.log(`Đã ghi playlist.json với ${files.length} file.`);
