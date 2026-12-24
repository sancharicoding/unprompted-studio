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
  gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

function playFilteredClick(ctx, freq, q, dur, peakGain) {
  const now = ctx.currentTime;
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
  filter.frequency.setValueAtTime(freq, now);
  filter.Q.value = q;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.001);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + dur + 0.01);
}

/**
 * Tactile studio UI click sounds matching the warm mechanical / chime palette.
 * Variants: 'tap' | 'switch' | 'confirm' | 'back'
 */
export function playUiTap(variant = 'tap') {
  withReadyAudio((ctx) => {
    const now = ctx.currentTime;

    if (variant === 'switch') {
      playFilteredClick(ctx, 2600 + Math.random() * 350, 1.4, 0.012, 0.24);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(560, now);
      osc.frequency.exponentialRampToValueAtTime(680, now + 0.028);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
      return;
    }

    if (variant === 'confirm') {
      playFilteredClick(ctx, 2100, 1.2, 0.014, 0.22);
      const master = ctx.createGain();
      master.gain.value = 0.34;
      master.connect(ctx.destination);
      playTone(ctx, 523.25, now, 0.14, 'sine', 0.2, master);
      playTone(ctx, 659.25, now + 0.05, 0.22, 'sine', 0.22, master);
      return;
    }

    if (variant === 'back') {
      playFilteredClick(ctx, 1450, 1.1, 0.012, 0.18);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.1, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
      return;
    }

    // Default warm tactile key click
    playFilteredClick(ctx, 1950 + Math.random() * 400, 1.3, 0.013, 0.26);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(390, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.028);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  });
}

export function playSpinTick(intensity = 1) {
  withReadyAudio((ctx) => {
    playFilteredClick(
      ctx,
      2200 + Math.random() * 800,
      1.2,
      0.018,
      0.55 * Math.max(0.2, intensity)
    );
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
