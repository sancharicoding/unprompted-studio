import { useRef } from 'react';
import { PRACTICE_MODES } from '../data/decks';

export default function ModeSwitch({ value, onChange, disabled }) {
  const buttonsRef = useRef([]);
  const activeIndex = Math.max(
    0,
    PRACTICE_MODES.findIndex((m) => m.id === value)
  );

  const moveFocus = (nextIdx) => {
    const wrapped = (nextIdx + PRACTICE_MODES.length) % PRACTICE_MODES.length;
    onChange(PRACTICE_MODES[wrapped].id);
    buttonsRef.current[wrapped]?.focus();
  };

  return (
    <div
      className={`mode-switch ${disabled ? 'is-disabled' : ''}`}
      role="radiogroup"
      aria-label="Practice mode"
      style={{ '--count': PRACTICE_MODES.length }}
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
        className="mode-thumb"
        aria-hidden="true"
        style={{ '--i': activeIndex }}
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
