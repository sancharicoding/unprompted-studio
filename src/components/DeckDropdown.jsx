import { useEffect, useId, useRef, useState } from 'react';

export default function DeckDropdown({
  customDecks,
  builtinDecks,
  activeDeck,
  disabled,
  onSelectDeck,
  onCreateDeck,
  onOpenSidebar,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = useId();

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

  const handleSelect = (id) => {
    onSelectDeck(id);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className={`niche-select ${open ? 'is-open' : ''}`} ref={wrapRef}>
      <button
        type="button"
        className="niche-trigger"
        ref={triggerRef}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="niche-emoji" aria-hidden="true">
          {activeDeck.emoji}
        </span>
        <span className="niche-label">{activeDeck.label}</span>
        <span className="niche-caret" aria-hidden="true" />
      </button>

      {open && (
        <div
          id={menuId}
          className="niche-menu"
          role="listbox"
          aria-label="Choose topic deck"
        >
          {customDecks.length > 0 && (
            <div className="niche-group-label">My Decks</div>
          )}
          {customDecks.map((deck) => {
            const isSelected = deck.id === activeDeck.id;
            return (
              <button
                key={deck.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`niche-option niche-option-row ${isSelected ? 'is-active' : ''}`}
                onClick={() => handleSelect(deck.id)}
              >
                <span className="niche-emoji" aria-hidden="true">
                  {deck.emoji}
                </span>
                <span className="niche-label">{deck.label}</span>
              </button>
            );
          })}

          <div className="niche-group-label">Topics</div>
          {builtinDecks.map((deck) => {
            const isSelected = deck.id === activeDeck.id;
            return (
              <button
                key={deck.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`niche-option niche-option-row ${isSelected ? 'is-active' : ''}`}
                onClick={() => handleSelect(deck.id)}
              >
                <span className="niche-emoji" aria-hidden="true">
                  {deck.emoji}
                </span>
                <span className="niche-label">{deck.label}</span>
              </button>
            );
          })}

          <div className="niche-menu-footer">
            <button
              type="button"
              className="niche-footer-btn"
              onClick={() => {
                setOpen(false);
                onCreateDeck();
              }}
            >
              + New custom deck
            </button>
            <button
              type="button"
              className="niche-footer-btn is-muted"
              onClick={() => {
                setOpen(false);
                onOpenSidebar();
              }}
            >
              Manage all &amp; history
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
