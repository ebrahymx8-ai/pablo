import type { ThemeId } from "@/components/ThemeProvider";

/**
 * Lightweight, theme-aware Web Audio + local asset SFX player for PABLO.
 * - Plays `/sounds/desert-theme.mp3` (with synthesized desert breeze fallback) when switching to `village`.
 * - Synthesizes subtle, pleasant event cues (night start, dawn, elimination, doctor save, voting end, last-10s tick).
 * - Always respects `muted` and wraps every audio call in `try/catch` to handle autoplay blocks gracefully.
 */

const DESERT_AUDIO_URL = "/sounds/desert-theme.mp3";
const MAX_PLAYBACK_MS = 2800;

let activeHtmlAudio: HTMLAudioElement | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let sharedAudioCtx: AudioContext | null = null;

function getSharedAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playToneSequence(
  notes: Array<{
    freq: number;
    offset: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
  }>
): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + n.offset;
      const end = start + n.duration;

      osc.type = n.type ?? "sine";
      osc.frequency.setValueAtTime(n.freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(n.gain, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end + 0.04);
    }
  } catch {
    // Ignore autoplay / device errors
  }
}

function playSynthesizedDesertBreeze(): void {
  const ctx = getSharedAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const duration = 2.3;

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
    windGain.gain.linearRampToValueAtTime(0.13, now + 0.55);
    windGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration);

    // Warm Hijaz-inspired plucked notes (D4 -> Eb4 -> F#4 -> A4)
    playToneSequence([
      { freq: 293.66, offset: 0.18, duration: 0.85, gain: 0.04, type: "triangle" },
      { freq: 311.13, offset: 0.42, duration: 0.85, gain: 0.04, type: "triangle" },
      { freq: 369.99, offset: 0.66, duration: 0.9, gain: 0.045, type: "triangle" },
      { freq: 440.0, offset: 0.9, duration: 1.0, gain: 0.045, type: "triangle" },
    ]);
  } catch {
    // Ignore autoplay / device errors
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
        triggerFallback();
      });
    }

    stopTimer = setTimeout(() => {
      stopDesertThemeSound();
    }, MAX_PLAYBACK_MS);
  } catch {
    playSynthesizedDesertBreeze();
  }
}

export function playNightStartSound(theme: ThemeId, muted: boolean): void {
  if (muted) return;
  if (theme === "village") {
    playToneSequence([
      { freq: 369.99, offset: 0, duration: 0.45, gain: 0.05, type: "triangle" },
      { freq: 311.13, offset: 0.22, duration: 0.5, gain: 0.05, type: "triangle" },
      { freq: 293.66, offset: 0.46, duration: 0.75, gain: 0.055, type: "sine" },
    ]);
    return;
  }
  if (theme === "girls-pink-light") {
    playToneSequence([
      { freq: 523.25, offset: 0, duration: 0.4, gain: 0.045, type: "sine" },
      { freq: 392.0, offset: 0.22, duration: 0.55, gain: 0.045, type: "sine" },
      { freq: 329.63, offset: 0.44, duration: 0.7, gain: 0.045, type: "sine" },
    ]);
    return;
  }
  playToneSequence([
    { freq: 293.66, offset: 0, duration: 0.45, gain: 0.055, type: "sine" },
    { freq: 220.0, offset: 0.25, duration: 0.7, gain: 0.06, type: "triangle" },
  ]);
}

export function playDawnSound(theme: ThemeId, muted: boolean): void {
  if (muted) return;
  if (theme === "village") {
    playToneSequence([
      { freq: 293.66, offset: 0, duration: 0.45, gain: 0.045, type: "triangle" },
      { freq: 369.99, offset: 0.18, duration: 0.45, gain: 0.05, type: "triangle" },
      { freq: 440.0, offset: 0.36, duration: 0.65, gain: 0.055, type: "sine" },
    ]);
    return;
  }
  if (theme === "girls-pink-light") {
    playToneSequence([
      { freq: 523.25, offset: 0, duration: 0.35, gain: 0.045, type: "sine" },
      { freq: 659.25, offset: 0.16, duration: 0.4, gain: 0.05, type: "sine" },
      { freq: 783.99, offset: 0.32, duration: 0.65, gain: 0.05, type: "sine" },
    ]);
    return;
  }
  playToneSequence([
    { freq: 392.0, offset: 0, duration: 0.35, gain: 0.05, type: "sine" },
    { freq: 493.88, offset: 0.16, duration: 0.4, gain: 0.05, type: "sine" },
    { freq: 587.33, offset: 0.32, duration: 0.65, gain: 0.055, type: "sine" },
  ]);
}

export function playEliminationSound(theme: ThemeId, muted: boolean): void {
  if (muted) return;
  const baseFreq = theme === "girls-pink-light" ? 196.0 : 146.83;
  playToneSequence([
    { freq: baseFreq * 1.25, offset: 0, duration: 0.28, gain: 0.065, type: "triangle" },
    { freq: baseFreq, offset: 0.2, duration: 0.65, gain: 0.075, type: "sine" },
  ]);
}

export function playSavedSound(theme: ThemeId, muted: boolean): void {
  if (muted) return;
  const offsetScale = theme === "girls-pink-light" ? 1.15 : 1.0;
  playToneSequence([
    { freq: 440 * offsetScale, offset: 0, duration: 0.3, gain: 0.045, type: "sine" },
    { freq: 554.37 * offsetScale, offset: 0.14, duration: 0.35, gain: 0.05, type: "sine" },
    { freq: 659.25 * offsetScale, offset: 0.28, duration: 0.6, gain: 0.055, type: "sine" },
  ]);
}

export function playVotingEndSound(theme: ThemeId, muted: boolean): void {
  if (muted) return;
  const pitch = theme === "village" ? 260 : 220;
  playToneSequence([
    { freq: pitch, offset: 0, duration: 0.14, gain: 0.07, type: "triangle" },
    { freq: pitch * 0.88, offset: 0.18, duration: 0.28, gain: 0.075, type: "triangle" },
  ]);
}

export function playCountdownTickSound(
  secondsLeft: number,
  muted: boolean
): void {
  if (muted || secondsLeft <= 0 || secondsLeft > 10) return;
  const isFinalThree = secondsLeft <= 3;
  playToneSequence([
    {
      freq: isFinalThree ? 880 : 660,
      offset: 0,
      duration: isFinalThree ? 0.11 : 0.075,
      gain: isFinalThree ? 0.055 : 0.032,
      type: "sine",
    },
  ]);
}
