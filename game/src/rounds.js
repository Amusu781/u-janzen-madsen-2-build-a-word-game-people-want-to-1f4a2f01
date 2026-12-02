// rounds.js — the campaign spine: 5 rounds, escalating heat bands, and the shop.
// Progression mechanics: (1) power-ups bought with coins, (2) permanent forge
// upgrades bought between rounds, (3) a streak multiplier that grows as you forge.
import { WORDS } from './words.js';

export const ROUND_COUNT = 5;

export const ROUNDS = [
  { round: 1, name: 'Kindling',  band: { low: 9, high: 14 }, goal: 5, seconds: 120, rackSize: 9,
    tip: 'Short common words run cold. Add a longer word or a hotter letter.' },
  { round: 2, name: 'Embers',    band: { low: 10, high: 15 }, goal: 5, seconds: 110, rackSize: 9,
    tip: 'The band moved up. Reach for 5- and 6-letter words.' },
  { round: 3, name: 'Blaze',     band: { low: 11, high: 15 }, goal: 6, seconds: 100, rackSize: 9,
    tip: 'The band is narrowing. Rare letters are your friends now.' },
  { round: 4, name: 'Inferno',   band: { low: 12, high: 16 }, goal: 7, seconds: 90, rackSize: 10,
    tip: 'Long words or hot letters only — a 3-letter word cannot forge here.' },
  { round: 5, name: 'Sunforge',  band: { low: 13, high: 16 }, goal: 8, seconds: 80, rackSize: 10,
    tip: 'The master band. Forge 8 words of real heat to take the crown.' },
];

/** Power-ups: bought with coins, spent in a round. */
export const POWER_UPS = {
  bellows: { id: 'bellows', name: 'Bellows', icon: '🌬️', cost: 15,
    blurb: 'Re-deal the whole rack' },
  quench: { id: 'quench', name: 'Quench', icon: '💧', cost: 20,
    blurb: 'Widen the band by 3 for your next word' },
  ember: { id: 'ember', name: 'Ember Hint', icon: '🔥', cost: 25,
    blurb: 'Reveal one forgeable word from the rack' },
};

/** Permanent upgrades, bought in the shop between rounds. */
export const UPGRADES = {
  spark: { id: 'spark', name: 'Extra Spark', icon: '✦', cost: 40,
    blurb: '+1 spark (life) in every round', max: 2 },
  time: { id: 'time', name: 'Longer Fuse', icon: '⏳', cost: 35,
    blurb: '+15 seconds on every round timer', max: 2 },
  rack: { id: 'rack', name: 'Bigger Rack', icon: '🧱', cost: 50,
    blurb: '+1 letter tile on the rack', max: 1 },
};

/** Fresh player state at the start of a campaign. */
export function freshPlayer() {
  return {
    score: 0,
    coins: 30,
    streak: 0,
    bestStreak: 0,
    sparks: 3,
    maxSparks: 3,
    powerUps: { bellows: 1, quench: 1, ember: 1 },
    upgrades: { spark: 0, time: 0, rack: 0 },
    roundsCleared: 0,
    wordsForged: 0,
  };
}

/** Seconds for a round, with the Longer Fuse upgrade applied. */
export function roundSeconds(roundDef, player) {
  return roundDef.seconds + 15 * player.upgrades.time;
}

/** Rack size for a round, with the Bigger Rack upgrade applied. */
export function roundRackSize(roundDef, player) {
  return roundDef.rackSize + player.upgrades.rack;
}

/** Sparks at the start of a round, with the Extra Spark upgrade applied. */
export function roundSparks(player) {
  return 3 + player.upgrades.spark;
}

/** A random round title line for the victory screen. */
export function victoryTitle(wordsForged, score) {
  if (score >= 6000) return 'Master Smith of the Sunforge!';
  if (score >= 4000) return 'Grand Wordsmith!';
  if (wordsForged >= 25) return 'Steadfast Forger!';
  return 'Wordsmith of the Forge!';
}

export { WORDS };
