/**
 * Plays a short (1.5–2.6s), low-volume desert ambiance sound when switching to the `village` theme.
 * 1) Attempts to play local `/sounds/desert-theme.mp3` first (if provided in `public/sounds/`).
 * 2) Falls back seamlessly to a soft synthesized desert breeze + warm Hijaz chime via Web Audio API.
 * Never throws or breaks the UI if autoplay is blocked or the audio file is absent.
 */

const DESERT_AUDIO_URL = "/sounds/desert-theme.mp3";
const MAX_PLAYBACK_MS = 2800;

let activeHtmlAudio: HTMLAudioElement | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;

function playSynthesizedDesertBreeze(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const duration = 2.3;

    // 1) Warm desert wind breeze (bandpass-filtered noise with smooth swell)
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.04 * white) / 1.04;
      lastOut = output[i];
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + 1.0);
    filter.frequency.exponentialRampToValueAtTime(300, now + duration);
    filter.Q.value = 2.2;

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.001, now);
    windGain.gain.linearRampToValueAtTime(0.14, now + 0.55);
    windGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    // 2) Subtle warm Hijaz-inspired oud/amber plucked notes (D4 -> Eb4 -> F#4 -> A4)
    const notes = [293.66, 311.13, 369.99, 440.0];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      const start = now + 0.18 + idx * 0.24;
      const end = start + 0.9;

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);

      noteGain.gain.setValueAtTime(0.0001, start);
      noteGain.gain.linearRampToValueAtTime(0.045, start + 0.04);
      noteGain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(noteGain);
      noteGain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.05);
    });

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, Math.ceil((duration + 0.3) * 1000));
  } catch {
    // Ignore Web Audio autoplay or device restrictions silently
  }
}

export function stopDesertThemeSound(): void {
  if (stopTimer) {
    clearTimeout(stopTimer);
    stopTimer = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore cleanup errors
    }
    activeHtmlAudio = null;
  }
}

export function playDesertThemeSound(muted: boolean): void {
  if (muted || typeof window === "undefined") return;

  stopDesertThemeSound();

  try {
    const audio = new Audio(DESERT_AUDIO_URL);
    audio.volume = 0.25;
    activeHtmlAudio = audio;

    let fallbackTriggered = false;
    const triggerFallback = () => {
      if (fallbackTriggered) return;
      fallbackTriggered = true;
      stopDesertThemeSound();
      playSynthesizedDesertBreeze();
    };

    audio.addEventListener("error", triggerFallback, { once: true });

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // File missing or blocked — try Web Audio fallback gracefully (never throws)
        triggerFallback();
      });
    }

    // Clamp playback cleanly to ~2.8s max
    stopTimer = setTimeout(() => {
      stopDesertThemeSound();
    }, MAX_PLAYBACK_MS);
  } catch {
    playSynthesizedDesertBreeze();
  }
}
