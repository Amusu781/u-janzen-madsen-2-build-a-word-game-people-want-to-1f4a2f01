// heat.js — the forge's heat: every letter carries heat, every word totals it.
// A word only forges when its heat lands inside the round's target band.
// Short, common words run too cold; rare letters can overheat a word.
import { WORD_SET } from './words.js';

export const LETTER_HEAT = {
  A: 1, E: 1, I: 1, O: 1, U: 1,
  T: 2, N: 2, S: 2, R: 2, L: 2, D: 2,
  B: 3, C: 3, G: 3, M: 3, P: 3, H: 3,
  F: 4, W: 4, Y: 4, V: 4, K: 4,
  J: 5, X: 5,
  Q: 6, Z: 6,
};

/** Heat of one letter, 1 (a cool vowel) to 6 (a blazing Q or Z). */
export function letterHeat(letter) {
  return LETTER_HEAT[letter.toUpperCase()] ?? 1;
}

/** Total heat of a word: the sum of its letters' heat. */
export function wordHeat(word) {
  let total = 0;
  for (const ch of word.toUpperCase()) total += letterHeat(ch);
  return total;
}

/** Is the word in the dictionary and at least 3 letters long? */
export function isRealWord(word) {
  return word.length >= 3 && WORD_SET.has(word.toLowerCase());
}

/**
 * Judge one attempt against a heat band.
 * Returns { verdict: 'forged' | 'cold' | 'hot' | 'notaword' | 'tooshort' | 'used',
 *   heat, score, message } — message always says WHY, in plain words.
 */
export function judgeAttempt(word, band, usedWords, streak) {
  const upper = word.toUpperCase();
  const heat = wordHeat(upper);
  if (upper.length < 3) {
    return { verdict: 'tooshort', heat, score: 0, message: `"${upper}" is only ${upper.length} letter${upper.length === 1 ? '' : 's'} — forge words of 3 or more.` };
  }
  if (usedWords.has(upper)) {
    return { verdict: 'used', heat, score: 0, message: `"${upper}" is already forged — find a new word.` };
  }
  if (!isRealWord(upper)) {
    return { verdict: 'notaword', heat, score: 0, message: `"${upper}" is not in the forge's dictionary — try a real word.` };
  }
  const mult = 1 + Math.min(streak, 4);
  if (heat < band.low) {
    const score = Math.floor((heat * upper.length) / 2);
    return { verdict: 'cold', heat, score, message: `"${upper}" is real but TOO COLD: ${heat} heat, band is ${band.low}–${band.high}. It cracked for ${score} pts — add longer words or hotter letters.` };
  }
  if (heat > band.high) {
    const score = Math.floor((heat * upper.length) / 2);
    return { verdict: 'hot', heat, score, message: `"${upper}" is real but TOO HOT: ${heat} heat, band is ${band.low}–${band.high}. It cracked for ${score} pts — swap a hot letter for a cooler one.` };
  }
  const score = heat * upper.length * mult;
  return { verdict: 'forged', heat, score, message: `FORGED! "${upper}" — ${heat} heat inside ${band.low}–${band.high}, ${upper.length} letters × streak ×${mult} = ${score} pts.` };
}

/** Coins earned from a forged word's score. */
export function coinsFor(score) {
  return 2 + Math.floor(score / 40);
}

/** A tiny seeded random generator, so racks and staged shots are repeatable. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Letters weighted the way they appear in real words, for rack deals.
const RACK_BAG =
  'AAAAAAAAA' + 'EEEEEEEEEEEE' + 'IIIIIIII' + 'OOOOOOOO' + 'UUUU' +
  'TTTTTT' + 'NNNNN' + 'SSSSSS' + 'RRRRRR' + 'LLLL' + 'DDDD' +
  'BBB' + 'CCC' + 'GGG' + 'MMM' + 'PPP' + 'HHH' +
  'FF' + 'WW' + 'YY' + 'VV' + 'KK' + 'J' + 'X' + 'Q' + 'Z';

/** Deal a rack of n letters from the weighted bag. */
export function dealRack(n, rng) {
  const rack = [];
  for (let i = 0; i < n; i++) rack.push(RACK_BAG[Math.floor(rng() * RACK_BAG.length)]);
  return rack;
}

/** Can any word in the dictionary be built from this rack? */
export function rackHasWord(rack, band) {
  const counts = {};
  for (const ch of rack) counts[ch] = (counts[ch] ?? 0) + 1;
  const fits = (word) => {
    const need = {};
    for (const ch of word) {
      need[ch] = (need[ch] ?? 0) + 1;
      if (need[ch] > (counts[ch] ?? 0)) return false;
    }
    return true;
  };
  // Scan the dictionary for a forgeable word (in-band beats any word).
  let anyWord = null;
  for (const w of WORD_SET) {
    const upper = w.toUpperCase();
    if (upper.length < 3 || upper.length > rack.length) continue;
    if (!fits(upper)) continue;
    const heat = wordHeat(upper);
    if (heat >= band.low && heat <= band.high) return upper;
    if (!anyWord) anyWord = upper;
  }
  return anyWord;
}

/** Find one forgeable word from the rack — the Ember hint. */
export function findForgeableWord(rack, band) {
  return rackHasWord(rack, band);
}
