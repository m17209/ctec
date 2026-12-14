/* ============================================================================
 * CTEC Photobooth — Neo-Brutalism + Squircle (Light & Dark Mode)
 * ========================================================================== */

.pb-format-bar {
  width: 100%;
}

.pb-format-list {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

@media (max-width: 860px) {
  .pb-format-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.pb-format-btn {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 0.9rem;
  background: var(--color-surface, #ffffff);
  color: var(--color-text, #023047);
  border: 2.5px solid #000000;
  border-radius: var(--nb-radius, 12px);
  box-shadow: 4px 4px 0 #000000;
  text-align: left;
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease, background-color 0.15s ease;
}

html.dark .pb-format-btn {
  border-color: #8ECAE6;
  box-shadow: 4px 4px 0 #FFB703;
}

.pb-format-btn:hover {
  transform: translate(-1px, -1px);
}

.pb-format-btn.is-active {
  background: var(--color-brand-gold, #FFB703);
  color: #000000;
}

html.dark .pb-format-btn.is-active {
  background: #FFB703;
  color: #000000;
  border-color: #000000;
  box-shadow: 4px 4px 0 #8ECAE6;
}

.pb-format-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.pb-format-meta strong {
  font-family: var(--font-display, 'Space Grotesk', sans-serif);
  font-size: 0.9rem;
  font-weight: 700;
}

.pb-format-meta small {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.7rem;
  opacity: 0.8;
}

/* Mini format icons */
.pb-format-icon {
  flex-shrink: 0;
  border: 2px solid currentColor;
  border-radius: 3px;
  background: rgba(142, 202, 230, 0.35);
}

.pb-icon-2x6 { width: 14px; height: 34px; }
.pb-icon-6x2 { width: 34px; height: 14px; }
.pb-icon-4x6 { width: 22px; height: 32px; }
.pb-icon-6x4 { width: 32px; height: 22px; }

/* Main two-column workspace */
.pb-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 1.25rem;
  align-items: start;
}

@media (max-width: 960px) {
  .pb-workspace {
    grid-template-columns: 1fr;
  }
}

.pb-card {
  background: var(--color-surface, #ffffff);
  color: var(--color-text, #023047);
  border: 2.5px solid #000000;
  border-radius: var(--nb-radius, 14px);
  box-shadow: 5px 5px 0 #000000;
  padding: 1rem;
}

html.dark .pb-card {
  border-color: #8ECAE6;
  box-shadow: 5px 5px 0 #FFB703;
}

/* Toolbar */
.pb-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.pb-toolbar-group {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  max-width: 100%;
}

.pb-select {
  height: 36px;
  max-width: 210px;
  padding: 0 0.6rem;
  font-size: 0.8rem;
  font-weight: 600;
  background: var(--color-bg, #FAF9F6);
  color: var(--color-text, #023047);
  border: 2px solid #000000;
  border-radius: 8px;
}

html.dark .pb-select {
  border-color: #8ECAE6;
}

.pb-select-sm {
  max-width: 68px;
}

.pb-tool-btn {
  height: 36px;
  padding: 0 0.65rem;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  font-weight: 700;
  background: var(--color-bg, #FAF9F6);
  color: var(--color-text, #023047);
  border: 2px solid #000000;
  border-radius: 8px;
  cursor: pointer;
}

html.dark .pb-tool-btn {
  border-color: #8ECAE6;
}

.pb-tool-btn.is-on {
  background: #A5DFFE;
  color: #000000;
}

/* Camera viewport */
.pb-viewport {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  background: #0b192c;
  border: 2.5px solid #000000;
  border-radius: 12px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}

html.dark .pb-viewport {
  border-color: #8ECAE6;
}

#cameraVideo {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

#cameraVideo.is-mirrored {
  transform: scaleX(-1);
}

.pb-guide-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.pb-guide-frame {
  border: 2px dashed rgba(255, 183, 3, 0.85);
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.28);
  border-radius: 6px;
  transition: width 0.2s ease, height 0.2s ease;
}

.pb-countdown {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-display, 'Space Grotesk', sans-serif);
  font-size: clamp(4rem, 12vw, 7rem);
  font-weight: 800;
  color: #FFB703;
  text-shadow: 4px 4px 0 #000000;
  background: rgba(2, 48, 71, 0.25);
  pointer-events: none;
  z-index: 5;
}

.pb-countdown.hidden {
  display: none;
}

.pb-flash {
  position: absolute;
  inset: 0;
  background: #ffffff;
  opacity: 0;
  pointer-events: none;
  z-index: 6;
}

.pb-flash.is-flashing {
  animation: pbFlashAnim 0.35s ease-out;
}

@keyframes pbFlashAnim {
  0% { opacity: 0.95; }
  100% { opacity: 0; }
}

.pb-cam-placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 1.5rem;
  text-align: center;
  color: #FAF9F6;
  background: rgba(2, 48, 71, 0.92);
  z-index: 4;
}

.pb-cam-placeholder.hidden {
  display: none;
}

/* Filter chips */
.pb-filter-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
  margin-top: 0.85rem;
}

.pb-filter-chip {
  padding: 0.35rem 0.75rem;
  font-size: 0.78rem;
  font-weight: 700;
  border: 2px solid #000000;
  border-radius: 999px;
  background: var(--color-bg, #FAF9F6);
  color: var(--color-text, #023047);
  cursor: pointer;
}

html.dark .pb-filter-chip {
  border-color: #8ECAE6;
}

.pb-filter-chip.is-active {
  background: #96EABC;
  color: #000000;
}

/* Capture buttons */
.pb-capture-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 0.85rem;
}

/* Captured slots strip */
.pb-slots-strip {
  margin-top: 1rem;
  padding-top: 0.85rem;
  border-top: 2px dashed rgba(2, 48, 71, 0.25);
}

html.dark .pb-slots-strip {
  border-top-color: rgba(142, 202, 230, 0.35);
}

.pb-slots-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.55rem;
}

.pb-progress-pill {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.75rem;
  font-weight: 700;
  padding: 2px 8px;
  border: 2px solid #000000;
  border-radius: 999px;
  background: #F1E3B8;
  color: #000000;
}

.pb-thumbs-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
}

.pb-thumb-slot {
  position: relative;
  aspect-ratio: 4 / 3;
  border: 2px solid #000000;
  border-radius: 8px;
  background: var(--color-bg, #FAF9F6);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
}

html.dark .pb-thumb-slot {
  border-color: #8ECAE6;
}

.pb-thumb-slot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pb-thumb-num {
  font-family: var(--font-mono, 'JetBrains Mono', monospace);
  font-size: 0.85rem;
  font-weight: 700;
  opacity: 0.55;
}

.pb-thumb-retake {
  position: absolute;
  bottom: 3px;
  right: 3px;
  font-size: 0.65rem;
  padding: 2px 5px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.75);
  color: #ffffff;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.pb-thumb-slot:hover .pb-thumb-retake {
  opacity: 1;
}

/* Right column: Result & PNG Overlay */
.pb-result-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.pb-section-title {
  font-family: var(--font-display, 'Space Grotesk', sans-serif);
  font-size: 1.1rem;
  font-weight: 700;
}

.pb-badge {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 9px;
  border: 2px solid #000000;
  border-radius: 999px;
  background: #A5DFFE;
  color: #000000;
  white-space: nowrap;
}

.pb-badge.is-custom {
  background: #96EABC;
}

.pb-overlay-box {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.85rem;
}

.pb-upload-label {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.55rem 0.85rem;
  font-size: 0.82rem;
  font-weight: 700;
  border: 2px dashed #000000;
  border-radius: 10px;
  background: var(--color-bg, #FAF9F6);
  color: var(--color-text, #023047);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

html.dark .pb-upload-label {
  border-color: #8ECAE6;
}

.pb-upload-label:hover {
  background: #F1E3B8;
  color: #000000;
}

.pb-clear-overlay {
  width: 38px;
  height: 38px;
  border: 2px solid #000000;
  border-radius: 10px;
  background: #EEA8AD;
  color: #000000;
  cursor: pointer;
}

.pb-clear-overlay.hidden {
  display: none;
}

.pb-canvas-wrap {
  width: 100%;
  min-height: 260px;
  max-height: 520px;
  padding: 0.75rem;
  background: repeating-conic-gradient(rgba(2, 48, 71, 0.06) 0% 25%, transparent 0% 50%) 50% / 16px 16px;
  border: 2px solid #000000;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

html.dark .pb-canvas-wrap {
  border-color: #8ECAE6;
}

#resultCanvas {
  max-width: 100%;
  max-height: 480px;
  width: auto;
  height: auto;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
  background: #ffffff;
}

.pb-export-actions {
  display: flex;
  gap: 0.6rem;
  margin-top: 0.85rem;
}

.pb-export-actions button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* Print stylesheet: print only the composed photo */
@media print {
  body * {
    visibility: hidden !important;
  }
  #resultCanvas,
  .pb-canvas-wrap {
    visibility: visible !important;
    position: fixed !important;
    inset: 0 !important;
    margin: auto !important;
    border: none !important;
    box-shadow: none !important;
    background: none !important;
    max-width: 100% !important;
    max-height: 100% !important;
  }
}
