/**
 * Sintetizador de efectos de sonido suaves usando Web Audio API (sin archivos MP3).
 */

const STORAGE_KEY = 'murcielagos_sound_muted';

let audioCtx: AudioContext | null = null;
let mutedState: boolean = (() => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
})();

function getContext(): AudioContext | null {
  if (mutedState || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  return mutedState;
}

export function setSoundMuted(muted: boolean): void {
  mutedState = muted;
  try {
    window.localStorage.setItem(STORAGE_KEY, String(muted));
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

export function toggleSoundMuted(): boolean {
  setSoundMuted(!mutedState);
  return mutedState;
}

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  duration: number,
  startOffset = 0,
  type: OscillatorType = 'sine',
  peakGain = 0.08,
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.02, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Sonido suave al deslizar / seleccionar carta */
export function playCardSlide(): void {
  const ctx = getContext();
  if (!ctx) return;

  const duration = 0.11;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1400, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(2800, ctx.currentTime + duration);
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.06, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
}

/** Sonido orgánico de fruta cayendo / rebotando en la mesa */
export function playFruitDrop(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 420, 260, 0.09, 0, 'triangle', 0.075);
  playTone(ctx, 540, 380, 0.07, 0.08, 'sine', 0.05);
}

/** Zumbido suave de licuadora */
export function playBlenderHum(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 130, 220, 0.34, 0, 'sawtooth', 0.032);
  playTone(ctx, 195, 290, 0.34, 0.02, 'triangle', 0.035);
}

/** Trueno y chispa eléctrica para Tormenta / Desconexión */
export function playThunder(): void {
  const ctx = getContext();
  if (!ctx) return;

  const duration = 0.42;
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.6);
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.setValueAtTime(420, ctx.currentTime);
  lowpass.frequency.exponentialRampToValueAtTime(85, ctx.currentTime + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.11, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  src.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(ctx.destination);
  src.start();

  // Breve chispa aguda
  playTone(ctx, 980, 420, 0.08, 0.02, 'square', 0.025);
}

/** Claqueteo de dado de madera rodando */
export function playDiceRoll(): void {
  const ctx = getContext();
  if (!ctx) return;
  const offsets = [0, 0.08, 0.17, 0.27, 0.39, 0.52];
  offsets.forEach((offset, idx) => {
    const base = 300 + (idx % 3) * 70;
    playTone(ctx, base, base * 0.72, 0.045, offset, 'triangle', 0.06 - idx * 0.005);
  });
}

/** Alerta dramática estilo UNO ("¡A 1 TURNO DE GANAR!") */
export function playDangerAlert(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 587.33, 587.33, 0.14, 0, 'triangle', 0.085);
  playTone(ctx, 880, 880, 0.22, 0.14, 'triangle', 0.095);
  playTone(ctx, 587.33, 587.33, 0.12, 0.38, 'triangle', 0.075);
  playTone(ctx, 987.77, 987.77, 0.28, 0.5, 'sine', 0.095);
}

/** Acorde brillante al completar una bebida / ganar punto */
export function playPointEarned(): void {
  const ctx = getContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 523.25, 0.14, 0, 'triangle', 0.075);
  playTone(ctx, 659.25, 659.25, 0.14, 0.09, 'triangle', 0.075);
  playTone(ctx, 783.99, 783.99, 0.24, 0.18, 'sine', 0.085);
}

/** Fanfarria de victoria al alcanzar 3 puntos */
export function playVictoryFanfare(): void {
  const ctx = getContext();
  if (!ctx) return;
  const notes = [
    { f: 523.25, t: 0, d: 0.13 },
    { f: 659.25, t: 0.12, d: 0.13 },
    { f: 783.99, t: 0.24, d: 0.14 },
    { f: 1046.5, t: 0.38, d: 0.42 },
  ];
  notes.forEach((n) => {
    playTone(ctx, n.f, n.f, n.d, n.t, 'triangle', 0.085);
    playTone(ctx, n.f * 0.5, n.f * 0.5, n.d, n.t, 'sine', 0.045);
  });
}
