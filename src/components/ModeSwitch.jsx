import { useLayoutEffect, useRef, useState } from 'react';
import { PRACTICE_MODES } from '../data/decks';

export default function ModeSwitch({ value, onChange, disabled }) {
  const wrapRef = useRef(null);
  const buttonsRef = useRef([]);
  const [thumbStyle, setThumbStyle] = useState({ left: 4, width: 0, ready: false });

  const activeIndex = Math.max(
    0,
    PRACTICE_MODES.findIndex((m) => m.id === value)
  );

  useLayoutEffect(() => {
    const updateThumb = () => {
      const btn = buttonsRef.current[activeIndex];
      if (!btn) return;
      setThumbStyle({
        left: btn.offsetLeft,
        width: btn.offsetWidth,
        ready: true,
      });
    };

    updateThumb();
    if (typeof ResizeObserver === 'undefined' || !wrapRef.current) return;
    const ro = new ResizeObserver(updateThumb);
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [activeIndex, value]);

  const moveFocus = (nextIdx) => {
    const wrapped = (nextIdx + PRACTICE_MODES.length) % PRACTICE_MODES.length;
    onChange(PRACTICE_MODES[wrapped].id);
    buttonsRef.current[wrapped]?.focus();
  };

  return (
    <div
      ref={wrapRef}
      className={`mode-switch ${disabled ? 'is-disabled' : ''}`}
      role="radiogroup"
      aria-label="Practice mode"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          moveFocus(activeIndex + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          moveFocus(activeIndex - 1);
        }
      }}
    >
      <span
        className={`mode-thumb ${thumbStyle.ready ? 'is-ready' : ''}`}
        aria-hidden="true"
        style={{
          transform: `translateX(${thumbStyle.left - 4}px)`,
          width: `${thumbStyle.width}px`,
        }}
      />
      {PRACTICE_MODES.map((mode, index) => {
        const isActive = mode.id === value;
        return (
          <button
            key={mode.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={disabled}
            data-sound="switch"
            ref={(el) => {
              buttonsRef.current[index] = el;
            }}
            className={`mode-option ${isActive ? 'is-active' : ''}`}
            onClick={() => onChange(mode.id)}
          >
            <span className="mode-emoji" aria-hidden="true">
              {mode.emoji}
            </span>
            <span className="mode-label">{mode.label}</span>
          </button>
        );
      })}
    </div>
  );
}
