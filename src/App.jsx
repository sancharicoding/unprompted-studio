import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DeckDropdown from './components/DeckDropdown';
import DeckEditorModal from './components/DeckEditorModal';
import DeckRail from './components/DeckRail';
import FrameworkBar from './components/FrameworkBar';
import ModeSwitch from './components/ModeSwitch';
import SettingsModal from './components/SettingsModal';
import TimerOverlay from './components/TimerOverlay';
import {
  BUILTIN_DECKS,
  DEFAULT_CUSTOM_DECKS,
  PRACTICE_MODES,
  pickRandom,
  pickWordSprintCues,
} from './data/decks';
import { getFramework } from './data/frameworks';
import { useVoiceRecorder } from './hooks/useVoiceRecorder';
import {
  playLandingChime,
  playPrepEndCue,
  playSpinTick,
  playTimerComplete,
  playUiTap,
  setMuted as setAudioMuted,
  warmAudio,
} from './utils/audio';
import {
  deleteRecordingBlob,
  readBool,
  readJSON,
  readNumber,
  saveRecordingBlob,
  writeBool,
  writeJSON,
  writeNumber,
} from './utils/storage';
import { formatDurationLabel } from './utils/time';

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function buildSpinPlan(currentIndex, len) {
  if (len <= 1) return { totalSteps: 1, landIndex: 0 };
  const loops = 3 + Math.floor(Math.random() * 2);
  const offset = 1 + Math.floor(Math.random() * (len - 1));
  const totalSteps = loops * len + offset;
  return {
    totalSteps,
    landIndex: (currentIndex + totalSteps) % len,
  };
}

export default function App() {
  const [mode, setMode] = useState('off-the-cuff');
  const [customDecks, setCustomDecks] = useState(() =>
    readJSON('custom_decks', DEFAULT_CUSTOM_DECKS)
  );
  const [activeDeckId, setActiveDeckId] = useState(() => {
    const saved = readJSON('active_deck_id', null);
    return saved || 'pitching';
  });
  const [frameworkId, setFrameworkId] = useState(() =>
    readJSON('framework_id', 'what-so-now')
  );

  // Settings
  const [speechSeconds, setSpeechSeconds] = useState(() =>
    readNumber('speech_seconds', 60, 30, 600)
  );
  const [researchSeconds, setResearchSeconds] = useState(() =>
    readNumber('research_seconds', 600, 60, 3600)
  );
  const [prepSeconds, setPrepSeconds] = useState(() =>
    readNumber('prep_seconds', 0, 0, 60)
  );
  const [recordMic, setRecordMic] = useState(() => readBool('record_mic', true));
  const [quickSpin, setQuickSpin] = useState(() => readBool('quick_spin_v2', true));
  const [muted, setMuted] = useState(() => readBool('muted', false));
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() =>
    readBool('sidebar_open_v2', false)
  );

  // Sessions history
  const [sessions, setSessions] = useState(() => readJSON('sessions', []));

  // UI state
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [deckModalState, setDeckModalState] = useState(null);
  const [toast, setToast] = useState('');

  const allDecks = useMemo(() => [...customDecks, ...BUILTIN_DECKS], [customDecks]);
  const activeDeck = useMemo(
    () => allDecks.find((d) => d.id === activeDeckId) || allDecks[0],
    [allDecks, activeDeckId]
  );

  // Reel & spin state
  const [displayTopic, setDisplayTopic] = useState(() =>
    pickRandom(activeDeck.topics)
  );
  const [landedTopic, setLandedTopic] = useState(null);
  const [wordCues, setWordCues] = useState(() => pickWordSprintCues(3));
  const [spinning, setSpinning] = useState(false);
  const [spinTickKey, setSpinTickKey] = useState(0);

  const topicIndexRef = useRef(
    Math.max(0, activeDeck.topics.indexOf(displayTopic))
  );
  const topicsRef = useRef(activeDeck.topics);
  topicsRef.current = activeDeck.topics;

  const spinRafRef = useRef(null);
  const spinTimeoutRef = useRef(null);

  // Timer overlay state
  const [phase, setPhase] = useState('idle'); // idle | prep | research | ready | speech | done
  const [paused, setPaused] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(speechSeconds);
  const [totalPhaseSeconds, setTotalPhaseSeconds] = useState(speechSeconds);
  const [actualSpokenSeconds, setActualSpokenSeconds] = useState(0);
  const [researchNotes, setResearchNotes] = useState('');

  const timerIntervalRef = useRef(null);
  const endTimestampRef = useRef(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const speechElapsedMsRef = useRef(0);
  const lastTickMsRef = useRef(0);

  const recorder = useVoiceRecorder();

  // Persist preferences
  useEffect(() => writeJSON('custom_decks', customDecks), [customDecks]);
  useEffect(() => writeJSON('active_deck_id', activeDeckId), [activeDeckId]);
  useEffect(() => writeJSON('framework_id', frameworkId), [frameworkId]);
  useEffect(() => writeNumber('speech_seconds', speechSeconds), [speechSeconds]);
  useEffect(() => writeNumber('research_seconds', researchSeconds), [researchSeconds]);
  useEffect(() => writeNumber('prep_seconds', prepSeconds), [prepSeconds]);
  useEffect(() => writeBool('record_mic', recordMic), [recordMic]);
  useEffect(() => writeBool('quick_spin_v2', quickSpin), [quickSpin]);
  useEffect(() => writeBool('sidebar_open_v2', desktopSidebarOpen), [desktopSidebarOpen]);
  useEffect(() => {
    setAudioMuted(muted);
    writeBool('muted', muted);
  }, [muted]);
  useEffect(() => writeJSON('sessions', sessions), [sessions]);

  const showToast = useCallback((msg) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const isOverlayOpen = phase !== 'idle';
  const isBusy = spinning || isOverlayOpen;
  const currentTopic = landedTopic || displayTopic;

  const stopTimerInterval = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  const beginSpeechPhase = useCallback(async () => {
    stopTimerInterval();
    setPhase('speech');
    setPaused(false);
    setTotalPhaseSeconds(speechSeconds);
    setRemainingSeconds(speechSeconds);
    setActualSpokenSeconds(0);
    speechElapsedMsRef.current = 0;
    lastTickMsRef.current = Date.now();
    endTimestampRef.current = Date.now() + speechSeconds * 1000;

    if (recordMic) {
      await recorder.start();
    } else {
      recorder.clearRecording();
    }

    timerIntervalRef.current = setInterval(() => {
      if (pausedRef.current) {
        lastTickMsRef.current = Date.now();
        return;
      }
      const now = Date.now();
      speechElapsedMsRef.current += now - lastTickMsRef.current;
      lastTickMsRef.current = now;
      setActualSpokenSeconds(Math.round(speechElapsedMsRef.current / 1000));

      const rem = Math.max(0, Math.ceil((endTimestampRef.current - now) / 1000));
      setRemainingSeconds(rem);
      if (rem <= 0) {
        stopTimerInterval();
        recorder.stop();
        playTimerComplete();
        setPhase('done');
      }
    }, 100);
  }, [recordMic, recorder, speechSeconds, stopTimerInterval]);

  const beginPrepPhase = useCallback(() => {
    stopTimerInterval();
    setPhase('prep');
    setPaused(false);
    setTotalPhaseSeconds(prepSeconds);
    setRemainingSeconds(prepSeconds);
    endTimestampRef.current = Date.now() + prepSeconds * 1000;

    timerIntervalRef.current = setInterval(() => {
      if (pausedRef.current) return;
      const rem = Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000));
      setRemainingSeconds(rem);
      if (rem <= 0) {
        stopTimerInterval();
        playPrepEndCue();
        beginSpeechPhase();
      }
    }, 100);
  }, [beginSpeechPhase, prepSeconds, stopTimerInterval]);

  const beginResearchPhase = useCallback(() => {
    stopTimerInterval();
    setPhase('research');
    setPaused(false);
    setTotalPhaseSeconds(researchSeconds);
    setRemainingSeconds(researchSeconds);
    endTimestampRef.current = Date.now() + researchSeconds * 1000;

    timerIntervalRef.current = setInterval(() => {
      if (pausedRef.current) return;
      const rem = Math.max(0, Math.ceil((endTimestampRef.current - Date.now()) / 1000));
      setRemainingSeconds(rem);
      if (rem <= 0) {
        stopTimerInterval();
        playTimerComplete();
        setPhase('ready');
      }
    }, 100);
  }, [researchSeconds, stopTimerInterval]);

  const startPractice = useCallback(() => {
    if (!currentTopic || isBusy) return;
    warmAudio();
    if (!landedTopic) {
      setLandedTopic(displayTopic);
    }
    setResearchNotes('');
    if (mode === 'deep-research') {
      beginResearchPhase();
    } else if (prepSeconds > 0) {
      beginPrepPhase();
    } else {
      beginSpeechPhase();
    }
  }, [
    beginPrepPhase,
    beginResearchPhase,
    beginSpeechPhase,
    currentTopic,
    displayTopic,
    isBusy,
    landedTopic,
    mode,
    prepSeconds,
  ]);

  const handleTogglePause = useCallback(() => {
    if (phaseRef.current !== 'speech' && phaseRef.current !== 'research') return;
    if (!pausedRef.current) {
      setPaused(true);
      if (phaseRef.current === 'speech') recorder.pause();
    } else {
      endTimestampRef.current = Date.now() + remainingSeconds * 1000;
      lastTickMsRef.current = Date.now();
      setPaused(false);
      if (phaseRef.current === 'speech') recorder.resume();
    }
  }, [recorder, remainingSeconds]);

  const handleAddThirtySeconds = useCallback(() => {
    if (phaseRef.current !== 'speech') return;
    endTimestampRef.current += 30000;
    setRemainingSeconds((prev) => prev + 30);
    setTotalPhaseSeconds((prev) => prev + 30);
  }, []);

  const handleFinishSpeechEarly = useCallback(() => {
    stopTimerInterval();
    const spoken = Math.max(1, Math.round(speechElapsedMsRef.current / 1000));
    setActualSpokenSeconds(spoken);
    recorder.stop();
    setPhase('done');
  }, [recorder, stopTimerInterval]);

  const handleCloseOverlay = useCallback(() => {
    stopTimerInterval();
    recorder.stop();
    recorder.clearRecording();
    setPaused(false);
    setPhase('idle');
  }, [recorder, stopTimerInterval]);

  const handleSpin = useCallback(() => {
    if (spinning || isOverlayOpen) return;
    const pool = topicsRef.current;
    if (!pool || pool.length === 0) return;

    warmAudio();
    setSpinning(true);
    setLandedTopic(null);
    if (mode === 'word-sprint') {
      setWordCues(pickWordSprintCues(3));
    }

    if (spinRafRef.current !== null) cancelAnimationFrame(spinRafRef.current);
    if (spinTimeoutRef.current !== null) clearTimeout(spinTimeoutRef.current);

    const len = pool.length;
    const startIdx = topicIndexRef.current % len;
    const { totalSteps, landIndex } = buildSpinPlan(startIdx, len);
    const durationMs = quickSpin ? 1800 : 4800;
    const startTime = performance.now();
    let lastStep = -1;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      if (spinRafRef.current !== null) {
        cancelAnimationFrame(spinRafRef.current);
        spinRafRef.current = null;
      }
      if (spinTimeoutRef.current !== null) {
        clearTimeout(spinTimeoutRef.current);
        spinTimeoutRef.current = null;
      }
      topicIndexRef.current = landIndex;
      const chosen = pool[landIndex];
      setDisplayTopic(chosen);
      setLandedTopic(chosen);
      setSpinning(false);
      playLandingChime();
    };

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = easeOutCubic(t);
      const step = Math.min(totalSteps, Math.floor(eased * totalSteps));
      if (step !== lastStep) {
        const idx = (startIdx + step) % len;
        topicIndexRef.current = idx;
        setDisplayTopic(pool[idx]);
        setSpinTickKey((k) => k + 1);
        playSpinTick(1 - t * 0.6);
        lastStep = step;
      }
      if (t < 1) {
        spinRafRef.current = requestAnimationFrame(tick);
      } else {
        finish();
      }
    };

    spinRafRef.current = requestAnimationFrame(tick);
    spinTimeoutRef.current = setTimeout(finish, durationMs + 300);
  }, [isOverlayOpen, mode, quickSpin, spinning]);

  const handleSelectMode = (nextMode) => {
    if (isBusy || nextMode === mode) return;
    setMode(nextMode);
    if (
      nextMode === 'deep-research' &&
      !activeDeck.isCustom &&
      activeDeck.id !== 'deep-research' &&
      activeDeck.id !== 'history' &&
      activeDeck.id !== 'literature'
    ) {
      const drDeck = BUILTIN_DECKS.find((d) => d.id === 'deep-research');
      if (drDeck) {
        setActiveDeckId(drDeck.id);
        const nextTopic = pickRandom(drDeck.topics);
        topicIndexRef.current = Math.max(0, drDeck.topics.indexOf(nextTopic));
        setDisplayTopic(nextTopic);
        setLandedTopic(null);
      }
    } else if (nextMode === 'word-sprint') {
      setWordCues(pickWordSprintCues(3));
      if (!activeDeck.isCustom && activeDeck.id === 'deep-research') {
        const wsDeck = BUILTIN_DECKS.find((d) => d.id === 'word-sprint');
        if (wsDeck) {
          setActiveDeckId(wsDeck.id);
          const nextTopic = pickRandom(wsDeck.topics);
          topicIndexRef.current = Math.max(0, wsDeck.topics.indexOf(nextTopic));
          setDisplayTopic(nextTopic);
          setLandedTopic(null);
        }
      }
    }
  };

  const handleSelectDeck = (deckId) => {
    if (isBusy) return;
    const found = allDecks.find((d) => d.id === deckId);
    if (!found) return;
    setActiveDeckId(found.id);
    const nextTopic = pickRandom(found.topics);
    topicIndexRef.current = Math.max(0, found.topics.indexOf(nextTopic));
    setDisplayTopic(nextTopic);
    setLandedTopic(null);

    if (!found.isCustom && found.modeHint && found.modeHint !== mode) {
      setMode(found.modeHint);
      if (found.modeHint === 'word-sprint') {
        setWordCues(pickWordSprintCues(3));
      }
    }
    if (found.defaultFramework) {
      setFrameworkId(found.defaultFramework);
    }
  };

  const handleSaveSession = useCallback(
    async ({ rating, notes, transcript, wpm, fillerCount }) => {
      const id = `sess-${Date.now()}`;
      let hasAudio = false;
      if (recorder.audioBlob) {
        hasAudio = await saveRecordingBlob(id, recorder.audioBlob);
      }
      const fw = getFramework(frameworkId);
      const entry = {
        id,
        createdAt: new Date().toISOString(),
        topic: currentTopic,
        deckId: activeDeck.id,
        deckLabel: activeDeck.label,
        deckEmoji: activeDeck.emoji,
        mode,
        frameworkId,
        frameworkLabel: fw.shortLabel,
        durationSpoken: actualSpokenSeconds || speechSeconds,
        rating,
        notes,
        transcript,
        wpm,
        fillerCount,
        hasAudio,
      };
      setSessions((prev) => [entry, ...prev].slice(0, 60));
      showToast('Session saved');
    },
    [
      activeDeck,
      actualSpokenSeconds,
      currentTopic,
      frameworkId,
      mode,
      recorder.audioBlob,
      showToast,
      speechSeconds,
    ]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      const isTyping =
        tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable;

      if (e.key === 'Escape' && isOverlayOpen) {
        e.preventDefault();
        handleCloseOverlay();
        return;
      }
      if (isTyping || deckModalState) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isOverlayOpen) {
          handleTogglePause();
        } else if (!spinning) {
          handleSpin();
        }
      } else if (e.key === 'Enter' && !isOverlayOpen && !spinning) {
        e.preventDefault();
        startPractice();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [
    deckModalState,
    handleCloseOverlay,
    handleSpin,
    handleTogglePause,
    isOverlayOpen,
    spinning,
    startPractice,
  ]);

  // Tactile click sounds on every interactive button, option, radio, or tab
  useEffect(() => {
    const onGlobalClick = (e) => {
      const target = e.target?.closest?.(
        'button:not(:disabled), [role="option"], [role="radio"], [role="tab"]'
      );
      if (!target) return;
      const soundType = target.getAttribute('data-sound');
      if (soundType === 'none') return;
      if (soundType === 'switch' || soundType === 'confirm' || soundType === 'back') {
        playUiTap(soundType);
        return;
      }
      const role = target.getAttribute('role');
      if (role === 'radio' || role === 'tab') {
        playUiTap('switch');
      } else {
        playUiTap('tap');
      }
    };
    document.addEventListener('click', onGlobalClick, true);
    return () => document.removeEventListener('click', onGlobalClick, true);
  }, []);

  // Custom deck CRUD
  const handleSaveDeck = (savedDeck) => {
    setCustomDecks((prev) => {
      const exists = prev.some((d) => d.id === savedDeck.id);
      if (exists) {
        return prev.map((d) => (d.id === savedDeck.id ? savedDeck : d));
      }
      return [savedDeck, ...prev];
    });
    setActiveDeckId(savedDeck.id);
    const nextTopic = pickRandom(savedDeck.topics);
    topicIndexRef.current = Math.max(0, savedDeck.topics.indexOf(nextTopic));
    setDisplayTopic(nextTopic);
    setLandedTopic(null);
    setDeckModalState(null);
    showToast(`Saved "${savedDeck.label}"`);
  };

  const handleDeleteDeck = (deckId) => {
    setCustomDecks((prev) => prev.filter((d) => d.id !== deckId));
    if (activeDeckId === deckId) {
      setActiveDeckId('pitching');
      const fallback = BUILTIN_DECKS[0];
      setDisplayTopic(pickRandom(fallback.topics));
      setLandedTopic(null);
    }
    setDeckModalState(null);
    showToast('Deck deleted');
  };

  const handleCloneDeck = (deck) => {
    const copy = {
      id: `custom-${Date.now()}`,
      label: `${deck.label} (Mine)`,
      emoji: deck.emoji,
      isCustom: true,
      topics: [...deck.topics],
    };
    setCustomDecks((prev) => [copy, ...prev]);
    setActiveDeckId(copy.id);
    setDeckModalState({ mode: 'edit', deck: copy });
  };

  const handleQuickAddTopic = (deckId, promptText) => {
    setCustomDecks((prev) =>
      prev.map((d) =>
        d.id === deckId ? { ...d, topics: [...d.topics, promptText] } : d
      )
    );
    setDisplayTopic(promptText);
    setLandedTopic(promptText);
    showToast('Prompt added');
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      customDecks,
      sessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unprompted-studio-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported custom decks & history');
  };

  const handleImportData = async (file) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const importedDecks = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.customDecks)
          ? parsed.customDecks
          : [];
      const valid = importedDecks
        .filter((d) => d && typeof d.label === 'string' && Array.isArray(d.topics) && d.topics.length > 0)
        .map((d, idx) => ({
          id: `custom-${Date.now()}-${idx}`,
          label: d.label.trim(),
          emoji: d.emoji || '✨',
          isCustom: true,
          topics: d.topics.map((t) => String(t).trim()).filter(Boolean),
        }));
      if (valid.length === 0) {
        showToast('No valid decks found in JSON');
        return;
      }
      setCustomDecks((prev) => [...valid, ...prev]);
      setActiveDeckId(valid[0].id);
      showToast(`Imported ${valid.length} deck${valid.length > 1 ? 's' : ''}`);
    } catch {
      showToast('Could not parse JSON file');
    }
  };

  const handleDeleteSession = async (sessionId) => {
    await deleteRecordingBlob(sessionId);
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleClearSessions = async () => {
    for (const s of sessions) {
      if (s.hasAudio) await deleteRecordingBlob(s.id);
    }
    setSessions([]);
    showToast('Session history cleared');
  };

  const handleToggleSound = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    setAudioMuted(nextMuted);
    if (!nextMuted) {
      warmAudio();
      playLandingChime();
    }
  };

  const handleOpenSidebar = () => {
    if (window.innerWidth <= 980) {
      setMobileDrawerOpen(true);
    } else {
      setDesktopSidebarOpen(true);
    }
  };

  const activeModeObj = PRACTICE_MODES.find((m) => m.id === mode) || PRACTICE_MODES[0];
  const startLabel =
    mode === 'deep-research'
      ? `Start ${formatDurationLabel(researchSeconds)} research`
      : `Start ${formatDurationLabel(speechSeconds)} timer`;

  return (
    <div className={`studio-shell ${desktopSidebarOpen ? 'has-sidebar' : 'sidebar-hidden'}`}>
      <div className="atmosphere" aria-hidden="true" />

      <DeckRail
        customDecks={customDecks}
        builtinDecks={BUILTIN_DECKS}
        activeDeckId={activeDeck.id}
        disabled={isBusy}
        sessions={sessions}
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileDrawerOpen}
        onToggleDesktop={() => setDesktopSidebarOpen((v) => !v)}
        onCloseMobile={() => setMobileDrawerOpen(false)}
        onSelectDeck={handleSelectDeck}
        onCreateDeck={() => setDeckModalState({ mode: 'new' })}
        onEditDeck={(deck) => setDeckModalState({ mode: 'edit', deck })}
        onCloneDeck={handleCloneDeck}
        onQuickAddTopic={handleQuickAddTopic}
        onReplaySessionTopic={(sess) => {
          setDisplayTopic(sess.topic);
          setLandedTopic(sess.topic);
          if (sess.mode) setMode(sess.mode);
          if (sess.frameworkId) setFrameworkId(sess.frameworkId);
          showToast('Prompt loaded');
        }}
        onDeleteSession={handleDeleteSession}
        onClearSessions={handleClearSessions}
      />

      <div className="studio-main">
        {!desktopSidebarOpen && (
          <button
            type="button"
            className="sidebar-show-btn desktop-only-btn"
            onClick={() => setDesktopSidebarOpen(true)}
            aria-label="Open decks and history"
            title="My Decks & Session History"
          >
            <span aria-hidden="true">☰</span>
            <span>My Decks</span>
          </button>
        )}
        <button
          type="button"
          className="sidebar-show-btn mobile-only-btn"
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Open decks and history"
        >
          <span aria-hidden="true">☰</span>
          <span>Decks</span>
        </button>

        <header className="brand" inert={isOverlayOpen ? '' : undefined}>
          <p className="brand-mark">Unprompted</p>
          <h1 className="brand-line">
            speaking practice
            {sessions.length > 0 && ` · ${sessions.length} ${sessions.length === 1 ? 'rep' : 'reps'}`}
          </h1>
        </header>

        <main className="stage" inert={isOverlayOpen ? '' : undefined}>
          <div className="controls">
            <ModeSwitch value={mode} onChange={handleSelectMode} disabled={isBusy} />
            <p className="mode-blurb">{activeModeObj.blurb}</p>

            <DeckDropdown
              customDecks={customDecks}
              builtinDecks={BUILTIN_DECKS}
              activeDeck={activeDeck}
              disabled={isBusy}
              onSelectDeck={handleSelectDeck}
              onCreateDeck={() => setDeckModalState({ mode: 'new' })}
              onOpenSidebar={handleOpenSidebar}
            />
          </div>

          <section
            className={`reel ${spinning ? 'is-spinning' : ''} ${landedTopic ? 'is-landed' : ''}`}
            aria-label="Topic reel"
          >
            <p className="reel-eyebrow">
              {spinning ? 'Drawing…' : landedTopic ? 'Your topic' : 'Ready'}
            </p>
            <p className="reel-phrase" key={spinTickKey}>
              {displayTopic}
            </p>

            {mode === 'word-sprint' && !spinning && (
              <div className="stage-cues" aria-label="Word sprint anchor words">
                {wordCues.map((w) => (
                  <span key={w} className="stage-cue-chip">
                    {w}
                  </span>
                ))}
              </div>
            )}
          </section>

          <p className="sr-only" aria-live="polite">
            {landedTopic ? `Your topic: ${landedTopic}` : ''}
          </p>

          <div className="actions">
            <button
              type="button"
              className="btn primary"
              onClick={handleSpin}
              disabled={isBusy}
            >
              {spinning ? 'Spinning…' : landedTopic ? 'Spin again' : 'Spin'}
            </button>
            <button
              type="button"
              className="btn secondary"
              data-sound="confirm"
              onClick={startPractice}
              disabled={isBusy}
            >
              {startLabel}
            </button>

            <SettingsModal
              speechSeconds={speechSeconds}
              researchSeconds={researchSeconds}
              prepSeconds={prepSeconds}
              recordMic={recordMic}
              quickSpin={quickSpin}
              muted={muted}
              onChangeSpeech={setSpeechSeconds}
              onChangeResearch={setResearchSeconds}
              onChangePrep={setPrepSeconds}
              onChangeRecordMic={setRecordMic}
              onChangeQuickSpin={setQuickSpin}
              onChangeMuted={setMuted}
              onExportData={handleExportData}
              onImportData={handleImportData}
              disabled={isBusy}
            />

            <button
              type="button"
              className={`settings-trigger sound-trigger ${muted ? 'is-muted' : ''}`}
              data-sound="none"
              onClick={handleToggleSound}
              disabled={isBusy}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              title={muted ? 'Sound off (click to enable)' : 'Sound on (click to mute)'}
            >
              {muted ? (
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                  <path d="m22 9-6 6" />
                  <path d="m16 9 6 6" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
            </button>
          </div>

          <FrameworkBar
            value={frameworkId}
            onChange={setFrameworkId}
            disabled={isBusy}
          />
        </main>
      </div>

      {isOverlayOpen && (
        <TimerOverlay
          phase={phase}
          paused={paused}
          mode={mode}
          topic={currentTopic}
          wordCues={wordCues}
          frameworkId={frameworkId}
          remainingSeconds={remainingSeconds}
          totalPhaseSeconds={totalPhaseSeconds}
          speechTargetSeconds={speechSeconds}
          actualSpokenSeconds={actualSpokenSeconds}
          researchNotes={researchNotes}
          onChangeResearchNotes={setResearchNotes}
          recorder={recorder}
          recordMicEnabled={recordMic}
          onTogglePause={handleTogglePause}
          onAddThirtySeconds={handleAddThirtySeconds}
          onSkipPrep={beginSpeechPhase}
          onFinishResearch={() => {
            stopTimerInterval();
            setPhase('ready');
          }}
          onStartSpeechFromReady={beginSpeechPhase}
          onFinishSpeechEarly={handleFinishSpeechEarly}
          onSaveSession={handleSaveSession}
          onRetryTopic={() => {
            if (prepSeconds > 0 && mode !== 'deep-research') {
              beginPrepPhase();
            } else {
              beginSpeechPhase();
            }
          }}
          onSpinNext={() => {
            handleCloseOverlay();
            setTimeout(() => handleSpin(), 80);
          }}
          onClose={handleCloseOverlay}
        />
      )}

      {deckModalState && (
        <DeckEditorModal
          deck={deckModalState.mode === 'edit' ? deckModalState.deck : null}
          onSave={handleSaveDeck}
          onDelete={deckModalState.mode === 'edit' ? handleDeleteDeck : null}
          onClose={() => setDeckModalState(null)}
        />
      )}

      {toast && (
        <div className="studio-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
