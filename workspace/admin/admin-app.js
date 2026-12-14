/* ============================================================================
 * CTEC Administrator — admin-app.js
 * ----------------------------------------------------------------------------
 * Lõi của trang Admin:
 *   • Xác thực ADMIN_TOKEN (modal #adminAuthModal) — kiểm tra bằng GET /api/admin/verify
 *   • Tab 1 Roster, Tab 2 Fund (bản NHÁP trong trình duyệt → "Lưu … lên D1")
 *   • Chọn nhiều dòng (checkbox + Shift), thao tác hàng loạt
 *   • Hạn đóng quỹ theo tháng (2 WheelPicker), thông tin chuyển khoản
 *   • Nhập từ Google Sheet / dán TSV, Đồng bộ Sheet gốc, Reset D1
 *   • Song ngữ VI / EN (đổi ngay khi nhận sự kiện ctec:langchange)
 *
 * Các hàm toàn cục mà HTML và admin-events.js / admin-radio.js / admin-tabs.js gọi:
 *   requireAdminAuth, openAdminAuthModal, submitAdminAuthForm, openAdminWheelSmart,
 *   switchAdminTab, loadAllAdminData, resetCurrentTabD1, migrateFromWorkerSheets, …
 * Nạp SAU ctec-core.js và TRƯỚC admin-events.js / admin-radio.js / admin-tabs.js.
 * ========================================================================== */
(() => {
  'use strict';

  const CTEC = window.CTEC;
  if (!CTEC) {
    console.error('[admin-app] Thiếu window.CTEC — hãy nạp ../assets/ctec-core.js trước admin-app.js');
    return;
  }

  /* ======================================================================
   * 1. HẰNG SỐ, TIỆN ÍCH
   * ==================================================================== */
  const MONTHS = 8;
  const STATUS_CYCLE = ['UNPAID', 'PAID', 'DEBT'];
  const STATUS_CLS = {
    PAID: 'bg-emerald-100 text-emerald-700 border-emerald-300',
    UNPAID: 'bg-amber-100 text-amber-700 border-amber-300',
    DEBT: 'bg-red-100 text-red-700 border-red-300'
  };
  const STATUS_CLS_ALL = Object.values(STATUS_CLS).flatMap((s) => s.split(' '));
  const TAB_OFF = ['text-slate-600', 'hover:text-slate-900'];
  const TAB_ON = {
    roster: ['bg-indigo-600', 'text-white', 'shadow-sm'],
    fund: ['bg-emerald-600', 'text-white', 'shadow-sm']
  };
  const ALL_TAB_ON = ['bg-indigo-600', 'bg-emerald-600', 'bg-amber-600', 'bg-sky-600', 'text-white', 'shadow-sm'];
  const BADGE_ON = ['bg-white/20', 'text-white'];
  const BADGE_OFF = ['bg-slate-200', 'text-slate-700'];
  const RE_DEADLINE_ROW = /contribution deadline|han dong|ky han|deadline/;
  const HEADER_NAMES = new Set(['name', 'full name', 'ho va ten', 'ho ten', 'ten']);

  const $ = (id) => document.getElementById(id);
  const esc = CTEC.escapeHtml;
  const curLang = () => CTEC.getSavedLang();

  /* ======================================================================
   * 2. I18N (vi / en)
   * ==================================================================== */
  const I18N = {
    vi: {
      tabRoster: 'Sheet 1: Nhân sự (Roster)',
      tabFund: 'Sheet 2: Quỹ CLB (Fund)',
      lockBtnLocked: 'Chưa xác thực',
      lockBtnUnlocked: 'Đã xác thực',
      lockBtnTitle: 'Đổi hoặc khóa lại mã quản trị',
      authModalTitle: 'Xác thực quyền quản trị',
      authModalDesc: 'Nhập ADMIN_TOKEN để mở khóa chỉnh sửa dữ liệu.',
      authTokenLabel: 'Mã quản trị (ADMIN_TOKEN)',
      authBackBtn: 'Quay lại',
      authUnlockBtn: 'Xác nhận & Mở khóa',
      migrateWorkerBtn: 'Đồng bộ Sheet/Docs gốc',
      reloadD1: 'Tải lại từ D1',
      resetD1Btn: 'Reset D1',
      filterMemberPlaceholder: 'Lọc nhanh tên thành viên...',
      importSheetBtn: 'Nhập từ Google Sheet',
      addMemberBtn: 'Thêm thành viên',
      saveRosterBtn: 'Lưu Roster lên D1',
      clearSelectionBtn: 'Bỏ chọn',
      shiftSelectHint: '(Mẹo: Giữ Shift + Click để chọn nhanh một khoảng)',
      bulkApplyDeptBtn: 'Đổi ban',
      bulkApplyRoleBtn: 'Đổi chức vụ',
      bulkApplyStatusBtn: 'Đổi trạng thái',
      bulkDeleteBtn: 'Xóa đã chọn',
      selectAllTitle: 'Chọn tất cả dòng đang hiển thị',
      colNo: 'STT',
      colFullName: 'Họ và tên',
      colMemberCode: 'Mã kích hoạt',
      colDeptFull: 'Ban (Department)',
      colRoleFull: 'Chức vụ (Role)',
      colStatus: 'Trạng thái',
      colDelete: 'Xóa',
      colNote: 'Ghi chú',
      deadlinesTitle: 'Cấu hình ngày hạn đóng hàng tháng (WheelPicker)',
      deadlineStep1Label: 'Bước 1: Chọn tháng',
      saveMonthBtn: 'Lưu tháng',
      deadlineStep2Label: 'Bước 2: Chọn ngày hạn nộp',
      dayWheelLockedBadge: 'Đang khóa',
      dayWheelUnlockedBadge: 'Đã mở khóa',
      saveDeadlineDayBtn: 'Lưu hạn nộp',
      wheelScrollHint: 'Cuộn hoặc kéo',
      wheelDoneBtn: 'Xong',
      deadlinesHint: '* Khi qua ngày hạn đóng của tháng tương ứng, trạng thái <strong class="text-amber-600">UNPAID</strong> sẽ tự động hiển thị thành <strong class="text-red-600">DEBT</strong> trên trang công khai.',
      bankInfoTitle: 'Thông tin chuyển khoản (Bank Info)',
      bankStkLabel: 'Số tài khoản (STK)',
      bankNameLabel: 'Ngân hàng',
      bankHolderLabel: 'Tên chủ tài khoản',
      bankQrLabel: 'URL ảnh QR / Mã HTML QR 10K',
      fundSearchPlaceholder: 'Tìm thành viên trong bảng quỹ...',
      fundTipHtml: 'Mẹo: Bấm vào ô tháng để xoay vòng <strong class="text-amber-600">UNPAID</strong> → <strong class="text-emerald-600">PAID</strong> → <strong class="text-red-600">DEBT</strong>',
      pruneMissingLabel: 'Xóa người không có trong Roster',
      syncFromRosterBtn: 'Đồng bộ từ Roster',
      syncFromRosterTitle: 'Đồng bộ danh sách thành viên từ tab Roster sang Fund',
      saveFundBtn: 'Lưu Fund lên D1',
      bulkApplyAllMonthsBtn: 'Đặt 8 tháng cho dòng chọn',
      modalBadge: 'Tiền xử lý trước khi đẩy D1',
      modalMethod1: 'Cách 1: Tải từ Link Google Sheets (đã bật chia sẻ xem) hoặc link xuất CSV',
      modalFetchBtn: 'Tải Sheet',
      modalMethod2: 'Cách 2: Dán trực tiếp từ Google Sheets (Ctrl + C trên Sheet rồi Ctrl + V vào đây)',
      modalReplaceCheck: 'Ghi đè danh sách hiện tại trong bảng nháp',
      modalCancelBtn: 'Hủy',
      modalApplyBtn: 'Nạp vào bảng xem trước',

      // Động
      rosterCount: '{n} thành viên',
      rosterCountRows: '{n} thành viên · {rows} dòng',
      selectedRows: 'Đã chọn {n} dòng',
      dayLockedLabel: 'Lưu tháng trước',
      dayNone: '—',
      deadlineMonthHead: 'Tháng',
      deadlineDayHead: 'Hạn nộp',
      deadlineEditing: 'Đang chỉnh hạn nộp {month} — chọn ngày rồi bấm “Lưu hạn nộp”.',
      deadlineStaged: 'Đã đặt hạn nộp {month}: {day}. Bấm “Lưu Fund lên D1” để ghi lên máy chủ.',
      deadlineDayCleared: 'bỏ hạn',
      deadlineDayOf: 'ngày {d}',
      deptUnknownTitle: 'Ban gốc “{raw}” không nhận ra — đang xếp vào Content',
      deleteRowTitle: 'Xóa dòng này khỏi bảng nháp',
      monthColTitle: 'Bấm để đặt tháng này cho các dòng đang chọn',
      monthColHint: 'Hãy tick chọn dòng trước, rồi bấm tiêu đề tháng.',
      emptyRoster: 'Chưa có thành viên nào. Bấm “Thêm thành viên” hoặc nhập từ Google Sheet.',
      emptyFund: 'Bảng quỹ đang trống. Bấm “Đồng bộ từ Roster” hoặc nhập từ Google Sheet.',
      emptySearch: 'Không có dòng nào khớp bộ lọc.',
      loading: 'Đang tải…',
      toastBusy: 'Đang xử lý, vui lòng đợi...',
      toastAuthOk: 'Đã xác thực quyền quản trị.',
      toastLocked: 'Đã khóa. Nhập mã quản trị để chỉnh sửa tiếp.',
      authErrInvalid: 'Mã quản trị không đúng. Vui lòng thử lại.',
      authErrNetwork: 'Không kết nối được tới máy chủ. Kiểm tra mạng/adblock hoặc cấu hình CORS của Worker.',
      authErrGeneric: 'Không xác thực được: {msg}',
      toastLoadFail: 'Không tải được {kind} từ D1: {msg}',
      kindRoster: 'Roster',
      kindFund: 'Fund',
      toastReloaded: 'Đã tải lại dữ liệu từ D1.',
      confirmReload: 'Bảng nháp Roster/Fund có thay đổi chưa lưu. Tải lại từ D1 sẽ làm mất các thay đổi đó. Tiếp tục?',
      errNotLoadedRoster: 'Chưa tải được Roster từ D1 nên tạm khóa lưu. Hãy bấm “Tải lại từ D1”.',
      errNotLoadedFund: 'Chưa tải được Fund từ D1 nên tạm khóa lưu. Hãy bấm “Tải lại từ D1”.',
      errEmptyRoster: 'Roster đang trống — hệ thống từ chối ghi đè D1 bằng dữ liệu rỗng. Muốn xóa sạch hãy dùng nút Reset D1.',
      errEmptyFund: 'Bảng Fund đang trống — hệ thống từ chối ghi đè D1 bằng dữ liệu rỗng. Muốn xóa sạch hãy dùng nút Reset D1.',
      toastSavedRoster: 'Đã lưu {n} dòng Roster lên D1.',
      toastSavedFund: 'Đã lưu {n} dòng Fund lên D1.',
      warnDupRows: '{n} dòng bị trùng (cùng tên + cùng ban).',
      warnUnknownDept: '{n} dòng có ban không nhận ra → đã xếp vào Content.',
      toastSaveFail: 'Lưu thất bại: {msg}',
      confirmDeleteRows: 'Xóa {n} dòng đã chọn khỏi bảng nháp?',
      toastDeleted: 'Đã xóa {n} dòng khỏi bảng nháp (chưa ghi lên D1).',
      toastBulkApplied: 'Đã áp dụng cho {n} dòng.',
      toastNoSelection: 'Chưa chọn dòng nào.',
      toastSynced: 'Đồng bộ từ Roster: thêm {added}, xóa {removed}. Tổng {total} dòng.',
      toastSyncEmpty: 'Roster đang trống nên không có gì để đồng bộ.',
      importTitleRoster: 'Nhập Roster từ Google Sheet',
      importTitleFund: 'Nhập Fund từ Google Sheet',
      importHintRoster: 'Cột theo thứ tự: [STT] · Họ và tên · Ban · Chức vụ · Trạng thái',
      importHintFund: 'Cột theo thứ tự: [STT] · Họ và tên · Ban · 8 cột tháng (PAID/UNPAID/DEBT) · Ghi chú. Dòng “Contribution deadline” sẽ đặt hạn nộp.',
      toastNoUrl: 'Vui lòng dán link Google Sheet.',
      toastFetched: 'Đã tải dữ liệu từ Sheet. Kiểm tra rồi bấm “Nạp vào bảng xem trước”.',
      toastFetchFail: 'Không tải được Sheet: {msg}',
      toastNoImportData: 'Không có dữ liệu để nạp. Hãy dán TSV/CSV hoặc tải từ link.',
      toastNoImportRows: 'Không tìm thấy dòng hợp lệ nào (cần cột Họ và tên).',
      toastImported: 'Đã nạp {n} dòng vào bảng nháp. Nhớ bấm Lưu lên D1.',
      confirmMigrate: 'Đồng bộ từ Google Sheet/Docs gốc sẽ GHI ĐÈ toàn bộ Roster và Fund trên D1 bằng dữ liệu trong Sheet. Tiếp tục?',
      confirmMigrateDirty: 'Bảng nháp có thay đổi chưa lưu và sẽ bị bỏ khi đồng bộ.\n\n',
      toastMigrated: 'Đã đồng bộ từ Sheet gốc: {r} Roster, {f} Fund.',
      toastMigrateFail: 'Đồng bộ thất bại: {msg}',
      promptResetRoster: 'Thao tác này XÓA TOÀN BỘ dữ liệu Roster trên D1 và không thể hoàn tác.\nGõ {word} để xác nhận:',
      promptResetFund: 'Thao tác này XÓA TOÀN BỘ dữ liệu Fund trên D1 và không thể hoàn tác.\nGõ {word} để xác nhận:',
      toastResetCancelled: 'Đã hủy Reset D1.',
      toastResetOk: 'Đã xóa sạch bảng {kind} trên D1.',
      toastResetFail: 'Reset thất bại: {msg}',
      resetRosterTitle: 'Xóa toàn bộ dữ liệu Roster trên D1',
      resetFundTitle: 'Xóa toàn bộ dữ liệu Fund trên D1',
      errNetwork: 'Không kết nối được tới máy chủ. Kiểm tra mạng/adblock hoặc cấu hình CORS của Worker.',
      roleLabels: { 'President': 'Chủ tịch', 'Vice President': 'Phó Chủ tịch', 'Head of Department': 'Trưởng ban', 'Deputy Head of Department': 'Phó ban', 'Member': 'Thành viên' },
      statusLabels: { 'Official': 'Chính thức', 'Probationary': 'Thử việc', 'Inactive': 'Tạm nghỉ' }
    },
    en: {
      tabRoster: 'Sheet 1: Roster',
      tabFund: 'Sheet 2: Club Fund',
      lockBtnLocked: 'Not verified',
      lockBtnUnlocked: 'Verified',
      lockBtnTitle: 'Change or re-lock the admin token',
      authModalTitle: 'Admin authentication',
      authModalDesc: 'Enter the ADMIN_TOKEN to unlock data editing.',
      authTokenLabel: 'Admin token (ADMIN_TOKEN)',
      authBackBtn: 'Go back',
      authUnlockBtn: 'Confirm & Unlock',
      migrateWorkerBtn: 'Sync source Sheet/Docs',
      reloadD1: 'Reload from D1',
      resetD1Btn: 'Reset D1',
      filterMemberPlaceholder: 'Quick filter by member name...',
      importSheetBtn: 'Import from Google Sheet',
      addMemberBtn: 'Add member',
      saveRosterBtn: 'Save Roster to D1',
      clearSelectionBtn: 'Clear selection',
      shiftSelectHint: '(Tip: hold Shift + Click to select a range)',
      bulkApplyDeptBtn: 'Set department',
      bulkApplyRoleBtn: 'Set role',
      bulkApplyStatusBtn: 'Set status',
      bulkDeleteBtn: 'Delete selected',
      selectAllTitle: 'Select all visible rows',
      colNo: 'No.',
      colFullName: 'Full name',
      colMemberCode: 'Activation code',
      colDeptFull: 'Department',
      colRoleFull: 'Role',
      colStatus: 'Status',
      colDelete: 'Delete',
      colNote: 'Note',
      deadlinesTitle: 'Monthly payment deadline (WheelPicker)',
      deadlineStep1Label: 'Step 1: Pick a month',
      saveMonthBtn: 'Confirm month',
      deadlineStep2Label: 'Step 2: Pick the deadline day',
      dayWheelLockedBadge: 'Locked',
      dayWheelUnlockedBadge: 'Unlocked',
      saveDeadlineDayBtn: 'Save deadline',
      wheelScrollHint: 'Scroll or drag',
      wheelDoneBtn: 'Done',
      deadlinesHint: '* Once the deadline day of a month has passed, <strong class="text-amber-600">UNPAID</strong> is automatically shown as <strong class="text-red-600">DEBT</strong> on the public page.',
      bankInfoTitle: 'Transfer details (Bank Info)',
      bankStkLabel: 'Account number',
      bankNameLabel: 'Bank',
      bankHolderLabel: 'Account holder',
      bankQrLabel: 'QR image URL / QR 10K HTML',
      fundSearchPlaceholder: 'Search members in the fund table...',
      fundTipHtml: 'Tip: click a month cell to cycle <strong class="text-amber-600">UNPAID</strong> → <strong class="text-emerald-600">PAID</strong> → <strong class="text-red-600">DEBT</strong>',
      pruneMissingLabel: 'Remove people not in Roster',
      syncFromRosterBtn: 'Sync from Roster',
      syncFromRosterTitle: 'Sync the member list from the Roster tab into Fund',
      saveFundBtn: 'Save Fund to D1',
      bulkApplyAllMonthsBtn: 'Set all 8 months for selection',
      modalBadge: 'Pre-processing before pushing to D1',
      modalMethod1: 'Method 1: Load from a Google Sheets link (view sharing on) or a CSV export link',
      modalFetchBtn: 'Load Sheet',
      modalMethod2: 'Method 2: Paste straight from Google Sheets (Ctrl + C in the Sheet, then Ctrl + V here)',
      modalReplaceCheck: 'Replace the current rows in the draft table',
      modalCancelBtn: 'Cancel',
      modalApplyBtn: 'Load into preview table',

      // Dynamic
      rosterCount: '{n} member(s)',
      rosterCountRows: '{n} member(s) · {rows} row(s)',
      selectedRows: '{n} row(s) selected',
      dayLockedLabel: 'Confirm month first',
      dayNone: '—',
      deadlineMonthHead: 'Month',
      deadlineDayHead: 'Deadline',
      deadlineEditing: 'Editing the deadline of {month} — pick a day, then press “Save deadline”.',
      deadlineStaged: 'Deadline for {month} set: {day}. Press “Save Fund to D1” to write it to the server.',
      deadlineDayCleared: 'no deadline',
      deadlineDayOf: 'day {d}',
      deptUnknownTitle: 'Original department “{raw}” was not recognized — placed under Content',
      deleteRowTitle: 'Remove this row from the draft',
      monthColTitle: 'Click to set this month for the selected rows',
      monthColHint: 'Tick some rows first, then click a month header.',
      emptyRoster: 'No members yet. Press “Add member” or import from Google Sheet.',
      emptyFund: 'The fund table is empty. Press “Sync from Roster” or import from Google Sheet.',
      emptySearch: 'No rows match the filter.',
      loading: 'Loading…',
      toastBusy: 'Working, please wait...',
      toastAuthOk: 'Admin access verified.',
      toastLocked: 'Locked. Enter the admin token to keep editing.',
      authErrInvalid: 'Incorrect admin token. Please try again.',
      authErrNetwork: 'Cannot reach the server. Check your connection/ad blocker or Worker CORS configuration.',
      authErrGeneric: 'Could not verify: {msg}',
      toastLoadFail: 'Could not load {kind} from D1: {msg}',
      kindRoster: 'Roster',
      kindFund: 'Fund',
      toastReloaded: 'Data reloaded from D1.',
      confirmReload: 'The Roster/Fund draft has unsaved changes. Reloading from D1 will discard them. Continue?',
      errNotLoadedRoster: 'Roster has not been loaded from D1 yet, so saving is locked. Press “Reload from D1”.',
      errNotLoadedFund: 'Fund has not been loaded from D1 yet, so saving is locked. Press “Reload from D1”.',
      errEmptyRoster: 'The Roster is empty — the server refuses to overwrite D1 with empty data. Use Reset D1 to wipe it on purpose.',
      errEmptyFund: 'The Fund table is empty — the server refuses to overwrite D1 with empty data. Use Reset D1 to wipe it on purpose.',
      toastSavedRoster: 'Saved {n} Roster row(s) to D1.',
      toastSavedFund: 'Saved {n} Fund row(s) to D1.',
      warnDupRows: '{n} duplicate row(s) (same name + same department).',
      warnUnknownDept: '{n} row(s) had an unrecognized department → placed under Content.',
      toastSaveFail: 'Save failed: {msg}',
      confirmDeleteRows: 'Remove the {n} selected row(s) from the draft?',
      toastDeleted: 'Removed {n} row(s) from the draft (not written to D1 yet).',
      toastBulkApplied: 'Applied to {n} row(s).',
      toastNoSelection: 'No rows selected.',
      toastSynced: 'Synced from Roster: {added} added, {removed} removed. {total} row(s) total.',
      toastSyncEmpty: 'The Roster is empty, so there is nothing to sync.',
      importTitleRoster: 'Import Roster from Google Sheet',
      importTitleFund: 'Import Fund from Google Sheet',
      importHintRoster: 'Column order: [No.] · Full name · Department · Role · Status',
      importHintFund: 'Column order: [No.] · Full name · Department · 8 month columns (PAID/UNPAID/DEBT) · Note. A “Contribution deadline” row sets the deadlines.',
      toastNoUrl: 'Please paste a Google Sheet link.',
      toastFetched: 'Sheet data loaded. Review it, then press “Load into preview table”.',
      toastFetchFail: 'Could not load the Sheet: {msg}',
      toastNoImportData: 'Nothing to import. Paste TSV/CSV or load from a link.',
      toastNoImportRows: 'No valid rows found (a Full name column is required).',
      toastImported: 'Loaded {n} row(s) into the draft. Remember to Save to D1.',
      confirmMigrate: 'Syncing from the source Google Sheet/Docs will OVERWRITE all Roster and Fund data in D1 with the Sheet contents. Continue?',
      confirmMigrateDirty: 'The draft has unsaved changes that will be discarded by the sync.\n\n',
      toastMigrated: 'Synced from the source Sheet: {r} Roster, {f} Fund.',
      toastMigrateFail: 'Sync failed: {msg}',
      promptResetRoster: 'This DELETES ALL Roster data in D1 and cannot be undone.\nType {word} to confirm:',
      promptResetFund: 'This DELETES ALL Fund data in D1 and cannot be undone.\nType {word} to confirm:',
      toastResetCancelled: 'Reset D1 cancelled.',
      toastResetOk: 'The {kind} table in D1 has been wiped.',
      toastResetFail: 'Reset failed: {msg}',
      resetRosterTitle: 'Delete all Roster data in D1',
      resetFundTitle: 'Delete all Fund data in D1',
      errNetwork: 'Cannot reach the server. Check your connection/ad blocker or Worker CORS configuration.',
      roleLabels: { 'President': 'President', 'Vice President': 'Vice President', 'Head of Department': 'Head of Department', 'Deputy Head of Department': 'Deputy Head of Department', 'Member': 'Member' },
      statusLabels: { 'Official': 'Official', 'Probationary': 'Probationary', 'Inactive': 'Inactive' }
    }
  };

  function dict() { return I18N[curLang()] || I18N.vi; }

  function t(key, vars) {
    let str = dict()[key] ?? I18N.vi[key] ?? key;
    if (typeof str !== 'string') return key;
    if (vars) str = str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
    return str;
  }

  function applyStaticI18n() {
    const d = dict();
    // Panel Lịch trình do admin-events.js tự dịch, nút Khóa do paintLock() quản lý
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      if (el.closest('#panelEvents') || el.id === 'adminLockLabel') return;
      const v = d[el.getAttribute('data-i18n')];
      if (typeof v === 'string') el.textContent = v;
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const v = d[el.getAttribute('data-i18n-html')];
      if (typeof v === 'string') el.innerHTML = v; // chuỗi tĩnh do chính file này định nghĩa
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const v = d[el.getAttribute('data-i18n-placeholder')];
      if (typeof v === 'string') el.setAttribute('placeholder', v);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const v = d[el.getAttribute('data-i18n-title')];
      if (typeof v === 'string') el.setAttribute('title', v);
    });
  }

  /* ======================================================================
   * 3. TRẠNG THÁI
   * ==================================================================== */
  const S = {
    authed: false,
    tab: 'roster',
    busy: false,
    roster: [],
    fund: [],
    deadlines: new Array(MONTHS).fill(0),
    bankExtra: {},
    bankStructured: false,
    rosterLoaded: false,
    fundLoaded: false,
    rosterDirty: false,
    fundDirty: false,
    selRoster: new Set(),
    selFund: new Set(),
    anchorRoster: null,
    anchorFund: null,
    sheetKind: 'roster',
    dlMonth: 0,
    dlConfirmed: false,
    dlConfirmedMonth: 0,
    dlDay: 0
  };

  let uidSeq = 0;
  const nextUid = () => `u${++uidSeq}`;

  /* ======================================================================
   * 4. TOAST / BUSY / LỖI
   * ==================================================================== */
  const TOAST_STYLES = {
    success: { cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: 'fa-circle-check' },
    error: { cls: 'bg-red-50 text-red-700 border-red-200', icon: 'fa-circle-exclamation' },
    warn: { cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'fa-triangle-exclamation' },
    info: { cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', icon: 'fa-circle-info' }
  };
  const ALL_TOAST_CLASSES = Object.values(TOAST_STYLES).flatMap((s) => s.cls.split(' '));
  let toastTimer = null;

  function showToast(message, type = 'success', ms) {
    const el = $('toastBanner');
    if (!el) return;
    const style = TOAST_STYLES[type] || TOAST_STYLES.info;
    el.classList.remove(...ALL_TOAST_CLASSES);
    el.classList.add(...style.cls.split(' '));
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `<i class="fa-solid ${style.icon} shrink-0"></i><span class="min-w-0 break-words"></span>`;
    el.lastElementChild.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), ms || (type === 'error' ? 7000 : 4000));
  }

  function errMsg(err) {
    const m = String(err?.message || err || '');
    if (err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(m)) return t('errNetwork');
    return m || 'Unknown error';
  }

  function setBtnBusy(btn, busy) {
    if (!btn) return;
    btn.disabled = busy;
    const icon = btn.querySelector('i');
    if (!icon) return;
    if (busy) {
      if (!icon.dataset.prevClass) icon.dataset.prevClass = icon.className;
      icon.className = 'fa-solid fa-spinner fa-spin';
    } else if (icon.dataset.prevClass) {
      icon.className = icon.dataset.prevClass;
      delete icon.dataset.prevClass;
    }
  }

  async function exclusive(btn, fn) {
    if (S.busy) {
      showToast(t('toastBusy'), 'warn', 2000);
      return undefined;
    }
    S.busy = true;
    setBtnBusy(btn, true);
    try {
      return await fn();
    } finally {
      S.busy = false;
      setBtnBusy(btn, false);
    }
  }

  function setDirty(kind, value = true) {
    if (kind === 'roster') {
      S.rosterDirty = value;
      $('saveRosterBtn')?.classList.toggle('admin-dirty', value);
    } else {
      S.fundDirty = value;
      $('saveFundBtn')?.classList.toggle('admin-dirty', value);
    }
  }

  function injectStyles() {
    if ($('adminAppStyles')) return;
    const style = document.createElement('style');
    style.id = 'adminAppStyles';
    style.textContent = `
      .admin-dirty { box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.45) !important; }
      #adminAuthModal.hidden { display: none !important; }
      .admin-empty-row td { padding: 28px 12px; text-align: center; color: #94a3b8; font-size: 13px; }
      .fund-month-th { cursor: pointer; }
      .fund-month-th:hover { background-color: rgba(99, 102, 241, 0.25); }
    `;
    document.head.appendChild(style);
  }

  /* ======================================================================
   * 5. XÁC THỰC ADMIN_TOKEN
   * ==================================================================== */
  window.__ctecAdminAuthenticated = false;

  function paintLock() {
    const btn = $('adminLockBtn');
    const icon = $('adminLockIcon');
    const label = $('adminLockLabel');
    if (icon) icon.className = `fa-solid ${S.authed ? 'fa-unlock' : 'fa-lock'} text-[11px]`;
    if (label) label.textContent = t(S.authed ? 'lockBtnUnlocked' : 'lockBtnLocked');
    if (btn) {
      btn.classList.toggle('text-emerald-300', S.authed);
      btn.classList.toggle('hover:text-emerald-200', S.authed);
      btn.classList.toggle('text-amber-300', !S.authed);
      btn.classList.toggle('hover:text-amber-200', !S.authed);
    }
  }

  function setAuthed(value) {
    S.authed = Boolean(value);
    window.__ctecAdminAuthenticated = S.authed;
    paintLock();
    window.dispatchEvent(new Event('ctec:adminauth'));
  }

  function showAuthError(message) {
    const el = $('adminAuthError');
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('hidden', !message);
  }

  function setAuthModalVisible(show) {
    $('adminAuthModal')?.classList.toggle('hidden', !show);
  }

  function requireAdminAuth() {
    if (S.authed && CTEC.getAdminToken()) return true;
    openAdminAuthModal(false);
    return false;
  }

  function openAdminAuthModal(force) {
    if (force) {
      CTEC.setAdminToken('');
      setAuthed(false);
    }
    showAuthError('');
    const input = $('adminTokenInput');
    if (input) input.value = '';
    setAuthModalVisible(true);
    setTimeout(() => input?.focus(), 30);
  }

  // Gọi /api/admin/verify TRỰC TIẾP (không qua CTEC.ensureAdminAuth để tránh hộp thoại prompt() khi sai mã)
  async function verifyToken(token) {
    const res = await fetch(`${CTEC.API_BASE_URL}/api/admin/verify?_t=${Date.now()}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
      credentials: 'include'
    });
    let payload = null;
    try { payload = await res.json(); } catch (_) { /* không phải JSON */ }
    return { ok: res.ok && Boolean(payload && payload.ok), status: res.status, error: payload && payload.error };
  }

  async function submitAdminAuthForm(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    const input = $('adminTokenInput');
    const token = String(input?.value || '').trim();
    if (!token) return;

    const btn = $('adminAuthSubmitBtn');
    showAuthError('');
    setBtnBusy(btn, true);
    try {
      const r = await verifyToken(token);
      if (r.ok) {
        CTEC.setAdminToken(token);
        setAuthed(true);
        if (input) input.value = '';
        setAuthModalVisible(false);
        showToast(t('toastAuthOk'), 'success', 2500);
        if (!S.rosterLoaded || !S.fundLoaded) loadRosterAndFund(true);
      } else if (r.status === 401) {
        showAuthError(t('authErrInvalid'));
        input?.select();
      } else {
        showAuthError(t('authErrGeneric', { msg: r.error || `HTTP ${r.status}` }));
      }
    } catch (err) {
      showAuthError(t('authErrNetwork'));
    } finally {
      setBtnBusy(btn, false);
    }
  }

  // Đã có token trong sessionStorage (lần mở trước) → kiểm tra lại âm thầm, đúng thì khỏi hỏi
  async function autoAuth() {
    const saved = CTEC.getAdminToken();
    if (!saved) return;
    try {
      const r = await verifyToken(saved);
      if (r.ok) {
        setAuthed(true);
        setAuthModalVisible(false);
      } else if (r.status === 401) {
        CTEC.setAdminToken('');
      } else {
        showAuthError(t('authErrGeneric', { msg: r.error || `HTTP ${r.status}` }));
      }
    } catch (_) {
      showAuthError(t('authErrNetwork'));
    }
  }

  /* ======================================================================
   * 6. CHUẨN HÓA DỮ LIỆU
   * ==================================================================== */
  const normName = (s) => CTEC.normalizeMemberName(s);
  const nameKey = (s) => CTEC.buildMemberNameKey(s);

  function normalizeRole(raw) {
    const s = String(raw ?? '').trim();
    if (!s) return 'Member';
    const n = CTEC.normText(s);
    if (/^(vice president|pho chu tich|pho chu nhiem)$/.test(n)) return 'Vice President';
    if (/^(president|chu tich|chu nhiem)$/.test(n)) return 'President';
    if (/deputy|vice head|\bpho\b.*\bban\b|pho truong ban/.test(n)) return 'Deputy Head of Department';
    if (/\bhead\b|truong ban|\bleader?\b/.test(n)) return 'Head of Department';
    if (/^(member|thanh vien)$/.test(n)) return 'Member';
    return s;
  }

  function normalizeStatus(raw) {
    const s = String(raw ?? '').trim();
    if (!s) return 'Official';
    const n = CTEC.normText(s);
    if (/official|chinh thuc/.test(n)) return 'Official';
    if (/probation|thu viec/.test(n)) return 'Probationary';
    if (/inactive|tam nghi|nghi/.test(n)) return 'Inactive';
    return s;
  }

  const makeRosterRow = (o = {}) => ({
    uid: nextUid(),
    name: String(o.name ?? ''),
    dept: CTEC.canonDept(o.dept, CTEC.DEFAULT_DEPT),
    role: String(o.role ?? 'Member'),
    status: String(o.status ?? 'Official'),
    deptUnknown: Boolean(o.deptUnknown),
    deptRaw: String(o.deptRaw ?? '')
  });

  const makeFundRow = (o = {}) => ({
    uid: nextUid(),
    name: String(o.name ?? ''),
    dept: CTEC.canonDept(o.dept, CTEC.DEFAULT_DEPT),
    months: Array.from({ length: MONTHS }, (_, i) => CTEC.normalizeFundStatus(o.months ? o.months[i] : 'UNPAID')),
    note: String(o.note ?? '')
  });

  const monthLabels = () => (curLang() === 'en' ? CTEC.FUND_MONTHS_EN : CTEC.FUND_MONTHS_VI);
  const deptLabel = (key) => CTEC.getDeptLabel(key, curLang(), true);

  /* ======================================================================
   * 7. TẢI DỮ LIỆU TỪ D1 (đọc công khai, bỏ cache edge bằng ?fresh)
   * ==================================================================== */
  async function loadRoster() {
    const p = await CTEC.fetchWorkerJson('/api/roster', { fresh: true });
    const list = p.rows || p.members || p.roster || p.data;
    if (!Array.isArray(list)) throw new Error(p?.error || 'Invalid roster payload');
    S.roster = list.map((r) => makeRosterRow({
      name: normName(r.full_name ?? r.name ?? ''),
      dept: r.department ?? r.dept,
      role: String(r.role ?? 'Member').trim() || 'Member',
      status: String(r.status ?? 'Official').trim() || 'Official',
      deptUnknown: r.department_unknown,
      deptRaw: r.department_raw
    }));
    S.selRoster.clear();
    S.anchorRoster = null;
    S.rosterLoaded = true;
    setDirty('roster', false);
    renderRosterEditor();
  }

  function fillBankInputs(b) {
    const info = b && typeof b === 'object' ? b : {};
    S.bankExtra = { ...info };
    S.bankStructured = Boolean(info.accountNumber || info.stk || info.bankName || info.accountName || info.qrHtml10k || info.qrUrl);
    const set = (id, v) => { const el = $(id); if (el) el.value = String(v ?? ''); };
    set('bankStkInput', info.accountNumber || info.stk || '');
    set('bankNameInput', info.bankName || '');
    set('bankAccountNameInput', info.accountName || '');
    set('bankQrInput', info.qrHtml10k || info.qrUrl || '');
  }

  async function loadFund() {
    const p = await CTEC.fetchWorkerJson('/api/fund', { fresh: true });
    const list = p.rows || p.members || p.fund || p.data;
    if (!Array.isArray(list)) throw new Error(p?.error || 'Invalid fund payload');
    S.fund = list.map((r) => makeFundRow({
      name: normName(r.full_name ?? r.name ?? ''),
      dept: r.department ?? r.dept,
      months: Array.isArray(r.months) ? r.months : [r.m0, r.m1, r.m2, r.m3, r.m4, r.m5, r.m6, r.m7],
      note: r.note
    }));
    S.deadlines = Array.from({ length: MONTHS }, (_, i) => CTEC.parseDeadlineDay(Array.isArray(p.deadlines) ? p.deadlines[i] : 0));
    fillBankInputs(p.bankInfo);
    S.selFund.clear();
    S.anchorFund = null;
    S.fundLoaded = true;
    setDirty('fund', false);
    renderFundEditor();
    renderDeadlineSummary();
  }

  async function loadRosterAndFund(quiet) {
    const icon = $('syncAllIcon');
    icon?.classList.add('fa-spin');
    try {
      const [a, b] = await Promise.allSettled([loadRoster(), loadFund()]);
      let ok = true;
      if (a.status === 'rejected') {
        ok = false;
        console.error('[admin-app] Load roster failed:', a.reason);
        showToast(t('toastLoadFail', { kind: t('kindRoster'), msg: errMsg(a.reason) }), 'error');
      }
      if (b.status === 'rejected') {
        ok = false;
        console.error('[admin-app] Load fund failed:', b.reason);
        showToast(t('toastLoadFail', { kind: t('kindFund'), msg: errMsg(b.reason) }), 'error');
      }
      if (ok && !quiet) showToast(t('toastReloaded'), 'success', 2200);
    } finally {
      icon?.classList.remove('fa-spin');
    }
  }

  // skipConfirm = true: bỏ hộp xác nhận khi bảng nháp còn thay đổi chưa lưu
  async function loadAllAdminData(skipConfirm) {
    if (skipConfirm !== true && (S.rosterDirty || S.fundDirty) && !window.confirm(t('confirmReload'))) return;
    await loadRosterAndFund(false);
  }

  /* ======================================================================
   * 8. CHỌN NHIỀU DÒNG (dùng chung Roster / Fund)
   * ==================================================================== */
  const KINDS = {
    roster: {
      sel: () => S.selRoster,
      anchor: (v) => (v === undefined ? S.anchorRoster : (S.anchorRoster = v)),
      rows: () => S.roster,
      visible: () => visibleRoster(),
      body: 'rosterEditorBody',
      bar: 'rosterBulkBar',
      label: 'rosterSelectedCountLabel',
      all: 'rosterSelectAllCheckbox'
    },
    fund: {
      sel: () => S.selFund,
      anchor: (v) => (v === undefined ? S.anchorFund : (S.anchorFund = v)),
      rows: () => S.fund,
      visible: () => visibleFund(),
      body: 'fundEditorBody',
      bar: 'fundBulkBar',
      label: 'fundSelectedCountLabel',
      all: 'fundSelectAllCheckbox'
    }
  };

  function syncSelectionUi(name) {
    const k = KINDS[name];
    const sel = k.sel();
    const existing = new Set(k.rows().map((r) => r.uid));
    for (const uid of [...sel]) if (!existing.has(uid)) sel.delete(uid);

    const body = $(k.body);
    let shown = 0;
    let shownSelected = 0;
    body?.querySelectorAll('tr[data-uid]').forEach((tr) => {
      const on = sel.has(tr.dataset.uid);
      shown++;
      if (on) shownSelected++;
      tr.classList.toggle('row-selected', on);
      const cb = tr.querySelector('input[data-sel]');
      if (cb) cb.checked = on;
    });

    $(k.bar)?.classList.toggle('hidden', sel.size === 0);
    const label = $(k.label);
    if (label) label.textContent = t('selectedRows', { n: sel.size });
    const all = $(k.all);
    if (all) {
      all.checked = shown > 0 && shownSelected === shown;
      all.indeterminate = shownSelected > 0 && shownSelected < shown;
    }
  }

  function handleSelectClick(name, e) {
    const cb = e.target.closest('input[data-sel]');
    if (!cb) return false;
    const k = KINDS[name];
    const sel = k.sel();
    const uid = cb.closest('tr')?.dataset.uid;
    if (!uid) return true;

    const visible = k.visible().map((r) => r.uid);
    const anchor = k.anchor();
    if (e.shiftKey && anchor && visible.includes(anchor) && visible.includes(uid)) {
      const a = visible.indexOf(anchor);
      const b = visible.indexOf(uid);
      const [lo, hi] = a < b ? [a, b] : [b, a];
      for (let i = lo; i <= hi; i++) {
        if (cb.checked) sel.add(visible[i]); else sel.delete(visible[i]);
      }
    } else if (cb.checked) sel.add(uid);
    else sel.delete(uid);

    k.anchor(uid);
    syncSelectionUi(name);
    return true;
  }

  function toggleSelectAll(name, checked) {
    const sel = KINDS[name].sel();
    for (const r of KINDS[name].visible()) {
      if (checked) sel.add(r.uid); else sel.delete(r.uid);
    }
    syncSelectionUi(name);
  }

  const clearRosterSelection = () => { S.selRoster.clear(); S.anchorRoster = null; syncSelectionUi('roster'); };
  const clearFundSelection = () => { S.selFund.clear(); S.anchorFund = null; syncSelectionUi('fund'); };
  const toggleSelectAllRoster = (c) => toggleSelectAll('roster', Boolean(c));
  const toggleSelectAllFund = (c) => toggleSelectAll('fund', Boolean(c));

  /* ======================================================================
   * 9. TAB 1 — ROSTER
   * ==================================================================== */
  /* Mã thành viên = <mã ban 2 ký tự> + <chữ cái đầu từng từ trong họ tên> + <lớp trong [...]>,
   * trùng hoàn toàn thì thêm 2, 3, …  VD: "Lê Anh Thư [11A1]" (ban PR) → PRLAT11A1,
   * "Lê Anh Thư [10A1]" → PRLAT10A1.
   * PHẢI khớp withMemberCodes() trong worker.js. Tính trên bảng nháp nên đổi tên/ban là thấy ngay. */
  const DEPT_CODE_PREFIX = {
    'EXCUTIVE BOARD': 'EB',
    'DESIGN': 'DE',
    'PUBLIC RELATIONS': 'PR',
    'CONTENT': 'CT',
    'EVENT & EXTERNAL RELATIONS': 'ER',
    'HUMAN RESOURCES': 'HR'
  };

  // Tách "Lê Anh Thư [11A1]" → { person: 'Lê Anh Thư', cls: '11A1' }.
  // Phần trong [...] chỉ dùng làm hậu tố lớp, KHÔNG tham gia lấy chữ cái đầu.
  function splitNameAndClass(rawName) {
    const name = String(rawName ?? '');
    const cls = [];
    const person = name.replace(/\[([^\]]*)\]/g, (_, inner) => {
      cls.push(CTEC.normText(inner).replace(/[^a-z0-9]/g, '').toUpperCase());
      return ' ';
    });
    return { person, cls: cls.join('') };
  }

  function memberCodeMap() {
    const used = new Set();
    const codes = new Map();
    for (const r of S.roster) {
      if (!r.name.trim()) continue; // dòng chưa có tên không được lưu nên chưa có mã
      const { person, cls } = splitNameAndClass(r.name);
      const initials = CTEC.normText(person)
        .split(' ')
        .map((w) => (w.match(/[a-z0-9]/) || [''])[0])
        .join('')
        .toUpperCase();
      const base = (DEPT_CODE_PREFIX[r.dept] || '') + initials + cls;
      let code = base;
      for (let k = 2; used.has(code); k++) code = base + k;
      used.add(code);
      codes.set(r.uid, code);
    }
    return codes;
  }

  // Cập nhật tại chỗ, không vẽ lại bảng (giữ con trỏ khi đang gõ tên)
  function refreshMemberCodes() {
    const codes = memberCodeMap();
    $('rosterEditorBody')?.querySelectorAll('tr[data-uid]').forEach((tr) => {
      const cell = tr.querySelector('[data-member-code]');
      if (cell) cell.textContent = codes.get(tr.dataset.uid) || '—';
    });
  }

  function visibleRoster() {
    const q = CTEC.normText($('rosterSearchInput')?.value || '');
    if (!q) return S.roster;
    const codes = memberCodeMap();
    return S.roster.filter((r) => {
      const hay = CTEC.normText(`${r.name} ${codes.get(r.uid) || ''} ${CTEC.getDeptLabel(r.dept, 'vi')} ${CTEC.getDeptLabel(r.dept, 'en')}`);
      return hay.includes(q);
    });
  }

  const deptOptionsHtml = (sel) =>
    CTEC.DEPARTMENTS.map((d) => `<option value="${esc(d.value)}"${d.value === sel ? ' selected' : ''}>${esc(deptLabel(d.value))}</option>`).join('');

  function optionsWithExtra(list, labels, sel) {
    const match = list.find((v) => v.toLowerCase() === String(sel).trim().toLowerCase());
    let html = list
      .map((v) => `<option value="${esc(v)}"${v === match ? ' selected' : ''}>${esc(labels[v] || v)}</option>`)
      .join('');
    // Giá trị tự do (không nằm trong danh sách chuẩn) vẫn được giữ nguyên, tránh mất dữ liệu khi lưu
    if (!match && String(sel).trim()) html += `<option value="${esc(sel)}" selected>${esc(sel)}</option>`;
    return html;
  }

  const roleOptionsHtml = (sel) => optionsWithExtra(CTEC.ROLES, dict().roleLabels, sel);
  const statusOptionsHtml = (sel) => optionsWithExtra(CTEC.MEMBER_STATUSES, dict().statusLabels, sel);

  function rosterRowHtml(r, idx) {
    const checked = S.selRoster.has(r.uid);
    const warn = r.deptUnknown
      ? ` <i class="fa-solid fa-triangle-exclamation text-amber-500 text-[11px]" title="${esc(t('deptUnknownTitle', { raw: r.deptRaw }))}"></i>`
      : '';
    return `<tr data-uid="${r.uid}" class="group hover:bg-slate-50/70${checked ? ' row-selected' : ''}">
      <td class="py-1.5 px-2.5 text-center w-10 border-r border-slate-100">
        <input type="checkbox" data-sel class="w-4 h-4 rounded border-slate-400 text-indigo-600 focus:ring-indigo-500 cursor-pointer"${checked ? ' checked' : ''}>
      </td>
      <td class="py-1.5 px-3 text-center text-xs font-semibold text-slate-400 w-14 border-r border-slate-100">${idx + 1}</td>
      <td class="sticky-name-col bg-white py-1 px-2 border-r border-slate-100 min-w-[175px] sm:min-w-[210px]">
        <input type="text" data-field="name" value="${esc(r.name)}" class="sheet-cell-input font-semibold" autocomplete="off">
      </td>
      <td data-member-code class="py-1 px-4 border-r border-slate-100 min-w-[130px] font-mono text-xs font-bold tracking-wider text-slate-600 whitespace-nowrap select-all"></td>
      <td class="py-1 px-2 border-r border-slate-100 min-w-[240px]">
        <select data-field="dept" class="sheet-cell-input">${deptOptionsHtml(r.dept)}</select>${warn}
      </td>
      <td class="py-1 px-2 border-r border-slate-100 min-w-[190px]">
        <select data-field="role" class="sheet-cell-input">${roleOptionsHtml(r.role)}</select>
      </td>
      <td class="py-1 px-2 border-r border-slate-100 min-w-[150px]">
        <select data-field="status" class="sheet-cell-input">${statusOptionsHtml(r.status)}</select>
      </td>
      <td class="py-1 px-3 text-center w-16">
        <button type="button" data-act="delete" title="${esc(t('deleteRowTitle'))}"
                class="w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    </tr>`;
  }

  function updateRosterStats() {
    refreshMemberCodes();
    const people = S.roster.filter((r) => r.name.trim()).map((r) => ({ name: r.name, deptKey: r.dept }));
    const hs = CTEC.getHeadcountStats(people);
    const pill = $('rosterStatsPill');
    if (pill) {
      pill.textContent = hs.rows !== hs.people
        ? t('rosterCountRows', { n: hs.people, rows: hs.rows })
        : t('rosterCount', { n: hs.people });
      pill.title = CTEC.DEPARTMENTS
        .map((d) => `${CTEC.getDeptLabel(d.value, curLang(), true)}: ${hs.perDept[d.value] || 0}`)
        .join('\n');
    }
    const badge = $('badgeRosterCount');
    if (badge) badge.textContent = String(hs.people);
  }

  function renderRosterEditor() {
    const body = $('rosterEditorBody');
    if (!body) return;
    const vis = visibleRoster();
    if (!vis.length) {
      const msg = S.roster.length ? t('emptySearch') : (S.rosterLoaded ? t('emptyRoster') : t('loading'));
      body.innerHTML = `<tr class="admin-empty-row"><td colspan="8">${esc(msg)}</td></tr>`;
    } else {
      const indexOf = new Map(S.roster.map((r, i) => [r.uid, i]));
      body.innerHTML = vis.map((r) => rosterRowHtml(r, indexOf.get(r.uid))).join('');
    }
    updateRosterStats();
    syncSelectionUi('roster');
  }

  function addRosterRow() {
    if (!requireAdminAuth()) return;
    const search = $('rosterSearchInput');
    if (search && search.value) search.value = '';
    S.roster.push(makeRosterRow({ name: '', dept: CTEC.DEFAULT_DEPT, role: 'Member', status: 'Official' }));
    setDirty('roster');
    renderRosterEditor();
    const rows = $('rosterEditorBody').querySelectorAll('tr[data-uid]');
    const last = rows[rows.length - 1];
    if (last) {
      if (last.scrollIntoView) last.scrollIntoView({ block: 'center', behavior: 'smooth' });
      last.querySelector('input[data-field="name"]')?.focus();
    }
  }

  function bindRosterEditor() {
    const body = $('rosterEditorBody');
    if (!body) return;

    body.addEventListener('input', (e) => {
      const input = e.target.closest('input[data-field="name"]');
      if (!input) return;
      const row = S.roster.find((x) => x.uid === input.closest('tr')?.dataset.uid);
      if (!row) return;
      row.name = input.value;
      setDirty('roster');
      updateRosterStats();
    });

    body.addEventListener('change', (e) => {
      const sel = e.target.closest('select[data-field]');
      if (!sel) return;
      const row = S.roster.find((x) => x.uid === sel.closest('tr')?.dataset.uid);
      if (!row) return;
      row[sel.dataset.field] = sel.value;
      if (sel.dataset.field === 'dept') { row.deptUnknown = false; }
      setDirty('roster');
      updateRosterStats();
    });

    body.addEventListener('click', (e) => {
      if (handleSelectClick('roster', e)) return;
      const del = e.target.closest('button[data-act="delete"]');
      if (!del) return;
      if (!requireAdminAuth()) return;
      const uid = del.closest('tr')?.dataset.uid;
      S.roster = S.roster.filter((x) => x.uid !== uid);
      S.selRoster.delete(uid);
      setDirty('roster');
      renderRosterEditor();
    });
  }

  function populateBulkSelects() {
    const d = dict();
    const fill = (id, html) => {
      const el = $(id);
      if (!el) return;
      const keep = el.value;
      el.innerHTML = html;
      if (keep && [...el.options].some((o) => o.value === keep)) el.value = keep;
    };
    fill('bulkRosterDeptSelect', deptOptionsHtml(''));
    fill('bulkRosterRoleSelect', CTEC.ROLES.map((v) => `<option value="${esc(v)}">${esc(d.roleLabels[v] || v)}</option>`).join(''));
    fill('bulkRosterStatusSelect', CTEC.MEMBER_STATUSES.map((v) => `<option value="${esc(v)}">${esc(d.statusLabels[v] || v)}</option>`).join(''));
  }

  function applyBulk(field, selectId) {
    if (!requireAdminAuth()) return;
    const value = $(selectId)?.value;
    const ids = S.selRoster;
    if (!ids.size) return showToast(t('toastNoSelection'), 'warn', 2500);
    if (!value) return;
    let n = 0;
    for (const r of S.roster) {
      if (!ids.has(r.uid)) continue;
      r[field] = value;
      if (field === 'dept') r.deptUnknown = false;
      n++;
    }
    setDirty('roster');
    renderRosterEditor();
    showToast(t('toastBulkApplied', { n }), 'success', 2500);
  }

  const applyBulkRosterDept = () => applyBulk('dept', 'bulkRosterDeptSelect');
  const applyBulkRosterRole = () => applyBulk('role', 'bulkRosterRoleSelect');
  const applyBulkRosterStatus = () => applyBulk('status', 'bulkRosterStatusSelect');

  function deleteSelectedRosterRows() {
    if (!requireAdminAuth()) return;
    const n = S.selRoster.size;
    if (!n) return showToast(t('toastNoSelection'), 'warn', 2500);
    if (!window.confirm(t('confirmDeleteRows', { n }))) return;
    S.roster = S.roster.filter((r) => !S.selRoster.has(r.uid));
    S.selRoster.clear();
    S.anchorRoster = null;
    setDirty('roster');
    renderRosterEditor();
    showToast(t('toastDeleted', { n }), 'success', 3000);
  }

  async function saveRosterToD1() {
    if (!requireAdminAuth()) return;
    if (!S.rosterLoaded) return showToast(t('errNotLoadedRoster'), 'error');

    const rows = S.roster
      .map((r) => ({
        full_name: normName(r.name),
        department: r.dept,
        role: String(r.role || '').trim() || 'Member',
        status: String(r.status || '').trim() || 'Official'
      }))
      .filter((r) => r.full_name);
    if (!rows.length) return showToast(t('errEmptyRoster'), 'error');

    const seen = new Set();
    let dup = 0;
    for (const r of rows) {
      const key = `${nameKey(r.full_name)}|${r.department}`;
      if (seen.has(key)) dup++; else seen.add(key);
    }

    await exclusive($('saveRosterBtn'), async () => {
      try {
        const res = await CTEC.adminWorkerJson('/api/admin/roster/save', { method: 'POST', body: { rows } });
        setDirty('roster', false);
        let msg = t('toastSavedRoster', { n: res.count ?? rows.length });
        let type = 'success';
        if (res.unknownDept) { msg += ' ' + t('warnUnknownDept', { n: res.unknownDept }); type = 'warn'; }
        if (dup) { msg += ' ' + t('warnDupRows', { n: dup }); type = 'warn'; }
        showToast(msg, type, type === 'warn' ? 7000 : 4000);
      } catch (err) {
        console.error('[admin-app] Save roster failed:', err);
        showToast(t('toastSaveFail', { msg: errMsg(err) }), 'error');
      }
    });
  }

  /* ======================================================================
   * 10. TAB 2 — FUND
   * ==================================================================== */
  function visibleFund() {
    const q = CTEC.normText($('fundSearchInput')?.value || '');
    if (!q) return S.fund;
    return S.fund.filter((r) => {
      const hay = CTEC.normText(`${r.name} ${CTEC.getDeptLabel(r.dept, 'vi')} ${CTEC.getDeptLabel(r.dept, 'en')}`);
      return hay.includes(q);
    });
  }

  function statusPillHtml(i, st) {
    return `<button type="button" data-act="cycle" data-m="${i}" class="status-pill-btn w-full px-2 py-1 rounded-md border text-[10px] font-extrabold tracking-wide cursor-pointer ${STATUS_CLS[st] || STATUS_CLS.UNPAID}">${st}</button>`;
  }

  function fundRowHtml(r, idx) {
    const checked = S.selFund.has(r.uid);
    return `<tr data-uid="${r.uid}" class="group hover:bg-slate-50/70${checked ? ' row-selected' : ''}">
      <td class="py-1.5 px-2.5 text-center w-10 border-r border-slate-100">
        <input type="checkbox" data-sel class="w-4 h-4 rounded border-slate-400 text-emerald-600 focus:ring-emerald-500 cursor-pointer"${checked ? ' checked' : ''}>
      </td>
      <td class="py-1.5 px-3 text-center text-xs font-semibold text-slate-400 w-14 border-r border-slate-100">${idx + 1}</td>
      <td class="sticky-name-col bg-white py-1 px-2 border-r border-slate-100 min-w-[175px] sm:min-w-[210px]">
        <input type="text" data-field="name" value="${esc(r.name)}" class="sheet-cell-input font-semibold" autocomplete="off">
      </td>
      <td class="py-1 px-2 border-r border-slate-100 min-w-[200px]">
        <select data-field="dept" class="sheet-cell-input">${deptOptionsHtml(r.dept)}</select>
      </td>
      ${r.months.map((st, i) => `<td class="py-1 px-1.5 border-r border-slate-100 min-w-[84px]">${statusPillHtml(i, st)}</td>`).join('')}
      <td class="py-1 px-2 border-r border-slate-100 min-w-[160px]">
        <input type="text" data-field="note" value="${esc(r.note)}" class="sheet-cell-input" autocomplete="off">
      </td>
      <td class="py-1 px-3 text-center w-16">
        <button type="button" data-act="delete" title="${esc(t('deleteRowTitle'))}"
                class="w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    </tr>`;
  }

  function renderFundHead() {
    const head = $('fundEditorHead');
    if (!head) return;
    const labels = monthLabels();
    head.innerHTML = `<tr class="bg-slate-900 text-white text-xs font-bold uppercase tracking-wider">
      <th class="py-3 px-2.5 text-center w-10 border-r border-slate-800">
        <input type="checkbox" id="fundSelectAllCheckbox" onchange="toggleSelectAllFund(this.checked)"
               class="w-4 h-4 rounded border-slate-500 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
               title="${esc(t('selectAllTitle'))}">
      </th>
      <th class="py-3 px-3 text-center w-14 border-r border-slate-800">${esc(t('colNo'))}</th>
      <th class="sticky-name-col bg-slate-900 py-3 px-4 border-r border-slate-700 min-w-[175px] sm:min-w-[210px]">${esc(t('colFullName'))}</th>
      <th class="py-3 px-4 border-r border-slate-800 min-w-[200px]">${esc(t('colDeptFull'))}</th>
      ${labels.map((m, i) => `<th data-month="${i}" title="${esc(t('monthColTitle'))}" class="fund-month-th py-3 px-2 text-center border-r border-slate-800 min-w-[84px]">${esc(m)}</th>`).join('')}
      <th class="py-3 px-4 border-r border-slate-800 min-w-[160px]">${esc(t('colNote'))}</th>
      <th class="py-3 px-3 text-center w-16">${esc(t('colDelete'))}</th>
    </tr>`;
  }

  function updateFundStats() {
    const hs = CTEC.getHeadcountStats(S.fund.filter((r) => r.name.trim()).map((r) => ({ name: r.name, deptKey: r.dept })));
    const badge = $('badgeFundCount');
    if (badge) badge.textContent = String(hs.people);
  }

  function renderFundEditor() {
    const body = $('fundEditorBody');
    if (!body) return;
    renderFundHead();
    const vis = visibleFund();
    if (!vis.length) {
      const msg = S.fund.length ? t('emptySearch') : (S.fundLoaded ? t('emptyFund') : t('loading'));
      body.innerHTML = `<tr class="admin-empty-row"><td colspan="${MONTHS + 6}">${esc(msg)}</td></tr>`;
    } else {
      const indexOf = new Map(S.fund.map((r, i) => [r.uid, i]));
      body.innerHTML = vis.map((r) => fundRowHtml(r, indexOf.get(r.uid))).join('');
    }
    updateFundStats();
    syncSelectionUi('fund');
  }

  function paintStatusPill(btn, st) {
    btn.classList.remove(...STATUS_CLS_ALL);
    btn.classList.add(...(STATUS_CLS[st] || STATUS_CLS.UNPAID).split(' '));
    btn.textContent = st;
  }

  function bindFundEditor() {
    const body = $('fundEditorBody');
    if (body) {
      body.addEventListener('input', (e) => {
        const input = e.target.closest('input[data-field]');
        if (!input) return;
        const row = S.fund.find((x) => x.uid === input.closest('tr')?.dataset.uid);
        if (!row) return;
        row[input.dataset.field] = input.value;
        setDirty('fund');
        if (input.dataset.field === 'name') updateFundStats();
      });

      body.addEventListener('change', (e) => {
        const sel = e.target.closest('select[data-field]');
        if (!sel) return;
        const row = S.fund.find((x) => x.uid === sel.closest('tr')?.dataset.uid);
        if (!row) return;
        row[sel.dataset.field] = sel.value;
        setDirty('fund');
      });

      body.addEventListener('click', (e) => {
        if (handleSelectClick('fund', e)) return;

        const cyc = e.target.closest('button[data-act="cycle"]');
        if (cyc) {
          if (!requireAdminAuth()) return;
          const row = S.fund.find((x) => x.uid === cyc.closest('tr')?.dataset.uid);
          if (!row) return;
          const m = parseInt(cyc.dataset.m, 10);
          const next = STATUS_CYCLE[(STATUS_CYCLE.indexOf(row.months[m]) + 1) % STATUS_CYCLE.length];
          row.months[m] = next;
          paintStatusPill(cyc, next);
          setDirty('fund');
          return;
        }

        const del = e.target.closest('button[data-act="delete"]');
        if (!del) return;
        if (!requireAdminAuth()) return;
        const uid = del.closest('tr')?.dataset.uid;
        S.fund = S.fund.filter((x) => x.uid !== uid);
        S.selFund.delete(uid);
        setDirty('fund');
        renderFundEditor();
      });
    }

    // Bấm tiêu đề tháng → đặt tháng đó cho các dòng đang chọn (dùng giá trị ở ô chọn trạng thái hàng loạt)
    $('fundEditorHead')?.addEventListener('click', (e) => {
      const th = e.target.closest('th[data-month]');
      if (!th) return;
      if (!requireAdminAuth()) return;
      if (!S.selFund.size) return showToast(t('monthColHint'), 'info', 3000);
      const value = $('bulkFundStatusSelect')?.value || 'PAID';
      const m = parseInt(th.dataset.month, 10);
      let n = 0;
      for (const r of S.fund) {
        if (!S.selFund.has(r.uid)) continue;
        r.months[m] = value;
        n++;
      }
      setDirty('fund');
      renderFundEditor();
      showToast(t('toastBulkApplied', { n }), 'success', 2200);
    });

    ['bankStkInput', 'bankNameInput', 'bankAccountNameInput', 'bankQrInput'].forEach((id) => {
      $(id)?.addEventListener('input', () => setDirty('fund'));
    });
  }

  function applyBulkFundAllMonths() {
    if (!requireAdminAuth()) return;
    if (!S.selFund.size) return showToast(t('toastNoSelection'), 'warn', 2500);
    const value = $('bulkFundStatusSelect')?.value || 'PAID';
    let n = 0;
    for (const r of S.fund) {
      if (!S.selFund.has(r.uid)) continue;
      r.months = new Array(MONTHS).fill(value);
      n++;
    }
    setDirty('fund');
    renderFundEditor();
    showToast(t('toastBulkApplied', { n }), 'success', 2500);
  }

  function deleteSelectedFundRows() {
    if (!requireAdminAuth()) return;
    const n = S.selFund.size;
    if (!n) return showToast(t('toastNoSelection'), 'warn', 2500);
    if (!window.confirm(t('confirmDeleteRows', { n }))) return;
    S.fund = S.fund.filter((r) => !S.selFund.has(r.uid));
    S.selFund.clear();
    S.anchorFund = null;
    setDirty('fund');
    renderFundEditor();
    showToast(t('toastDeleted', { n }), 'success', 3000);
  }

  // Một người kiêm nhiều ban chỉ có MỘT dòng trong Fund: ưu tiên ban chuyên môn hơn Ban Chủ nhiệm
  function syncMembersFromRosterToFund() {
    if (!requireAdminAuth()) return;
    const people = new Map();
    for (const r of S.roster) {
      const name = normName(r.name);
      const key = nameKey(name);
      if (!key) continue;
      const cur = people.get(key);
      if (!cur) people.set(key, { name, dept: r.dept });
      else if (cur.dept === 'EXCUTIVE BOARD' && r.dept !== 'EXCUTIVE BOARD') cur.dept = r.dept;
    }
    if (!people.size) return showToast(t('toastSyncEmpty'), 'warn');

    const have = new Set(S.fund.map((r) => nameKey(r.name)).filter(Boolean));
    let added = 0;
    for (const [key, p] of people) {
      if (have.has(key)) continue;
      S.fund.push(makeFundRow({ name: p.name, dept: p.dept, months: [], note: '' }));
      added++;
    }

    let removed = 0;
    if ($('pruneMissingOnSyncCheckbox')?.checked) {
      const before = S.fund.length;
      S.fund = S.fund.filter((r) => people.has(nameKey(r.name)));
      removed = before - S.fund.length;
    }

    setDirty('fund');
    renderFundEditor();
    showToast(t('toastSynced', { added, removed, total: S.fund.length }), 'success', 5000);
  }

  function collectBank() {
    const v = (id) => String($(id)?.value || '').trim();
    const accountNumber = v('bankStkInput');
    const bankName = v('bankNameInput');
    const accountName = v('bankAccountNameInput');
    const qrHtml10k = v('bankQrInput');
    // Chưa từng có thông tin dạng cấu trúc và ô đang trống → không gửi để D1 giữ nguyên bản gốc
    if (!(accountNumber || bankName || accountName || qrHtml10k) && !S.bankStructured) return null;
    const base = { ...S.bankExtra };
    delete base.stk;
    delete base.qrUrl;
    return { ...base, accountNumber, bankName, accountName, qrHtml10k };
  }

  async function saveFundToD1() {
    if (!requireAdminAuth()) return;
    if (!S.fundLoaded) return showToast(t('errNotLoadedFund'), 'error');

    const rows = S.fund
      .map((r) => ({
        full_name: normName(r.name),
        department: r.dept,
        months: r.months.slice(0, MONTHS),
        note: String(r.note || '').trim()
      }))
      .filter((r) => r.full_name);
    if (!rows.length) return showToast(t('errEmptyFund'), 'error');

    const body = { rows, deadlines: S.deadlines.slice(0, MONTHS) };
    const bank = collectBank();
    if (bank) body.bankInfo = bank;

    await exclusive($('saveFundBtn'), async () => {
      try {
        const res = await CTEC.adminWorkerJson('/api/admin/fund/save', { method: 'POST', body });
        setDirty('fund', false);
        if (bank) { S.bankExtra = { ...bank }; S.bankStructured = true; }
        let msg = t('toastSavedFund', { n: res.count ?? rows.length });
        let type = 'success';
        if (res.unknownDept) { msg += ' ' + t('warnUnknownDept', { n: res.unknownDept }); type = 'warn'; }
        showToast(msg, type, type === 'warn' ? 7000 : 4000);
      } catch (err) {
        console.error('[admin-app] Save fund failed:', err);
        showToast(t('toastSaveFail', { msg: errMsg(err) }), 'error');
      }
    });
  }

  /* ======================================================================
   * 11. HẠN ĐÓNG QUỸ (2 WheelPicker: Tháng → Lưu tháng → Ngày → Lưu hạn nộp)
   * ==================================================================== */
  const MONTH_WHEEL = 'fundDeadlineMonthWheel';
  const DAY_WHEEL = 'fundDeadlineDayWheel';

  const monthOptions = () => monthLabels().map((label, i) => ({ value: String(i), label }));
  const dayOptions = () => {
    const out = [{ value: '0', label: t('dayNone') }];
    for (let d = 1; d <= 31; d++) out.push({ value: String(d), label: String(d) });
    return out;
  };

  function renderDeadlineSummary() {
    const head = $('deadlinesSummaryHead');
    const body = $('deadlinesSummaryBody');
    if (!head || !body) return;
    const labels = monthLabels();
    const th = 'py-1.5 px-2 font-bold text-slate-500 border-r border-slate-200';
    const td = 'py-1.5 px-2 font-extrabold border-r border-slate-200';
    head.innerHTML = `<tr class="bg-slate-100"><th class="${th} text-left">${esc(t('deadlineMonthHead'))}</th>${labels.map((l) => `<th class="${th}">${esc(l)}</th>`).join('')}</tr>`;
    body.innerHTML = `<tr><td class="${td} text-left text-slate-500">${esc(t('deadlineDayHead'))}</td>${S.deadlines
      .map((d) => `<td class="${td} ${d ? 'text-indigo-600' : 'text-slate-300'}">${d ? d : '—'}</td>`)
      .join('')}</tr>`;
  }

  function paintDayStep() {
    const unlocked = S.dlConfirmed;
    const trigger = $('fundDeadlineDayTrigger');
    if (trigger) {
      trigger.disabled = !unlocked;
      trigger.classList.toggle('opacity-50', !unlocked);
      trigger.classList.toggle('cursor-not-allowed', !unlocked);
    }
    const icon = $('fundDeadlineDayIcon');
    if (icon) icon.className = `fa-solid ${unlocked ? 'fa-chevron-down' : 'fa-lock'} text-[10px] opacity-60`;
    const label = $('fundDeadlineDayLabel');
    if (label) label.textContent = unlocked ? (S.dlDay ? String(S.dlDay) : t('dayNone')) : t('dayLockedLabel');
    const saveBtn = $('saveDeadlineDayBtn');
    if (saveBtn) saveBtn.disabled = !unlocked;

    const badge = $('deadlineDayLockBadge');
    if (badge) {
      badge.classList.toggle('bg-slate-200', !unlocked);
      badge.classList.toggle('text-slate-600', !unlocked);
      badge.classList.toggle('bg-emerald-100', unlocked);
      badge.classList.toggle('text-emerald-700', unlocked);
      const bi = badge.querySelector('i');
      if (bi) bi.className = `fa-solid ${unlocked ? 'fa-lock-open' : 'fa-lock'} text-[9px]`;
      const bs = badge.querySelector('span');
      if (bs) {
        bs.setAttribute('data-i18n', unlocked ? 'dayWheelUnlockedBadge' : 'dayWheelLockedBadge');
        bs.textContent = t(unlocked ? 'dayWheelUnlockedBadge' : 'dayWheelLockedBadge');
      }
    }
    const step2 = $('deadlineStep2Label');
    step2?.classList.toggle('text-indigo-600', unlocked);
    step2?.classList.toggle('text-slate-500', !unlocked);

    const status = $('deadlineStepStatus');
    if (status) {
      status.textContent = unlocked
        ? t('deadlineEditing', { month: monthLabels()[S.dlConfirmedMonth] })
        : '';
    }
  }

  function lockDayStep() {
    S.dlConfirmed = false;
    CTEC.closeAllWheels();
    paintDayStep();
  }

  function confirmDeadlineMonth() {
    if (!requireAdminAuth()) return;
    S.dlConfirmed = true;
    S.dlConfirmedMonth = S.dlMonth;
    S.dlDay = S.deadlines[S.dlMonth] || 0;
    CTEC.setWheelValue(DAY_WHEEL, String(S.dlDay));
    paintDayStep();
  }

  function saveDeadlineDay() {
    if (!requireAdminAuth()) return;
    if (!S.dlConfirmed) return;
    const m = S.dlConfirmedMonth;
    S.deadlines[m] = S.dlDay;
    setDirty('fund');
    renderDeadlineSummary();
    showToast(
      t('deadlineStaged', {
        month: monthLabels()[m],
        day: S.dlDay ? t('deadlineDayOf', { d: S.dlDay }) : t('deadlineDayCleared')
      }),
      'success',
      5000
    );
    lockDayStep();
  }

  function createDeadlineWheels() {
    CTEC.createWheelPicker({
      id: MONTH_WHEEL,
      listId: 'fundDeadlineMonthList',
      labelId: 'fundDeadlineMonthLabel',
      options: monthOptions(),
      onSelect: (val) => {
        S.dlMonth = parseInt(val, 10) || 0;
        if (S.dlConfirmed) lockDayStep();
      }
    });
    CTEC.setWheelValue(MONTH_WHEEL, '0');

    CTEC.createWheelPicker({
      id: DAY_WHEEL,
      listId: 'fundDeadlineDayList',
      labelId: 'fundDeadlineDayLabel',
      options: dayOptions(),
      onSelect: (val) => { S.dlDay = parseInt(val, 10) || 0; }
    });
    CTEC.setWheelValue(DAY_WHEEL, '0');
    paintDayStep();
  }

  /* ======================================================================
   * 12. WHEEL: MỞ "THÔNG MINH" (position: fixed để không bị bảng cuộn ngang cắt mất)
   * ==================================================================== */
  function openAdminWheelSmart(id, e) {
    CTEC.toggleWheel(id, e);
    const wrap = $(id);
    const pop = wrap?.querySelector('.wheel-popover');
    if (!pop || !pop.classList.contains('open')) return;
    const trigger = wrap.querySelector('.wheel-trigger') || wrap;
    const tr = trigger.getBoundingClientRect();

    pop.style.position = 'fixed';
    pop.style.right = 'auto';
    pop.style.marginTop = '0';
    pop.style.minWidth = `${Math.max(tr.width, 176)}px`;

    const w = pop.offsetWidth || 224;
    const h = pop.offsetHeight || 200;
    const left = Math.max(8, Math.min(tr.left, window.innerWidth - w - 8));
    let top = tr.bottom + 6;
    if (top + h > window.innerHeight - 8) top = Math.max(8, tr.top - h - 6);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function bindWheels() {
    $('fundDeadlineMonthTrigger')?.addEventListener('click', (e) => {
      if (!requireAdminAuth()) return;
      openAdminWheelSmart(MONTH_WHEEL, e);
    });
    $('fundDeadlineDayTrigger')?.addEventListener('click', (e) => {
      if (!requireAdminAuth() || !S.dlConfirmed) return;
      openAdminWheelSmart(DAY_WHEEL, e);
    });

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-wheel-done]')) { CTEC.closeAllWheels(); return; }
      if (!e.target.closest('.wheel-picker-wrap')) CTEC.closeAllWheels();
    });
    window.addEventListener('resize', () => CTEC.closeAllWheels());
    document.addEventListener('scroll', () => CTEC.closeAllWheels(), true);
  }

  /* ======================================================================
   * 13. NHẬP TỪ GOOGLE SHEET / DÁN TSV
   * ==================================================================== */
  function detectHasNoCol(rows) {
    if (!rows || !rows.length) return false;
    if (['stt', 'no', 'no.', '#'].includes(CTEC.normText(rows[0][0]))) return true;
    return rows.slice(0, 6).some((r) => /^\d+$/.test(String(r[0] ?? '').trim()));
  }

  const isHeaderName = (s) => HEADER_NAMES.has(CTEC.normText(s));

  function parseRosterGrid(grid) {
    const off = detectHasNoCol(grid) ? 1 : 0;
    const rows = [];
    let unknown = 0;
    for (const cells of grid) {
      const name = normName(cells[off]);
      if (!name || isHeaderName(name)) continue;
      const rawDept = String(cells[off + 1] ?? '').trim();
      let dept = CTEC.canonDept(rawDept, '');
      if (!dept) { dept = CTEC.DEFAULT_DEPT; if (rawDept) unknown++; }
      rows.push(makeRosterRow({
        name,
        dept,
        role: normalizeRole(cells[off + 2]),
        status: normalizeStatus(cells[off + 3])
      }));
    }
    return { rows, unknown };
  }

  function parseFundGrid(grid) {
    const off = detectHasNoCol(grid) ? 1 : 0;
    const start = off + 2;
    const rows = [];
    let unknown = 0;
    let deadlines = null;
    for (const cells of grid) {
      const isDeadline = [cells[0], cells[1], cells[2]].some((v) => RE_DEADLINE_ROW.test(CTEC.normText(v)));
      if (isDeadline) {
        deadlines = Array.from({ length: MONTHS }, (_, m) => CTEC.parseDeadlineDay(cells[start + m]));
        continue;
      }
      const name = normName(cells[off]);
      if (!name || isHeaderName(name)) continue;
      const rawDept = String(cells[off + 1] ?? '').trim();
      let dept = CTEC.canonDept(rawDept, '');
      if (!dept) { dept = CTEC.DEFAULT_DEPT; if (rawDept) unknown++; }
      rows.push(makeFundRow({
        name,
        dept,
        months: Array.from({ length: MONTHS }, (_, m) => cells[start + m]),
        note: cells[start + MONTHS] || ''
      }));
    }
    return { rows, unknown, deadlines };
  }

  function openSheetImportModal(kind) {
    if (!requireAdminAuth()) return;
    S.sheetKind = kind === 'fund' ? 'fund' : 'roster';
    const title = $('sheetImportTitle');
    if (title) title.textContent = t(S.sheetKind === 'fund' ? 'importTitleFund' : 'importTitleRoster');
    const hint = $('sheetImportHint');
    if (hint) hint.textContent = t(S.sheetKind === 'fund' ? 'importHintFund' : 'importHintRoster');
    if ($('sheetUrlInput')) $('sheetUrlInput').value = '';
    if ($('sheetPasteArea')) $('sheetPasteArea').value = '';
    $('sheetImportModal')?.classList.remove('hidden');
  }

  function closeSheetImportModal() {
    $('sheetImportModal')?.classList.add('hidden');
  }

  async function fetchFromGoogleSheetUrl() {
    if (!requireAdminAuth()) return;
    const url = String($('sheetUrlInput')?.value || '').trim();
    if (!url) return showToast(t('toastNoUrl'), 'warn');
    await exclusive($('fetchSheetUrlBtn'), async () => {
      try {
        const res = await CTEC.adminWorkerJson(`/api/admin/fetch-sheet?url=${encodeURIComponent(url)}`);
        if ($('sheetPasteArea')) $('sheetPasteArea').value = String(res.csv || '');
        showToast(t('toastFetched'), 'success');
      } catch (err) {
        console.error('[admin-app] Fetch sheet failed:', err);
        showToast(t('toastFetchFail', { msg: errMsg(err) }), 'error');
      }
    });
  }

  function applySheetImportToDraft() {
    if (!requireAdminAuth()) return;
    const raw = String($('sheetPasteArea')?.value || '');
    if (!raw.trim()) return showToast(t('toastNoImportData'), 'warn');
    const grid = CTEC.parseSheetPasteText(raw);
    const replace = Boolean($('sheetReplaceMode')?.checked);

    if (S.sheetKind === 'fund') {
      const { rows, unknown, deadlines } = parseFundGrid(grid);
      if (!rows.length) return showToast(t('toastNoImportRows'), 'warn');
      if (replace) {
        S.fund = rows;
      } else {
        for (const row of rows) {
          const hit = S.fund.find((x) => nameKey(x.name) === nameKey(row.name) && x.dept === row.dept);
          if (hit) { hit.months = row.months; hit.note = row.note; } else S.fund.push(row);
        }
      }
      if (deadlines) { S.deadlines = deadlines; renderDeadlineSummary(); }
      S.selFund.clear();
      S.fundLoaded = true;
      setDirty('fund');
      renderFundEditor();
      closeSheetImportModal();
      showToast(t('toastImported', { n: rows.length }) + (unknown ? ' ' + t('warnUnknownDept', { n: unknown }) : ''), unknown ? 'warn' : 'success', 6000);
      return;
    }

    const { rows, unknown } = parseRosterGrid(grid);
    if (!rows.length) return showToast(t('toastNoImportRows'), 'warn');
    S.roster = replace ? rows : S.roster.concat(rows);
    S.selRoster.clear();
    S.rosterLoaded = true;
    setDirty('roster');
    renderRosterEditor();
    closeSheetImportModal();
    showToast(t('toastImported', { n: rows.length }) + (unknown ? ' ' + t('warnUnknownDept', { n: unknown }) : ''), unknown ? 'warn' : 'success', 6000);
  }

  /* ======================================================================
   * 14. ĐỒNG BỘ SHEET GỐC & RESET D1
   * ==================================================================== */
  async function migrateFromWorkerSheets() {
    if (!requireAdminAuth()) return;
    const dirty = S.rosterDirty || S.fundDirty;
    if (!window.confirm((dirty ? t('confirmMigrateDirty') : '') + t('confirmMigrate'))) return;

    await exclusive($('migrateWorkerBtn'), async () => {
      try {
        const res = await CTEC.adminWorkerJson('/api/admin/migrate-from-sheet', { method: 'POST', body: {} });
        await loadRosterAndFund(true);
        showToast(t('toastMigrated', { r: res.rosterCount ?? 0, f: res.fundCount ?? 0 }), 'success', 5000);
      } catch (err) {
        console.error('[admin-app] Migrate failed:', err);
        showToast(t('toastMigrateFail', { msg: errMsg(err) }), 'error');
      }
    });
  }

  async function resetCurrentTabD1() {
    if (!requireAdminAuth()) return;
    const kind = S.tab === 'fund' ? 'fund' : 'roster';
    const word = 'RESET';
    const answer = window.prompt(t(kind === 'fund' ? 'promptResetFund' : 'promptResetRoster', { word }), '');
    if (answer === null) return;
    if (answer.trim().toUpperCase() !== word) return showToast(t('toastResetCancelled'), 'info', 2500);

    await exclusive($('resetD1Btn'), async () => {
      try {
        await CTEC.adminWorkerJson(`/api/admin/${kind}/save`, { method: 'POST', body: { rows: [], allowEmpty: true } });
        if (kind === 'fund') {
          S.fund = [];
          S.selFund.clear();
          setDirty('fund', false);
          renderFundEditor();
        } else {
          S.roster = [];
          S.selRoster.clear();
          setDirty('roster', false);
          renderRosterEditor();
        }
        showToast(t('toastResetOk', { kind: t(kind === 'fund' ? 'kindFund' : 'kindRoster') }), 'success');
      } catch (err) {
        console.error('[admin-app] Reset failed:', err);
        showToast(t('toastResetFail', { msg: errMsg(err) }), 'error');
      }
    });
  }

  /* ======================================================================
   * 15. TAB (Roster / Fund — Events & Radio do admin-events.js / admin-radio.js bọc thêm)
   * ==================================================================== */
  function paintResetTitle() {
    const btn = $('resetD1Btn');
    if (btn) btn.title = t(S.tab === 'fund' ? 'resetFundTitle' : 'resetRosterTitle');
  }

  function switchAdminTab(tab) {
    const isFund = tab === 'fund';
    S.tab = isFund ? 'fund' : 'roster';
    CTEC.closeAllWheels();

    $('panelRoster')?.classList.toggle('hidden', isFund);
    $('panelFund')?.classList.toggle('hidden', !isFund);

    [['roster', 'tabBtnRoster', 'badgeRosterCount'], ['fund', 'tabBtnFund', 'badgeFundCount']].forEach(([key, btnId, badgeId]) => {
      const active = key === S.tab;
      const btn = $(btnId);
      if (btn) {
        btn.classList.remove(...ALL_TAB_ON, ...TAB_OFF);
        btn.classList.add(...(active ? TAB_ON[key] : TAB_OFF));
        btn.setAttribute('aria-selected', String(active));
      }
      const badge = $(badgeId);
      if (badge) {
        badge.classList.remove(...BADGE_ON, ...BADGE_OFF);
        badge.classList.add(...(active ? BADGE_ON : BADGE_OFF));
      }
    });

    paintResetTitle();
    try { history.replaceState(null, '', `#${S.tab}`); } catch (_) { /* file:// */ }
  }

  const visibleTab = () => {
    if (!$('panelRoster')?.classList.contains('hidden')) return 'roster';
    if (!$('panelFund')?.classList.contains('hidden')) return 'fund';
    return null;
  };

  /* ======================================================================
   * 16. KHỞI TẠO
   * ==================================================================== */
  let initialized = false;

  function init() {
    if (initialized) return;
    initialized = true;
    injectStyles();
    populateBulkSelects();
    applyStaticI18n();
    paintLock();

    bindRosterEditor();
    bindFundEditor();
    bindWheels();
    createDeadlineWheels();
    renderRosterEditor();
    renderFundEditor();
    renderDeadlineSummary();

    $('adminAuthForm')?.addEventListener('submit', submitAdminAuthForm);
    $('sheetImportModal')?.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheetImportModal(); });

    document.addEventListener('keydown', (e) => {
      if (!((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')) return;
      const tab = visibleTab();
      if (!tab) return;
      e.preventDefault();
      if (tab === 'roster') saveRosterToD1(); else saveFundToD1();
    }, true);

    window.addEventListener('ctec:langchange', () => {
      applyStaticI18n();
      populateBulkSelects();
      paintLock();
      paintDayStep();
      paintResetTitle();
      CTEC.updateWheelOptions(MONTH_WHEEL, monthOptions(), true);
      renderRosterEditor();
      renderFundEditor();
      renderDeadlineSummary();
    });

    window.addEventListener('beforeunload', (e) => {
      if (!S.rosterDirty && !S.fundDirty) return;
      e.preventDefault();
      e.returnValue = '';
    });

    switchAdminTab(location.hash === '#fund' ? 'fund' : 'roster');
    loadRosterAndFund(true);
    autoAuth();
  }

  Object.assign(window, {
    requireAdminAuth,
    openAdminAuthModal,
    submitAdminAuthForm,
    openAdminWheelSmart,
    switchAdminTab,
    loadAllAdminData,
    resetCurrentTabD1,
    migrateFromWorkerSheets,
    renderRosterEditor,
    renderFundEditor,
    addRosterRow,
    saveRosterToD1,
    saveFundToD1,
    clearRosterSelection,
    clearFundSelection,
    toggleSelectAllRoster,
    toggleSelectAllFund,
    applyBulkRosterDept,
    applyBulkRosterRole,
    applyBulkRosterStatus,
    deleteSelectedRosterRows,
    applyBulkFundAllMonths,
    deleteSelectedFundRows,
    syncMembersFromRosterToFund,
    openSheetImportModal,
    closeSheetImportModal,
    fetchFromGoogleSheetUrl,
    applySheetImportToDraft,
    confirmDeadlineMonth,
    saveDeadlineDay
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
