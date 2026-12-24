import { useEffect, useState } from 'react';
import { loadRecordingBlob } from '../utils/storage';
import { formatDurationLabel, formatRelativeDate } from '../utils/time';

export default function DeckRail({
  customDecks,
  builtinDecks,
  activeDeckId,
  disabled,
  sessions,
  desktopOpen,
  mobileOpen,
  onToggleDesktop,
  onCloseMobile,
  onSelectDeck,
  onCreateDeck,
  onEditDeck,
  onCloneDeck,
  onQuickAddTopic,
  onReplaySessionTopic,
  onDeleteSession,
  onClearSessions,
}) {
  const [tab, setTab] = useState('decks'); // decks | sessions
  const [filter, setFilter] = useState('');
  const [quickTopic, setQuickTopic] = useState('');
  const [playingSessionId, setPlayingSessionId] = useState(null);
  const [playingUrl, setPlayingUrl] = useState(null);

  useEffect(() => {
    return () => {
      if (playingUrl) URL.revokeObjectURL(playingUrl);
    };
  }, [playingUrl]);

  const query = filter.trim().toLowerCase();
  const matchesFilter = (deck) => {
    if (!query) return true;
    if (deck.label.toLowerCase().includes(query)) return true;
    return deck.topics.some((t) => t.toLowerCase().includes(query));
  };

  const filteredCustom = customDecks.filter(matchesFilter);
  const filteredBuiltin = builtinDecks.filter(matchesFilter);
  const activeCustomDeck = customDecks.find((d) => d.id === activeDeckId);

  const handleTogglePlay = async (session) => {
    if (playingSessionId === session.id) {
      if (playingUrl) URL.revokeObjectURL(playingUrl);
      setPlayingUrl(null);
      setPlayingSessionId(null);
      return;
    }
    const blob = await loadRecordingBlob(session.id);
    if (!blob) return;
    if (playingUrl) URL.revokeObjectURL(playingUrl);
    const nextUrl = URL.createObjectURL(blob);
    setPlayingUrl(nextUrl);
    setPlayingSessionId(session.id);
  };

  const railContent = (isMobileDrawer) => (
    <aside className="deck-rail" aria-label="Topic decks and practice history">
      <div className="rail-header">
        <div className="rail-tabs" role="tablist" aria-label="Side panel view">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'decks'}
            className={`rail-tab ${tab === 'decks' ? 'is-active' : ''}`}
            onClick={() => setTab('decks')}
          >
            Decks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sessions'}
            className={`rail-tab ${tab === 'sessions' ? 'is-active' : ''}`}
            onClick={() => setTab('sessions')}
          >
            Sessions
            {sessions.length > 0 && <span className="rail-badge">{sessions.length}</span>}
          </button>
        </div>
        <button
          type="button"
          className="rail-collapse-btn"
          onClick={isMobileDrawer ? onCloseMobile : onToggleDesktop}
          aria-label={isMobileDrawer ? 'Close deck drawer' : 'Hide sidebar'}
          title={isMobileDrawer ? 'Close' : 'Hide sidebar'}
        >
          {isMobileDrawer ? '✕' : '«'}
        </button>
      </div>

      {tab === 'decks' ? (
        <div className="rail-body">
          <div className="rail-search-wrap">
            <input
              type="search"
              className="rail-search"
              placeholder="Filter decks or prompts…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label="Filter decks or prompts"
            />
          </div>

          <section className="rail-section">
            <div className="rail-section-head">
              <span className="rail-section-title">My Decks</span>
              <button
                type="button"
                className="rail-new-btn"
                disabled={disabled}
                onClick={onCreateDeck}
              >
                + New deck
              </button>
            </div>

            {filteredCustom.length === 0 ? (
              <p className="rail-empty">
                {query
                  ? 'No custom decks match.'
                  : 'Create your own deck for pitches, stories, or vocabulary.'}
              </p>
            ) : (
              <ul className="deck-list">
                {filteredCustom.map((deck) => {
                  const isActive = deck.id === activeDeckId;
                  return (
                    <li key={deck.id} className={`deck-item ${isActive ? 'is-active' : ''}`}>
                      <button
                        type="button"
                        className="deck-select-btn"
                        disabled={disabled}
                        onClick={() => {
                          onSelectDeck(deck.id);
                          onCloseMobile?.();
                        }}
                      >
                        <span className="deck-emoji" aria-hidden="true">
                          {deck.emoji}
                        </span>
                        <span className="deck-meta">
                          <span className="deck-name">{deck.label}</span>
                          <span className="deck-count">{deck.topics.length} prompts</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="deck-icon-btn"
                        disabled={disabled}
                        aria-label={`Edit ${deck.label}`}
                        title="Edit deck"
                        onClick={() => onEditDeck(deck)}
                      >
                        ✎
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {activeCustomDeck && (
              <form
                className="quick-add-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = quickTopic.trim();
                  if (!clean) return;
                  onQuickAddTopic(activeCustomDeck.id, clean);
                  setQuickTopic('');
                }}
              >
                <input
                  type="text"
                  className="quick-add-input"
                  placeholder={`Add prompt to "${activeCustomDeck.label}"…`}
                  value={quickTopic}
                  disabled={disabled}
                  onChange={(e) => setQuickTopic(e.target.value)}
                />
                <button
                  type="submit"
                  className="quick-add-btn"
                  disabled={disabled || !quickTopic.trim()}
                >
                  Add
                </button>
              </form>
            )}
          </section>

          <section className="rail-section">
            <div className="rail-section-head">
              <span className="rail-section-title">Studio Decks</span>
              <span className="rail-section-sub">{filteredBuiltin.length}</span>
            </div>

            <ul className="deck-list">
              {filteredBuiltin.map((deck) => {
                const isActive = deck.id === activeDeckId;
                return (
                  <li key={deck.id} className={`deck-item ${isActive ? 'is-active' : ''}`}>
                    <button
                      type="button"
                      className="deck-select-btn"
                      disabled={disabled}
                      onClick={() => {
                        onSelectDeck(deck.id);
                        onCloseMobile?.();
                      }}
                    >
                      <span className="deck-emoji" aria-hidden="true">
                        {deck.emoji}
                      </span>
                      <span className="deck-meta">
                        <span className="deck-name">{deck.label}</span>
                        <span className="deck-count">{deck.topics.length} prompts</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="deck-icon-btn"
                      disabled={disabled}
                      aria-label={`Copy ${deck.label} to My Decks`}
                      title="Customize a copy in My Decks"
                      onClick={() => onCloneDeck(deck)}
                    >
                      ⧉
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      ) : (
        <div className="rail-body">
          {sessions.length === 0 ? (
            <div className="rail-empty-box">
              <p className="rail-empty-title">No sessions logged yet</p>
              <p className="rail-empty">
                Spin a topic and finish a timer to save your audio playback, notes, and confidence rating here.
              </p>
            </div>
          ) : (
            <>
              <div className="rail-section-head">
                <span className="rail-section-title">Recent Practice</span>
                <button
                  type="button"
                  className="rail-clear-btn"
                  onClick={onClearSessions}
                >
                  Clear all
                </button>
              </div>
              <ul className="session-list">
                {sessions.map((s) => (
                  <li key={s.id} className="session-card">
                    <div className="session-top">
                      <span className="session-deck-pill">
                        {s.deckEmoji} {s.deckLabel}
                      </span>
                      <span className="session-date">{formatRelativeDate(s.createdAt)}</span>
                    </div>
                    <p className="session-topic">{s.topic}</p>
                    <div className="session-meta-row">
                      <span>{formatDurationLabel(s.durationSpoken)}</span>
                      {s.frameworkLabel && <span>· {s.frameworkLabel}</span>}
                      {s.rating > 0 && <span>· {'★'.repeat(s.rating)}</span>}
                    </div>
                    {s.notes && <p className="session-notes">{s.notes}</p>}

                    {playingSessionId === s.id && playingUrl && (
                      <audio
                        className="session-audio"
                        controls
                        autoPlay
                        src={playingUrl}
                      />
                    )}

                    <div className="session-actions">
                      {s.hasAudio && (
                        <button
                          type="button"
                          className="session-action-btn is-accent"
                          onClick={() => handleTogglePlay(s)}
                        >
                          {playingSessionId === s.id ? 'Hide player' : '▶ Listen back'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="session-action-btn"
                        disabled={disabled}
                        onClick={() => {
                          onReplaySessionTopic(s);
                          onCloseMobile?.();
                        }}
                      >
                        Practice again
                      </button>
                      <button
                        type="button"
                        className="session-action-btn is-muted"
                        aria-label="Delete session"
                        onClick={() => onDeleteSession(s.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </aside>
  );

  return (
    <>
      {desktopOpen && <div className="deck-rail-desktop">{railContent(false)}</div>}
      {mobileOpen && (
        <div
          className="deck-drawer-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <div className="deck-drawer-panel">{railContent(true)}</div>
        </div>
      )}
    </>
  );
}
