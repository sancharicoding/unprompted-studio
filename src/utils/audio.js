let audioCtx = null;
let isMuted = false;

export function setMuted(muted) {
  isMuted = Boolean(muted);
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  return audioCtx;
}

function withReadyAudio(fn) {
  if (isMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'running') {
    fn(ctx);
  } else {
    ctx.resume()
      .then(() => {
        if (!isMuted && ctx.state === 'running') {
          fn(ctx);
        }
      })
      .catch(() => {});
  }
}

export function warmAudio() {
  if (isMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

// Unlock AudioContext on first user interaction anywhere on the page
if (typeof window !== 'undefined') {
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { once: true, passive: true });
  window.addEventListener('keydown', unlock, { once: true, passive: true });
}

function playTone(ctx, freq, startTime, duration, type, peakGain, destination) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playSpinTick(intensity = 1) {
  withReadyAudio((ctx) => {
    const now = ctx.currentTime;
    const dur = 0.018;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200 + Math.random() * 800, now);
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.55 * Math.max(0.2, intensity), now + 0.001);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.01);
  });
}

export function playLandingChime() {
  withReadyAudio((ctx) => {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = 0.48;
    master.connect(ctx.destination);
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      playTone(ctx, freq, now + idx * 0.07, 0.45, 'sine', 0.28, master);
    });
  });
}

export function playPrepEndCue() {
  withReadyAudio((ctx) => {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = 0.38;
    master.connect(ctx.destination);
    playTone(ctx, 587.33, now, 0.25, 'sine', 0.24, master);
    playTone(ctx, 880, now + 0.09, 0.35, 'sine', 0.26, master);
  });
}

export function playTimerComplete() {
  withReadyAudio((ctx) => {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.value = 0.52;
    master.connect(ctx.destination);
    [392, 523.25, 659.25, 784].forEach((freq, idx) => {
      playTone(ctx, freq, now + idx * 0.12, 0.55, 'triangle', 0.32, master);
    });
    playTone(ctx, 1046.5, now + 0.55, 0.9, 'sine', 0.24, master);
  });
}
