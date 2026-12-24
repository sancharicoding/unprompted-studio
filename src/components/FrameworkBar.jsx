import { useEffect, useId, useRef, useState } from 'react';
import { SPEAKING_FRAMEWORKS } from '../data/frameworks';

export default function FrameworkBar({ value, onChange, disabled }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();
  const active =
    SPEAKING_FRAMEWORKS.find((f) => f.id === value) || SPEAKING_FRAMEWORKS[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  return (
    <div className={`framework-subtle ${open ? 'is-open' : ''}`} ref={wrapRef}>
      <button
        type="button"
        className="framework-subtle-btn"
        ref={triggerRef}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="framework-subtle-k">Guide:</span>
        <span className="framework-subtle-v">{active.shortLabel}</span>
        <span className="framework-subtle-caret" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div
          id={menuId}
          className="niche-menu framework-up-menu"
          role="listbox"
          aria-label="Speaking framework"
        >
          {SPEAKING_FRAMEWORKS.map((fw) => {
            const isSelected = fw.id === value;
            return (
              <button
                key={fw.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`niche-option ${isSelected ? 'is-active' : ''}`}
                onClick={() => {
                  onChange(fw.id);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <span className="framework-opt-title">{fw.label}</span>
                <span className="framework-opt-desc">{fw.blurb}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
