// audio.js — the forge's sounds, all synthesized live with WebAudio.
// No audio files: every clang, crack and chime is built from oscillators.
let ctx = null;
let muted = false;

function audioContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

/** One short tone: frequency, seconds, wave shape, loudness. */
function tone(freq, seconds, type, gainValue, when = 0) {
  if (muted) return;
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const start = ac.currentTime + when;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

/** A forged word: a bright anvil clang (metal ping + low thud). */
export function playForge() {
  tone(1244, 0.35, 'triangle', 0.16);
  tone(622, 0.3, 'sine', 0.14, 0.02);
  tone(180, 0.22, 'sine', 0.2);
}

/** A cracked word: a dull, cooling hiss. */
export function playCrack() {
  tone(220, 0.25, 'sawtooth', 0.07);
  tone(160, 0.3, 'sawtooth', 0.06, 0.08);
}

/** Not a word: a flat buzz. */
export function playError() {
  tone(140, 0.16, 'square', 0.07);
  tone(110, 0.2, 'square', 0.07, 0.1);
}

/** A tile clicked or typed: a light tick. */
export function playTick() {
  tone(880, 0.05, 'sine', 0.05);
}

/** Round cleared: a rising fanfare of three notes. */
export function playRoundClear() {
  tone(523, 0.18, 'triangle', 0.14);
  tone(659, 0.18, 'triangle', 0.14, 0.12);
  tone(784, 0.3, 'triangle', 0.16, 0.24);
}

/** Campaign won: a longer golden fanfare. */
export function playVictory() {
  [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.32, 'triangle', 0.15, i * 0.14));
}

/** A spark lost: a low, sad drop. */
export function playSparkLost() {
  tone(330, 0.2, 'sine', 0.12);
  tone(196, 0.35, 'sine', 0.12, 0.15);
}
