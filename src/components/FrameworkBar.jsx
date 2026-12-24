import { SPEAKING_FRAMEWORKS } from '../data/frameworks';

export default function FrameworkBar({ value, onChange, disabled }) {
  const active = SPEAKING_FRAMEWORKS.find((f) => f.id === value) || SPEAKING_FRAMEWORKS[0];

  return (
    <div className="framework-wrap">
      <div className="framework-pills" role="radiogroup" aria-label="Speaking framework">
        {SPEAKING_FRAMEWORKS.map((fw) => {
          const isActive = fw.id === value;
          return (
            <button
              key={fw.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              disabled={disabled}
              className={`framework-pill ${isActive ? 'is-active' : ''}`}
              onClick={() => onChange(fw.id)}
              title={fw.blurb}
            >
              {fw.shortLabel}
            </button>
          );
        })}
      </div>
      <p className="framework-blurb">{active.blurb}</p>
    </div>
  );
}
