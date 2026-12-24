import { useEffect, useRef, useState } from 'react';
import { getFramework, getStageProgressIndex } from '../data/frameworks';
import { countFillers, countWords } from '../hooks/useVoiceRecorder';
import { formatDurationLabel, formatMMSS } from '../utils/time';

export default function TimerOverlay({
  phase, // prep | research | ready | speech | done
  paused,
  mode,
  topic,
  wordCues,
  frameworkId,
  remainingSeconds,
  totalPhaseSeconds,
  speechTargetSeconds,
  actualSpokenSeconds,
  researchNotes,
  onChangeResearchNotes,
  recorder,
  recordMicEnabled,
  onTogglePause,
  onAddThirtySeconds,
  onSkipPrep,
  onFinishResearch,
  onStartSpeechFromReady,
  onFinishSpeechEarly,
  onSaveSession,
  onRetryTopic,
  onSpinNext,
  onClose,
}) {
  const [rating, setRating] = useState(0);
  const [reflection, setReflection] = useState('');
  const [saved, setSaved] = useState(false);
  const primaryBtnRef = useRef(null);

  useEffect(() => {
    primaryBtnRef.current?.focus();
  }, [phase]);

  useEffect(() => {
    setSaved(false);
    setRating(0);
    setReflection('');
  }, [topic, phase === 'prep' || phase === 'speech' || phase === 'research']);

  const fw = getFramework(frameworkId);
  const isPrep = phase === 'prep';
  const isResearch = phase === 'research';
  const isReady = phase === 'ready';
  const isSpeech = phase === 'speech';
  const isDone = phase === 'done';

  const progress =
    isReady || totalPhaseSeconds <= 0
      ? 0
      : Math.min(1, Math.max(0, 1 - remainingSeconds / totalPhaseSeconds));

  const stages = fw.stages || [];
  const activeStagesCount =
    (isSpeech || isDone) && stages.length > 0
      ? getStageProgressIndex(remainingSeconds, totalPhaseSeconds, stages.length, isDone)
      : 0;
  const activeStage =
    activeStagesCount > 0 && stages[activeStagesCount - 1]
      ? stages[activeStagesCount - 1]
      : null;

  const activeWordCueIndex =
    mode === 'word-sprint' && wordCues.length > 0
      ? isDone
        ? wordCues.length
        : isSpeech
          ? Math.min(wordCues.length - 1, Math.floor(progress * wordCues.length))
          : -1
      : -1;

  const wordsSpoken = countWords(recorder.transcript);
  const fillerCount = countFillers(recorder.transcript);
  const wpm =
    actualSpokenSeconds >= 8 && wordsSpoken > 0
      ? Math.round((wordsSpoken / actualSpokenSeconds) * 60)
      : null;

  const handleSave = (afterAction) => {
    if (!saved) {
      onSaveSession({
        rating,
        notes: reflection.trim() || researchNotes.trim(),
        transcript: recorder.transcript,
        wpm,
        fillerCount,
      });
      setSaved(true);
    }
    afterAction?.();
  };

  const phaseTitle = isPrep
    ? 'Prep breath'
    : isResearch
      ? 'Researching'
      : isReady
        ? 'Ready to speak'
        : isDone
          ? 'Session review'
          : mode === 'word-sprint'
            ? 'Word sprint'
            : 'Speaking';

  const ringClass = isResearch
    ? 'is-research'
    : isPrep
      ? 'is-prep'
      : isDone
        ? 'is-done'
        : 'is-live';

  const micAuraScale = isSpeech && recorder.status === 'recording' ? 1 + recorder.audioLevel * 0.14 : 1;
  const micAuraOpacity = isSpeech && recorder.status === 'recording' ? 0.18 + recorder.audioLevel * 0.45 : 0;

  return (
    <div
      className={`timer-overlay ${ringClass} ${paused ? 'is-paused' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={phaseTitle}
    >
      <div className="timer-overlay-inner">
        <div className="timer-top-meta">
          <span className="timer-phase-badge">{phaseTitle}</span>
          {isSpeech && recordMicEnabled && (
            <span className={`mic-pill ${recorder.status === 'recording' ? 'is-hot' : ''}`}>
              <span className="mic-dot" aria-hidden="true" />
              {recorder.status === 'recording'
                ? 'Recording'
                : recorder.status === 'paused'
                  ? 'Mic paused'
                  : recorder.status === 'error'
                    ? 'Mic off'
                    : 'Mic ready'}
            </span>
          )}
        </div>

        <h2 className="timer-topic">{topic}</h2>

        {/* Word Sprint Surprise Anchor Words */}
        {mode === 'word-sprint' && wordCues.length > 0 && !isDone && (
          <div className="word-cues-bar" aria-label="Anchor words to weave in">
            <span className="word-cues-label">Weave in:</span>
            <div className="word-cues-list">
              {wordCues.map((word, idx) => {
                const stateClass = isPrep
                  ? 'is-upcoming'
                  : idx < activeWordCueIndex
                    ? 'is-used'
                    : idx === activeWordCueIndex
                      ? 'is-current'
                      : 'is-upcoming';
                return (
                  <span key={word} className={`word-cue-pill ${stateClass}`}>
                    {word}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Speaking Framework Stages */}
        {stages.length > 0 && (isPrep || isSpeech) && (
          <div className="framework-stage-block">
            <ol
              className="speech-stages"
              style={{ '--stage-cols': stages.length }}
              aria-label={`${fw.label} stages`}
            >
              {stages.map((st, idx) => {
                const isHit = isSpeech && idx < activeStagesCount;
                const isCurrent = isSpeech && idx === activeStagesCount - 1;
                return (
                  <li
                    key={`${st.label}-${idx}`}
                    className={`speech-stage ${isCurrent ? 'is-current' : isHit ? 'is-hit' : 'is-pending'}`}
                  >
                    <span className="speech-stage-label">{st.label}</span>
                  </li>
                );
              })}
            </ol>
            {activeStage && <p className="stage-cue-line">{activeStage.cue}</p>}
            {isPrep && (
              <p className="stage-cue-line">
                Framework: <strong>{fw.label}</strong> — find your opening line.
              </p>
            )}
          </div>
        )}

        {/* Countdown Ring (hidden in 'done' review mode so player & notes shine) */}
        {!isDone && (
          <div className="timer-ring-wrap">
            <div
              className="timer-mic-aura"
              aria-hidden="true"
              style={{
                transform: `scale(${micAuraScale})`,
                opacity: micAuraOpacity,
              }}
            />
            <div className="timer-ring" style={{ '--p': progress }} role="timer">
              <div className="timer-ring-center">
                <span className="timer-digits">{formatMMSS(remainingSeconds)}</span>
                <span className="timer-substatus">
                  {paused
                    ? 'Paused'
                    : isPrep
                      ? 'Gather thoughts'
                      : isResearch
                        ? 'Research & outline'
                        : isReady
                          ? 'Take a breath'
                          : 'Speak'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Live speech transcript / filler pill when SpeechRecognition is available */}
        {isSpeech && wordsSpoken > 0 && (
          <p className="live-metrics-line" aria-live="off">
            <span>{wordsSpoken} words</span>
            {wpm && <span>· ~{wpm} wpm</span>}
            {fillerCount > 0 && <span>· {fillerCount} filler{fillerCount === 1 ? '' : 's'}</span>}
          </p>
        )}

        {isSpeech && recorder.errorMessage && (
          <p className="mic-warning">{recorder.errorMessage}</p>
        )}

        {/* Deep Research Scratchpad */}
        {(isResearch || isReady || (isSpeech && researchNotes.trim())) && (
          <div className="scratchpad-wrap">
            <label className="scratchpad-label" htmlFor="research-scratchpad">
              {isResearch ? 'Quick outline (carried into your speech)' : 'Your outline'}
            </label>
            <textarea
              id="research-scratchpad"
              className="scratchpad-textarea"
              rows={isSpeech ? 3 : 4}
              readOnly={isSpeech}
              placeholder="Jot 3 crisp bullets: Hook, Core Insight, Concrete Example…"
              value={researchNotes}
              onChange={(e) => onChangeResearchNotes(e.target.value)}
            />
          </div>
        )}

        {isReady && (
          <p className="timer-next">
            Up next: {formatDurationLabel(speechTargetSeconds)} to speak ({fw.shortLabel}).
          </p>
        )}

        {/* Post-Speech Review & Audio Playback */}
        {isDone && (
          <div className="review-panel">
            <div className="review-metrics">
              <div className="review-stat">
                <span className="review-stat-val">{formatDurationLabel(actualSpokenSeconds)}</span>
                <span className="review-stat-lbl">Spoken</span>
              </div>
              <div className="review-stat">
                <span className="review-stat-val">{fw.shortLabel}</span>
                <span className="review-stat-lbl">Framework</span>
              </div>
              {wpm && (
                <div className="review-stat">
                  <span className="review-stat-val">{wpm} wpm</span>
                  <span className="review-stat-lbl">Pace</span>
                </div>
              )}
              {wordsSpoken > 0 && (
                <div className="review-stat">
                  <span className="review-stat-val">{fillerCount}</span>
                  <span className="review-stat-lbl">Fillers</span>
                </div>
              )}
            </div>

            {recorder.audioUrl ? (
              <div className="playback-card">
                <div className="playback-head">
                  <span className="playback-title">Listen back to yourself</span>
                  <a
                    className="playback-download"
                    href={recorder.audioUrl}
                    download={`unprompted-${Date.now()}.webm`}
                  >
                    Download audio
                  </a>
                </div>
                <audio className="playback-audio" controls src={recorder.audioUrl} />
              </div>
            ) : (
              <p className="playback-empty">
                {recorder.errorMessage ||
                  (recordMicEnabled
                    ? 'No audio captured for this take.'
                    : 'Mic recording is off — enable it in Settings to hear yourself back.')}
              </p>
            )}

            {recorder.transcript && (
              <details className="transcript-details">
                <summary>View rough transcript ({wordsSpoken} words)</summary>
                <p className="transcript-body">{recorder.transcript}</p>
              </details>
            )}

            <div className="review-reflection">
              <div className="rating-row">
                <span className="duration-label">How crisp did it feel?</span>
                <div className="rating-stars" role="group" aria-label="Confidence rating">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      className={`rating-star ${rating >= num ? 'is-active' : ''}`}
                      onClick={() => setRating(num)}
                      aria-label={`Rate ${num} out of 5`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                className="scratchpad-textarea"
                rows={2}
                placeholder="Quick note: What landed? What would you tighten on take two?"
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="timer-actions">
          {isPrep && (
            <>
              <button
                type="button"
                className="btn primary"
                ref={primaryBtnRef}
                onClick={onSkipPrep}
              >
                Start speaking now
              </button>
              <button type="button" className="btn ghost" onClick={onClose}>
                Close
              </button>
            </>
          )}

          {isResearch && (
            <>
              <button
                type="button"
                className="btn primary"
                ref={primaryBtnRef}
                onClick={onFinishResearch}
              >
                Done researching
              </button>
              <button type="button" className="btn secondary" onClick={onTogglePause}>
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button type="button" className="btn ghost" onClick={onClose}>
                Close
              </button>
            </>
          )}

          {isReady && (
            <>
              <button
                type="button"
                className="btn primary"
                ref={primaryBtnRef}
                onClick={onStartSpeechFromReady}
              >
                I’m ready to speak
              </button>
              <button type="button" className="btn ghost" onClick={onClose}>
                Close
              </button>
            </>
          )}

          {isSpeech && (
            <>
              <button
                type="button"
                className="btn secondary"
                ref={primaryBtnRef}
                onClick={onTogglePause}
              >
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button type="button" className="btn secondary" onClick={onAddThirtySeconds}>
                +30s
              </button>
              <button type="button" className="btn primary" onClick={onFinishSpeechEarly}>
                Finish &amp; listen back
              </button>
              <button type="button" className="btn ghost" onClick={onClose}>
                Cancel
              </button>
            </>
          )}

          {isDone && (
            <>
              <button
                type="button"
                className="btn primary"
                ref={primaryBtnRef}
                onClick={() => handleSave(onSpinNext)}
              >
                Save &amp; spin next
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={() => handleSave(onRetryTopic)}
              >
                Retry same topic
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => handleSave(onClose)}
              >
                Save &amp; close
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
