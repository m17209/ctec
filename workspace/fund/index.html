<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CTEC Workspace - Fund Management</title>
  <script>
    tailwind = window.tailwind || {};
    tailwind.config = {
      darkMode: 'class',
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
    (function () {
      const m = document.cookie.match(/(?:^|;\s*)ctec_theme=(dark|light)(?:;|$)/);
      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      if ((m && m[1] === 'dark') || (!m && prefersDark)) {
        document.documentElement.classList.add('dark');
      }
      const l = document.cookie.match(/(?:^|;\s*)ctec_lang=(vi|en)(?:;|$)/);
      document.documentElement.lang = l ? l[1] : 'vi';
    })();
  </script>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css" rel="stylesheet">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/tokens.css" />
  <link rel="stylesheet" href="../assets/ctec-core.css">
  <style>
    /* Nền trang lấy từ ctec-core.css (--page-bg → --color-bg: #FAF8EE ở Light, #141218 ở Dark).
       Không đặt background-color !important ở đây để không đè lên nền chung. */
    body {
      color: var(--color-text);
    }

    /* Card surface đồng bộ Light & Dark mode */
    .ctec-surface-card {
      background-color: #ffffff !important;
      border-color: #e2e8f0 !important;
    }
    html.dark .ctec-surface-card {
      background-color: #131b2e !important;
      border-color: #1e293b !important;
    }

    /* Dòng chữ "THÔNG TIN CHUYỂN KHOẢN" màu xanh đậm ở Light mode */
    html:not(.dark) #transferSubtitleText {
      color: #1e3a8a !important;
    }

    /* Sub-surface (ô thông tin STK, input tìm kiếm, dropdown trigger) */
    .ctec-sub-surface {
      background-color: #f8fafc !important;
      border-color: #e2e8f0 !important;
    }
    html.dark .ctec-sub-surface {
      background-color: #1a2336 !important;
      border-color: #2c384e !important;
    }
    html.dark .wheel-trigger {
      background-color: #1a2336 !important;
      border-color: #2c384e !important;
      color: #f1f5f9 !important;
    }

    /* Thẻ thống kê - Light mode */
    #statCardTotal {
      background-color: #eef2ff !important;
      border-color: #c7d2fe !important;
    }
    #statCardPaid {
      background-color: #ecfdf5 !important;
      border-color: #a7f3d0 !important;
    }
    #statCardRate {
      background-color: #f0f9ff !important;
      border-color: #bae6fd !important;
    }
    #statCardUnpaid {
      background-color: #fffbeb !important;
      border-color: #fde68a !important;
    }

    /* Màu số liệu đậm ở 4 thẻ thống kê trong Light mode */
    html:not(.dark) #totalCount {
      color: #3730a3 !important;
    }
    html:not(.dark) #cntPaid {
      color: #047857 !important;
    }
    html:not(.dark) #completionRate {
      color: #0369a1 !important;
    }
    html:not(.dark) #cntUnpaid {
      color: #b45309 !important;
    }

    /* Thẻ thống kê - Dark mode (giữ nguyên) */
    html.dark #statCardTotal {
      background-color: #1d2247 !important;
      border-color: #373e75 !important;
    }
    html.dark #statCardPaid {
      background-color: #103235 !important;
      border-color: #1d5c5c !important;
    }
    html.dark #statCardRate {
      background-color: #122c44 !important;
      border-color: #1e4b73 !important;
    }
    html.dark #statCardUnpaid {
      background-color: #38291d !important;
      border-color: #6b4c28 !important;
    }

    /* Nhãn CẢ KỲ trên thẻ thống kê - Dark mode (giữ nguyên) */
    html.dark #selectedPeriodLabel1 {
      background-color: rgba(16, 185, 129, 0.16) !important;
      color: #34d399 !important;
      border-color: rgba(52, 211, 153, 0.35) !important;
    }
    html.dark #selectedPeriodLabel2 {
      background-color: rgba(245, 158, 11, 0.16) !important;
      color: #fbbf24 !important;
      border-color: rgba(251, 191, 36, 0.35) !important;
    }
    html.dark #selectedPeriodLabel3 {
      background-color: rgba(56, 189, 248, 0.16) !important;
      color: #38bdf8 !important;
      border-color: rgba(56, 189, 248, 0.35) !important;
    }

    /* Tag trạng thái (Đã đóng / Chưa đóng / Nợ quỹ) ở Light mode giống ảnh 2 */
    html:not(.dark) .fund-badge-paid {
      background-color: #ecfdf5 !important;
      color: #047857 !important;
      border-color: #a7f3d0 !important;
    }
    html:not(.dark) .fund-badge-unpaid {
      background-color: #fffbeb !important;
      color: #92400e !important;
      border-color: #fde68a !important;
    }
    html:not(.dark) .fund-badge-debt {
      background-color: #fff1f2 !important;
      color: #be123c !important;
      border-color: #fecdd3 !important;
    }

    /* Bảng dữ liệu - Light mode: Header xanh đen đậm chữ trắng, thân bảng nền trắng */
    html:not(.dark) #fundTable,
    html:not(.dark) #fundTable tbody {
      background-color: #ffffff !important;
    }
    html:not(.dark) #fundTable thead tr,
    html:not(.dark) #fundTable thead th {
      background-color: #111827 !important;
      color: #ffffff !important;
      border-color: #1e293b !important;
    }
    html:not(.dark) #fundTable tbody tr {
      background-color: #ffffff !important;
      border-bottom: 1px solid #f1f5f9 !important;
    }
    html:not(.dark) #fundTable tbody tr:hover {
      background-color: #f8fafc !important;
    }
    html:not(.dark) #fundTable tbody td {
      background-color: transparent !important;
      border-color: #f1f5f9 !important;
      color: #0f172a !important;
    }
    html:not(.dark) #fundTable tbody td:first-child {
      color: #94a3b8 !important;
    }
    html:not(.dark) #fundTable tbody td.sticky-name-col {
      background-color: #ffffff !important;
      color: #0f172a !important;
      border-right: 1px solid #e2e8f0 !important;
    }
    html:not(.dark) #fundTable tbody tr:hover td.sticky-name-col {
      background-color: #f8fafc !important;
    }

    /* Bảng dữ liệu - Dark mode (giữ nguyên) */
    html.dark #fundTable thead tr {
      background-color: #111827 !important;
      color: #ffffff !important;
      border-bottom-color: #1e293b !important;
    }
    html.dark #fundTable thead th {
      background-color: #111827 !important;
      color: #ffffff !important;
      border-color: #1e293b !important;
    }
    html.dark #fundTable tbody tr {
      background-color: #131b2e;
      border-color: #1e293b !important;
    }
    html.dark #fundTable tbody tr:hover {
      background-color: #1a243b !important;
    }
    html.dark #fundTable tbody td.sticky-name-col {
      background-color: #131b2e !important;
    }
    html.dark #fundTable tbody tr:hover td.sticky-name-col {
      background-color: #1a243b !important;
    }

    .qr-render-box {
      width: 100%;
      max-width: 156px;
      aspect-ratio: 1 / 1;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .qr-render-box img,
    .qr-render-box svg,
    .qr-render-box canvas {
      width: 100% !important;
      height: 100% !important;
      max-width: 100% !important;
      max-height: 100% !important;
      object-fit: contain;
      border-radius: 0.5rem;
      display: block;
    }

    /* ===== Dạng thẻ trên điện thoại (< 768px) ===== */
    .fund-view-toggle {
      display: flex;
      gap: 4px;
      padding: 4px;
      margin-bottom: 0.75rem;
      border-radius: 8px;
      border: 1px solid #DDD6C5;
      background: #EDE6F5;
    }
    .fund-view-btn {
      flex: 1 1 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.45rem;
      min-height: 40px;
      border-radius: 6px;
      border: 0;
      background: transparent;
      color: #5B3E7A;
      font-family: inherit;
      font-size: 0.8125rem;
      font-weight: 700;
      cursor: pointer;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .fund-view-btn.is-active {
      background: #5B3E7A;
      color: #ffffff;
    }
    .fund-view-btn:focus-visible {
      outline: 2px solid #5B3E7A;
      outline-offset: 2px;
    }
    html.dark .fund-view-toggle { background: #1e293b; border-color: #334155; }
    html.dark .fund-view-btn { color: #cbd5e1; }
    html.dark .fund-view-btn.is-active { background: #5B3E7A; color: #ffffff; }
    html.dark .fund-view-btn:focus-visible { outline-color: #c4b5fd; }

    .fund-legend {
      flex-wrap: wrap;
      align-items: center;
      gap: 0.4rem 0.5rem;
      margin-bottom: 0.75rem;
    }
    .fund-legend.hidden { display: none; }
    .fund-legend-item {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.2rem 0.55rem;
      border-radius: 6px;
      border: 1px solid transparent;
      font-size: 0.6875rem;
      font-weight: 700;
    }
    .fund-legend-item i { font-size: 0.625rem; }

    .fund-cards { display: none; }
    .fund-card {
      padding: 0.875rem;
      border-radius: 10px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
    }
    html.dark .fund-card { background: #131b2e; border-color: #1e293b; box-shadow: none; }

    .fund-card-head { display: flex; align-items: flex-start; gap: 0.625rem; }
    .fund-card-no {
      flex: 0 0 auto;
      width: 2rem;
      height: 2rem;
      display: grid;
      place-items: center;
      border-radius: 50%;
      background: #EDE6F5;
      color: #5B3E7A;
      font-size: 0.75rem;
      font-weight: 700;
    }
    html.dark .fund-card-no { background: #2a2140; color: #cdb9e8; }
    .fund-card-main { min-width: 0; flex: 1 1 auto; }
    .fund-card-name {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      line-height: 1.35;
      color: #1e293b;
      overflow-wrap: anywhere;
    }
    html.dark .fund-card-name { color: #f1f5f9; }
    .fund-card-depts { display: flex; flex-wrap: wrap; gap: 0.375rem; margin-top: 0.375rem; }

    .fund-month-grid {
      list-style: none;
      margin: 0.75rem 0 0;
      padding: 0;
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
    }
    .fund-month {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 46px;
      padding: 5px 2px;
      border-radius: 6px;
      border: 1px solid transparent;
      text-align: center;
      line-height: 1;
    }
    .fund-month-name { font-size: 0.625rem; font-weight: 700; white-space: nowrap; }
    .fund-month-ico { font-size: 0.75rem; }
    .fund-sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }

    /* xanh = đã đóng · vàng = chưa đóng · đỏ = nợ quỹ */
    .fund-month.is-paid, .fund-legend-item.is-paid { background: #dcfce7; border-color: #86efac; color: #166534; }
    .fund-month.is-unpaid, .fund-legend-item.is-unpaid { background: #fef9c3; border-color: #fde047; color: #854d0e; }
    .fund-month.is-debt, .fund-legend-item.is-debt { background: #fee2e2; border-color: #fca5a5; color: #991b1b; }
    html.dark .fund-month.is-paid, html.dark .fund-legend-item.is-paid { background: rgba(16, 185, 129, 0.16); border-color: rgba(16, 185, 129, 0.4); color: #6ee7b7; }
    html.dark .fund-month.is-unpaid, html.dark .fund-legend-item.is-unpaid { background: rgba(245, 158, 11, 0.16); border-color: rgba(245, 158, 11, 0.4); color: #fcd34d; }
    html.dark .fund-month.is-debt, html.dark .fund-legend-item.is-debt { background: rgba(239, 68, 68, 0.16); border-color: rgba(239, 68, 68, 0.4); color: #fca5a5; }

    /* Đang xem một tháng cụ thể: làm nổi ô của tháng đó */
    .fund-month-grid.has-selected .fund-month:not(.is-selected) { opacity: 0.5; }
    .fund-month.is-selected { box-shadow: 0 0 0 2px #5B3E7A; }
    html.dark .fund-month.is-selected { box-shadow: 0 0 0 2px #c4b5fd; }

    .fund-card-note {
      display: flex;
      gap: 0.4rem;
      margin: 0.625rem 0 0;
      padding: 0.5rem 0.625rem;
      border-radius: 6px;
      border: 1px solid #DDD6C5;
      background: #FAF8EE;
      color: #5b5368;
      font-size: 0.75rem;
      line-height: 1.45;
    }
    .fund-card-note i { margin-top: 0.15rem; color: #5B3E7A; }
    .fund-card-note span { min-width: 0; overflow-wrap: anywhere; }
    html.dark .fund-card-note { background: #1b2236; border-color: #334155; color: #94a3b8; }
    html.dark .fund-card-note i { color: #cdb9e8; }

    @media (max-width: 767.98px) {
      #fundSurface[data-view="cards"] {
        background-color: transparent !important;
        border-color: transparent !important;
        box-shadow: none;
        overflow: visible;
      }
      #fundSurface[data-view="cards"] #fundTableWrap { display: none; }
      #fundSurface[data-view="cards"] .fund-cards {
        display: flex;
        flex-direction: column;
        gap: 0.625rem;
      }
    }
  </style>
</head>
<body class="min-h-screen flex flex-col">
  <header class="ctec-header shadow-md">
    <div class="ctec-header-inner max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
      <div class="ctec-header-left">
        <nav class="ctec-crumbs" aria-label="Breadcrumb">
          <a href="../../index.html" class="ctec-home-link" data-ctec-nav="home" title="Quay lại trang chủ" aria-label="Quay lại trang chủ">
            <i class="fa-solid fa-arrow-left" aria-hidden="true"></i><span class="ctec-home-label">Trang chủ</span>
          </a>
          <span class="ctec-crumb-sep" aria-hidden="true">›</span>
          <a href="../index.html" class="ctec-crumb" data-ctec-nav="workspace" title="Về Workspace">Workspace</a>
        </nav>
        <a id="homeLink" href="../index.html" class="ctec-brand-tab" title="Về trang chủ CTEC" aria-label="CTEC Workspace - Fund Management">
          <span class="ctec-brand-logo">
            <img src="../assets/logoctec-192.png?v=2" alt="Logo CTEC" class="w-full h-full object-contain" loading="lazy">
          </span>
          <span class="ctec-brand-text-wrap">
            <span class="ctec-brand-title text-sm sm:text-base font-bold tracking-tight text-white leading-tight">CTEC Workspace</span>
            <span class="text-[10px] font-medium text-emerald-300 tracking-wide leading-tight">Fund Management</span>
          </span>
        </a>
      </div>

      <div class="ctec-nav-group flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button id="reloadBtn" type="button" onclick="refreshAllData()" class="ctec-nav-btn px-2.5 sm:px-3 py-1.5 bg-slate-800/90 hover:bg-slate-700 disabled:opacity-60 disabled:cursor-not-allowed text-slate-200 hover:text-white text-xs font-semibold rounded-lg border border-slate-700/80 shadow-sm transition flex items-center gap-1.5 cursor-pointer" data-i18n-title="syncTitle">
          <i id="reloadIcon" class="fa-solid fa-rotate-right text-[11px]"></i>
          <span class="ctec-btn-label-full" data-i18n="refreshFull">Làm mới dữ liệu</span>
          <span class="ctec-btn-label-short" data-i18n="refreshShort">ĐỒNG BỘ</span>
        </button>
        <a href="../../setting/index.html" class="ctec-settings-link" title="Cài đặt / Settings" aria-label="Cài đặt / Settings">
          <i class="fa-solid fa-gear"></i>
        </a>
      </div>
    </div>
  </header>

  <div class="ctec-page-shell flex-grow">
    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-8 pb-8">
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8 items-stretch">
        <!-- Thẻ Thông tin chuyển khoản -->
        <div class="ctec-surface-card p-4 sm:p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3">
          <div class="text-xs font-bold uppercase tracking-wider text-blue-900 dark:text-slate-100 flex items-center gap-2">
            <span class="w-6 h-6 rounded-md bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-500/30 inline-flex items-center justify-center text-[11px] shrink-0">
              <i class="fa-solid fa-building-columns"></i>
            </span>
            <span id="transferSubtitleText" data-i18n="transferSubtitle">Thông tin chuyển khoản</span>
          </div>

          <div class="flex flex-col min-[400px]:flex-row items-center min-[400px]:items-stretch justify-between gap-3.5 sm:gap-4 flex-1">
            <div class="flex flex-col items-center justify-between w-full min-[400px]:flex-1 min-w-0 gap-2.5">
              <p class="text-[11px] font-semibold text-amber-600 dark:text-amber-400 text-center leading-snug max-w-[210px]" data-i18n="transferDeptNote">
                Lưu ý: thêm tên ban vào nội dung chuyển khoản!
              </p>

              <div class="flex flex-col items-center justify-center w-full min-w-0 my-auto">
                <div id="qrContainer2" class="qr-render-box rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-1"></div>
                <div class="mt-2 px-3 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-500/35 text-[11px] font-bold text-indigo-600 dark:text-indigo-300 tracking-wide text-center whitespace-nowrap" data-i18n="qr2AmountNote">
                  10 000 VND
                </div>
              </div>
            </div>

            <div class="w-full min-[400px]:w-40 sm:w-44 shrink-0 flex flex-col justify-between gap-2 text-sm">
              <div class="ctec-sub-surface p-2.5 rounded-lg border">
                <div class="flex items-center justify-between gap-1">
                  <span class="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400" data-i18n="accountNumberLabel">Số tài khoản</span>
                  <button type="button" onclick="copyBankAccountNumber()" id="copyStkBtn"
                          class="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          data-i18n-title="copyStkTitle">
                    <i id="copyStkIcon" class="fa-regular fa-copy"></i>
                    <span id="copyStkText" data-i18n="copyStkLabel">Sao chép</span>
                  </button>
                </div>
                <div id="bankAccountNumber" class="font-bold text-slate-900 dark:text-white mt-0.5 min-h-[18px] text-xs sm:text-sm break-words select-all"></div>
              </div>
              <div class="ctec-sub-surface p-2.5 rounded-lg border">
                <div class="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400" data-i18n="accountNameLabel">Tên tài khoản</div>
                <div id="bankAccountName" class="font-bold text-slate-900 dark:text-white mt-0.5 min-h-[18px] text-xs sm:text-sm break-words select-all"></div>
              </div>
              <div class="ctec-sub-surface p-2.5 rounded-lg border">
                <div class="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400" data-i18n="bankNameLabel">Ngân hàng</div>
                <div id="bankName" class="font-bold text-slate-900 dark:text-white mt-0.5 min-h-[18px] text-xs sm:text-sm break-words select-all"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-4">
          <div id="statCardTotal" class="flex-1 bg-indigo-50 border border-indigo-200 p-5 rounded-xl flex flex-col justify-between">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300" data-i18n="statTotalLabel">Tổng người đóng góp</span>
              <span class="w-7 h-7 rounded-lg bg-indigo-100/80 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30 inline-flex items-center justify-center text-xs shrink-0">
                <i class="fa-solid fa-users"></i>
              </span>
            </div>
            <div class="ctec-num text-2xl font-extrabold text-indigo-800 dark:text-white mt-3 leading-none" id="totalCount">0</div>
          </div>

          <div id="statCardPaid" class="flex-1 bg-emerald-50 border border-emerald-200 p-5 rounded-xl flex flex-col justify-between">
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase" data-i18n="statPaidLabel">ĐÃ ĐÓNG</span>
              <span id="selectedPeriodLabel1" class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100/80 text-emerald-700 border border-emerald-200/80 shrink-0 leading-tight">CẢ KỲ</span>
            </div>
            <div class="ctec-num text-2xl font-extrabold text-emerald-700 dark:text-white mt-3 leading-none" id="cntPaid">0</div>
          </div>
        </div>

        <div class="flex flex-col gap-4">
          <div id="statCardRate" class="flex-1 bg-sky-50 border border-sky-200 p-5 rounded-xl flex flex-col justify-between">
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase" data-i18n="statRateLabel">Tỷ lệ hoàn thành</span>
              <span id="selectedPeriodLabel3" class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-100/80 text-sky-700 border border-sky-200/80 shrink-0 leading-tight">CẢ KỲ</span>
            </div>
            <div class="ctec-num text-2xl font-extrabold text-sky-700 dark:text-white mt-3 leading-none" id="completionRate">0%</div>
          </div>

          <div id="statCardUnpaid" class="flex-1 bg-amber-50 border border-amber-200 p-5 rounded-xl flex flex-col justify-between">
            <div class="flex items-start justify-between gap-2">
              <span class="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase" data-i18n="statUnpaidLabel">Chưa đóng / Quá hạn</span>
              <span id="selectedPeriodLabel2" class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-100/80 text-amber-700 border border-amber-200/80 shrink-0 leading-tight">CẢ KỲ</span>
            </div>
            <div class="ctec-num text-2xl font-extrabold text-amber-700 dark:text-white mt-3 leading-none" id="cntUnpaid">0</div>
          </div>
        </div>
      </div>

      <!-- Thanh tìm kiếm, lọc ban (Filter Chips), kỳ thu (<select>) và trạng thái -->
      <div class="ctec-surface-card p-4 rounded-xl shadow-sm border mb-6 flex flex-col gap-3">
        <div class="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3">
        <div class="relative w-full lg:w-80 shrink-0">
          <i class="fa-solid fa-magnifying-glass absolute left-3.5 top-3 text-slate-400 text-sm"></i>
          <input type="text" id="searchInput" oninput="renderTable()" data-i18n-placeholder="searchPlaceholder" placeholder="Tìm theo tên thành viên..." class="ctec-sub-surface w-full pl-10 pr-4 py-2 border rounded-lg text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition">
        </div>

          <div class="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto lg:justify-end">
            <div class="flex items-center gap-2">
              <label for="monthSelect" class="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase"><i class="fa-regular fa-calendar-check"></i> <span data-i18n="filterPeriodLabel">Kỳ thu:</span></label>
              <select id="monthSelect" class="ctec-select">
                <option value="ALL" selected>CẢ KỲ</option>
                <option value="0">T10/26</option><option value="1">T11/26</option>
                <option value="2">T12/26</option><option value="3">T1/27</option>
                <option value="4">T2/27</option><option value="5">T3/27</option>
                <option value="6">T4/27</option><option value="7">T5/27</option>
              </select>
            </div>

          <div class="flex items-center gap-2">
            <span class="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase"><i class="fa-solid fa-circle-check"></i> <span data-i18n="filterStatusLabel">Trạng thái:</span></span>
            <div class="wheel-picker-wrap" id="statusWheelPicker">
              <button type="button" class="wheel-trigger min-w-[125px]" onclick="CTEC.toggleWheel('statusWheelPicker', event)">
                <span id="statusWheelLabel">Tất cả trạng thái</span>
                <i class="fa-solid fa-chevron-down text-[10px] text-slate-500 dark:text-slate-400"></i>
              </button>
              <div class="wheel-popover" onclick="event.stopPropagation()">
                <div class="wheel-drum-viewport">
                  <div class="wheel-center-highlight"></div>
                  <div class="wheel-drum-list" id="statusDrumList"></div>
                </div>
                <div class="wheel-footer">
                  <span data-i18n="wheelHint">Kéo hoặc cuộn</span>
                  <button type="button" class="wheel-confirm-btn" onclick="CTEC.closeAllWheels()" data-i18n="wheelDone">Xong</button>
                </div>
              </div>
            </div>
            <select id="statusSelect" class="hidden">
              <option value="ALL" selected>ALL</option>
              <option value="PAID">PAID</option>
              <option value="UNPAID">UNPAID</option>
              <option value="DEBT">DEBT</option>
            </select>
          </div>
          </div>
        </div>

        <div class="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <span class="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase shrink-0"><i class="fa-solid fa-filter"></i> <span data-i18n="filterDeptLabel">Ban:</span></span>
          <div id="deptChips" class="w-full sm:flex-1"></div>
        </div>
      </div>

      <!-- Chuyển Dạng thẻ | Dạng bảng (chỉ trên màn hình < 768px; mặc định Dạng thẻ) -->
      <div id="fundViewToggle" class="fund-view-toggle md:hidden" role="group" aria-label="Chế độ hiển thị">
        <button type="button" class="fund-view-btn is-active" data-view="cards" aria-pressed="true">
          <i class="fa-solid fa-table-cells-large" aria-hidden="true"></i>
          <span data-i18n="viewCards">Dạng thẻ</span>
        </button>
        <button type="button" class="fund-view-btn" data-view="table" aria-pressed="false">
          <i class="fa-solid fa-table" aria-hidden="true"></i>
          <span data-i18n="viewTable">Dạng bảng</span>
        </button>
      </div>

      <!-- Chú giải màu ô trạng thái (Dạng thẻ) -->
      <div id="fundLegend" class="fund-legend flex md:hidden" aria-hidden="true">
        <span class="fund-legend-item is-paid"><i class="fa-solid fa-check"></i> <span data-i18n="statusPaid">Đã đóng</span></span>
        <span class="fund-legend-item is-unpaid"><i class="fa-solid fa-hourglass-half"></i> <span data-i18n="statusUnpaid">Chưa đóng</span></span>
        <span class="fund-legend-item is-debt"><i class="fa-solid fa-exclamation"></i> <span data-i18n="statusDebt">Nợ quỹ</span></span>
      </div>

      <div id="fundSwipeHint" class="flex md:hidden items-center justify-end gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-2">
        <i class="fa-solid fa-arrows-left-right text-indigo-500"></i>
        <span data-i18n="mobileSwipeHint">Vuốt ngang để xem từng tháng (cột Tên được ghim)</span>
      </div>

      <div id="fundSurface" class="ctec-surface-card rounded-xl shadow-sm border overflow-hidden" data-view="table">
        <div id="fundTableWrap" class="overflow-x-auto relative">
          <table class="w-full text-left border-collapse" id="fundTable">
            <thead id="tableHead"></thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800 text-sm font-medium" id="tableBody"></tbody>
          </table>
        </div>

        <!-- Dạng thẻ (điện thoại): mỗi thành viên một thẻ với 8 ô trạng thái T10–T5 -->
        <div id="fundCardView" class="fund-cards" aria-live="polite"></div>

        <div id="loadingState" class="py-12 text-center text-slate-500 dark:text-slate-400">
          <i class="fa-solid fa-spinner fa-spin text-3xl text-indigo-600 dark:text-indigo-400 mb-3"></i>
          <p class="text-sm font-medium" data-i18n="loadingText">Đang đồng bộ dữ liệu quỹ qua hệ thống CTEC...</p>
        </div>

        <div id="errorState" class="hidden py-12 text-center text-red-500 px-4">
          <i class="fa-solid fa-triangle-exclamation text-3xl mb-2"></i>
          <p class="text-sm font-semibold" data-i18n="errorTitle">Không thể lấy dữ liệu quỹ!</p>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-1" data-i18n="errorDesc">Vui lòng thử lại sau ít phút hoặc kiểm tra kết nối mạng.</p>
        </div>

        <div id="noResults" class="hidden py-12 text-center text-slate-400">
          <i class="fa-regular fa-folder-open text-4xl mb-2"></i>
          <p class="text-sm" data-i18n="noResultsText">Không có người đóng góp nào khớp với từ khóa hoặc bộ lọc đã chọn.</p>
        </div>
      </div>

      <footer class="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
        <p class="font-medium text-slate-700 dark:text-slate-300" data-i18n="footerText">Báo cáo quỹ &amp; tài chính chính thức CTEC | Thực hiện bởi Nhat Minh</p>
      </footer>
    </main>
  </div>

  <script src="../assets/ctec-core.js"></script>
  <script src="./fund-app.js"></script>
</body>
</html>
