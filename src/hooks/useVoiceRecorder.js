import { useCallback, useEffect, useRef, useState } from 'react';

const FILLER_REGEX = /\b(um+|uh+|er+|ah+|like|you know|basically|actually|literally|sort of|kind of)\b/gi;

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported?.(type)) return type;
  }
  return '';
}

export function countFillers(text) {
  if (!text) return 0;
  const matches = text.match(FILLER_REGEX);
  return matches ? matches.length : 0;
}

export function countWords(text) {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function useVoiceRecorder() {
  const [status, setStatus] = useState('idle'); // idle | recording | paused | stopped | error
  const [errorMessage, setErrorMessage] = useState('');
  const [audioUrl, setAudioUrl] = useState(null);
  const [audioBlob, setAudioBlob] = useState(null);
  const [audioLevel, setAudioLevel] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [speechSupported] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  });

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const analyserRef = useRef(null);
  const audioCtxRef = useRef(null);
  const rafRef = useRef(null);
  const recognitionRef = useRef(null);
  const wantRecognitionRef = useRef(false);
  const urlRef = useRef(null);

  const stopMeter = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAudioLevel(0);
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
  }, []);

  const stopRecognition = useCallback(() => {
    wantRecognitionRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setInterimTranscript('');
  }, []);

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const clearRecording = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setAudioUrl(null);
    setAudioBlob(null);
    setTranscript('');
    setInterimTranscript('');
    setErrorMessage('');
    setStatus('idle');
  }, []);

  const startRecognition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      wantRecognitionRef.current = true;

      rec.onresult = (event) => {
        let finalChunk = '';
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) {
            finalChunk += res[0].transcript + ' ';
          } else {
            interim += res[0].transcript;
          }
        }
        if (finalChunk) {
          setTranscript((prev) => (prev + ' ' + finalChunk).trim());
        }
        setInterimTranscript(interim);
      };

      rec.onerror = () => {
        // Non-fatal: audio recording continues cleanly
      };

      rec.onend = () => {
        if (wantRecognitionRef.current) {
          try {
            rec.start();
          } catch {
            // ignore restart error
          }
        }
      };

      rec.start();
      recognitionRef.current = rec;
    } catch {
      // Ignore if SpeechRecognition cannot start
    }
  }, []);

  const start = useCallback(async () => {
    clearRecording();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMessage('Microphone recording is not supported in this browser.');
      setStatus('error');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const type = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        if (blob.size > 0) {
          if (urlRef.current) URL.revokeObjectURL(urlRef.current);
          const nextUrl = URL.createObjectURL(blob);
          urlRef.current = nextUrl;
          setAudioBlob(blob);
          setAudioUrl(nextUrl);
        }
        stopMeter();
        releaseStream();
        setStatus('stopped');
      };

      // Live audio level meter
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        const ctx = new Ctx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const tickMeter = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteTimeDomainData(dataArray);
          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const v = (dataArray[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / dataArray.length);
          setAudioLevel(Math.min(1, rms * 3.8));
          rafRef.current = requestAnimationFrame(tickMeter);
        };
        rafRef.current = requestAnimationFrame(tickMeter);
      }

      recorder.start(250);
      mediaRecorderRef.current = recorder;
      setStatus('recording');
      startRecognition();
      return true;
    } catch (err) {
      releaseStream();
      stopMeter();
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setErrorMessage(
        denied
          ? 'Mic permission denied. Timer still runs cleanly without recording.'
          : 'No microphone detected. Timer runs without recording.'
      );
      setStatus('error');
      return false;
    }
  }, [clearRecording, releaseStream, startRecognition, stopMeter]);

  const pause = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'recording') {
      rec.pause();
      setStatus('paused');
    }
    stopRecognition();
  }, [stopRecognition]);

  const resume = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state === 'paused') {
      rec.resume();
      setStatus('recording');
      startRecognition();
    }
  }, [startRecognition]);

  const stop = useCallback(() => {
    stopRecognition();
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    } else {
      stopMeter();
      releaseStream();
    }
  }, [releaseStream, stopMeter, stopRecognition]);

  useEffect(() => {
    return () => {
      stopRecognition();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopMeter();
      releaseStream();
      if (urlRef.current) {
        URL.revokeObjectURL(urlRef.current);
      }
    };
  }, [releaseStream, stopMeter, stopRecognition]);

  return {
    status,
    errorMessage,
    audioUrl,
    audioBlob,
    audioLevel,
    transcript: (transcript + (interimTranscript ? ' ' + interimTranscript : '')).trim(),
    speechSupported,
    start,
    pause,
    resume,
    stop,
    clearRecording,
  };
}
