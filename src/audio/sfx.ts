import type { Tier } from '../core/types';

/** Synthesized sounds (no audio files). The context starts on the first tap. */
let ac: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let volume = 1;

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ac = new C();
    master = ac.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(ac.destination);
  } catch { ac = null; }
}

export function setMuted(m: boolean) { muted = m; if (master) master.gain.value = m ? 0 : volume; }
export function setVolume(v: number) { volume = v; if (master && !muted) master.gain.value = v; }

function tone(f0: number, f1: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, delay = 0) {
  if (!ac || !master) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur: number, f0: number, f1: number, vol = 0.25, delay = 0, q = 1) {
  if (!ac || !master) return;
  const t = ac.currentTime + delay;
  const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.buffer = buf; src.connect(f).connect(g).connect(master);
  src.start(t);
}

const PRESET: Record<string, number> = { low: 0.7, mid: 1, high: 1.4, bubbly: 1.2, chime: 1.6, boing: 0.9 };

export const sfx = {
  /** Filtered noise plus a pitch bend; pitch varies per squishy preset. */
  squelch(preset = 'mid', amount = 1) {
    const p = PRESET[preset] ?? 1;
    noise(0.22, 900 * p, 260 * p, 0.35 * amount, 0, 2.5);
    tone(320 * p, 130 * p, 0.2, 'sine', 0.12 * amount);
    if (preset === 'bubbly') tone(500, 900, 0.08, 'sine', 0.08, 0.05);
  },
  unsquelch(preset = 'mid') { const p = PRESET[preset] ?? 1; noise(0.12, 300 * p, 900 * p, 0.12, 0, 3); },
  pop() { tone(700, 1400, 0.06, 'sine', 0.25); noise(0.06, 3000, 1500, 0.2, 0, 1); },
  boing() { tone(180, 420, 0.25, 'sine', 0.2); tone(420, 260, 0.2, 'triangle', 0.08, 0.12); },
  giggle() { [0, 0.09, 0.18].forEach((d, i) => tone(600 + i * 60, 500 + i * 60, 0.07, 'triangle', 0.1, d)); },
  thump() { tone(110, 50, 0.2, 'sine', 0.4); noise(0.1, 400, 120, 0.25); },
  /** One goo drop; call with i = 0, 1, 2… for a rising run. */
  drip(i = 0) { const f = 520 * Math.pow(2, Math.min(i, 24) / 12); tone(f, f * 1.5, 0.12, 'sine', 0.14); },
  /** Brighter for rarer tiers. */
  rattle(tier: Tier) {
    const b = { common: 1, shiny: 1.5, glitter: 2.2, chase: 3 }[tier];
    for (let i = 0; i < 5; i++) noise(0.05, 1800 * b, 900 * b, 0.22, i * 0.06, 4);
    if (tier !== 'common') tone(1200 * b, 1600 * b, 0.1, 'sine', 0.05 * b, 0.1);
  },
  sparkle() { [0, 0.06, 0.12, 0.18].forEach((d, i) => tone(1500 + i * 300, 2200 + i * 300, 0.1, 'sine', 0.07, d)); },
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((f, i) => tone(f, f, i === notes.length - 1 ? 0.5 : 0.14, 'triangle', 0.18, i * 0.13));
  },
  chime() { tone(880, 880, 0.3, 'sine', 0.15); tone(1320, 1320, 0.4, 'sine', 0.1, 0.1); },
  tap() { tone(500, 700, 0.05, 'sine', 0.1); },
  whoosh() { noise(0.35, 400, 2500, 0.15, 0, 0.7); }
};

/** Short haptic buzz where supported (Android). Fails silently elsewhere. */
export function buzz(ms: number | number[] = 12) {
  try { if (!muted) navigator.vibrate?.(ms); } catch { /* not supported */ }
}
