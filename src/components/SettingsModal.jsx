import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatDurationLabel } from '../utils/time';

const SPEECH_STEPS = [30, 60, 90, 120, 180, 300, 420, 600];
const PREP_OPTIONS = [0, 10, 15, 30];

export default function SettingsModal({
  speechSeconds,
  researchSeconds,
  prepSeconds,
  recordMic,
  quickSpin,
  muted,
  onChangeSpeech,
  onChangeResearch,
  onChangePrep,
  onChangeRecordMic,
  onChangeQuickSpin,
  onChangeMuted,
  onExportData,
  onImportData,
  disabled,
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const fileInputRef = useRef(null);
  const titleId = useId();
  const speechId = useId();
  const researchId = useId();
  const muteId = useId();
  const micId = useId();
  const spinId = useId();

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, close]);

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  const speechIndex = Math.max(
    0,
    SPEECH_STEPS.findIndex((s) => s >= speechSeconds)
  );
  const researchMins = Math.round(researchSeconds / 60);

  return (
    <div className={`settings ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="settings-trigger"
        ref={triggerRef}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Studio settings"
        title="Studio settings"
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" />
          <path d="M19.4 13.05a7.4 7.4 0 0 0 0-2.1l1.7-1.32a.55.55 0 0 0 .13-.7l-1.7-2.94a.55.55 0 0 0-.66-.24l-2 .8a7.6 7.6 0 0 0-1.82-1.05l-.3-2.13A.55.55 0 0 0 14.2 3h-4.4a.55.55 0 0 0-.55.46l-.3 2.13a7.6 7.6 0 0 0-1.82 1.05l-2-.8a.55.55 0 0 0-.66.24L2.77 8.93a.55.55 0 0 0 .13.7L4.6 10.95a7.4 7.4 0 0 0 0 2.1l-1.7 1.32a.55.55 0 0 0-.13.7l1.7 2.94c.14.25.43.35.66.24l2-.8c.55.42 1.16.76 1.82 1.05l.3 2.13c.05.26.28.46.55.46h4.4c.27 0 .5-.2.55-.46l.3-2.13c.66-.29 1.27-.63 1.82-1.05l2 .8c.23.11.52 0 .66-.24l1.7-2.94a.55.55 0 0 0-.13-.7l-1.7-1.32Z" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            className="modal-overlay"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) close();
            }}
          >
            <div
              className="modal-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              ref={panelRef}
            >
              <header className="modal-head">
                <h2 className="modal-title" id={titleId}>
                  Studio Settings
                </h2>
                <p className="modal-blurb">
                  Tune timers, prep buffer, recording, and sound. Saved locally in your browser.
                </p>
              </header>

              <div className="duration-field">
                <div className="duration-head">
                  <label className="duration-label" htmlFor={speechId}>
                    Speech length
                  </label>
                  <span className="duration-value">
                    {formatDurationLabel(SPEECH_STEPS[speechIndex])}
                  </span>
                </div>
                <input
                  id={speechId}
                  className="duration-slider"
                  type="range"
                  min={0}
                  max={SPEECH_STEPS.length - 1}
                  step={1}
                  value={speechIndex}
                  onChange={(e) => onChangeSpeech(SPEECH_STEPS[Number(e.target.value)])}
                />
                <div className="duration-ends" aria-hidden="true">
                  <span>30 sec</span>
                  <span>10 min</span>
                </div>
              </div>

              <div className="duration-field">
                <div className="duration-head">
                  <span className="duration-label">Prep buffer</span>
                  <span className="duration-value">
                    {prepSeconds === 0 ? 'Instant' : `${prepSeconds} sec`}
                  </span>
                </div>
                <div className="prep-pills" role="group" aria-label="Prep buffer before speaking">
                  {PREP_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      className={`prep-pill ${prepSeconds === sec ? 'is-active' : ''}`}
                      onClick={() => onChangePrep(sec)}
                    >
                      {sec === 0 ? 'Off' : `${sec}s`}
                    </button>
                  ))}
                </div>
                <p className="duration-hint">
                  Optional breath before Off-the-cuff or Word sprint starts.
                </p>
              </div>

              <div className="duration-field">
                <div className="duration-head">
                  <label className="duration-label" htmlFor={researchId}>
                    Research timer
                  </label>
                  <span className="duration-value">{formatDurationLabel(researchMins * 60)}</span>
                </div>
                <input
                  id={researchId}
                  className="duration-slider"
                  type="range"
                  min={1}
                  max={60}
                  step={1}
                  value={researchMins}
                  onChange={(e) => onChangeResearch(Number(e.target.value) * 60)}
                />
                <div className="duration-ends" aria-hidden="true">
                  <span>1 min</span>
                  <span>60 min</span>
                </div>
              </div>

              <div className="settings-toggles">
                <label className="settings-check" htmlFor={micId}>
                  <input
                    id={micId}
                    type="checkbox"
                    checked={recordMic}
                    onChange={(e) => onChangeRecordMic(e.target.checked)}
                  />
                  <span>Record microphone for instant playback</span>
                </label>

                <label className="settings-check" htmlFor={spinId}>
                  <input
                    id={spinId}
                    type="checkbox"
                    checked={quickSpin}
                    onChange={(e) => onChangeQuickSpin(e.target.checked)}
                  />
                  <span>Quick spin animation (1.8s instead of 4.2s)</span>
                </label>

                <label className="settings-check" htmlFor={muteId}>
                  <input
                    id={muteId}
                    type="checkbox"
                    checked={muted}
                    onChange={(e) => onChangeMuted(e.target.checked)}
                  />
                  <span>Mute studio sound effects</span>
                </label>
              </div>

              <div className="settings-backup">
                <button type="button" className="btn secondary btn-sm" onClick={onExportData}>
                  Export custom decks
                </button>
                <button
                  type="button"
                  className="btn secondary btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Import JSON
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportData(file);
                    e.target.value = '';
                  }}
                />
              </div>

              <button type="button" className="btn primary modal-done" onClick={close}>
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
