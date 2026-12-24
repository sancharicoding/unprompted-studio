import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';

const EMOJI_CHOICES = ['✨', '🎤', '📖', '⚡', '🧠', '🚀', '🎯', '💼', '🔥', '🌱', '🧩', '🎙️'];

export default function DeckEditorModal({ deck, onSave, onDelete, onClose }) {
  const isEditing = Boolean(deck?.id);
  const [label, setLabel] = useState(deck?.label || '');
  const [emoji, setEmoji] = useState(deck?.emoji || '✨');
  const [rawTopics, setRawTopics] = useState((deck?.topics || []).join('\n'));
  const [error, setError] = useState('');
  const titleId = useId();
  const nameId = useId();
  const topicsId = useId();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const parsedTopics = rawTopics
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanLabel = label.trim();
    if (!cleanLabel) {
      setError('Give your deck a short name.');
      return;
    }
    if (parsedTopics.length === 0) {
      setError('Add at least one prompt or topic (one per line).');
      return;
    }
    onSave({
      id: deck?.id || `custom-${Date.now()}`,
      label: cleanLabel,
      emoji,
      isCustom: true,
      topics: parsedTopics,
    });
  };

  return createPortal(
    <div
      className="modal-overlay"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel modal-wide" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="modal-head">
          <h2 className="modal-title" id={titleId}>
            {isEditing ? 'Edit Custom Deck' : 'New Topic Deck'}
          </h2>
          <p className="modal-blurb">
            Build your own deck for pitches, interview stories, daily vocabulary, or personal ideas.
          </p>
        </header>

        <form onSubmit={handleSubmit} className="deck-form">
          <div className="deck-form-row">
            <div className="deck-field">
              <span className="duration-label">Icon</span>
              <div className="emoji-grid" role="group" aria-label="Choose deck emoji">
                {EMOJI_CHOICES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`emoji-chip ${emoji === item ? 'is-active' : ''}`}
                    onClick={() => setEmoji(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="deck-field">
            <label className="duration-label" htmlFor={nameId}>
              Deck name
            </label>
            <input
              id={nameId}
              className="studio-input"
              type="text"
              placeholder="e.g., My Startup Pitch, Interview Stories, Sharp Words"
              value={label}
              onChange={(e) => {
                setLabel(e.target.value);
                setError('');
              }}
              autoFocus
            />
          </div>

          <div className="deck-field">
            <div className="duration-head">
              <label className="duration-label" htmlFor={topicsId}>
                Topics (one per line)
              </label>
              <span className="deck-count-badge">{parsedTopics.length} prompts</span>
            </div>
            <textarea
              id={topicsId}
              className="studio-textarea"
              rows={8}
              placeholder={'My 60-second product pitch\nWhy our team wins\nThe hardest trade-off I made'}
              value={rawTopics}
              onChange={(e) => {
                setRawTopics(e.target.value);
                setError('');
              }}
            />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-actions-row">
            {isEditing && onDelete && (
              <button
                type="button"
                className="btn danger-ghost"
                onClick={() => onDelete(deck.id)}
              >
                Delete deck
              </button>
            )}
            <div className="modal-actions-right">
              <button type="button" className="btn ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn primary">
                {isEditing ? 'Save deck' : 'Create deck'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
