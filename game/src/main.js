// main.js — the forge master: game state, input, timer, power-ups, shop flow,
// and the ?shot= staging modes that pose dense mid-play frames for screenshots.
import { WORDS, WORD_SET } from './words.js';
import { wordHeat, judgeAttempt, coinsFor, mulberry32, dealRack, rackHasWord, findForgeableWord } from './heat.js';
import { ROUNDS, POWER_UPS, freshPlayer, roundSeconds, roundRackSize, roundSparks, victoryTitle } from './rounds.js';
import { buildPlayScreen, renderRack, renderCurrentWord, renderStats, renderRound, renderFound, setFeedback, showRules, showShop, showRoundClear, showEnd } from './render.js';
import { playForge, playCrack, playError, playTick, playRoundClear, playVictory, playSparkLost, toggleMute, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const frozen = shotMode !== null; // staged screenshots never tick the timer

let player = freshPlayer();
let roundIndex = 0;
let roundDef = ROUNDS[0];
let rack = [];
let picked = []; // rack indices, in the order tapped
let usedWords = new Set();
let found = []; // {word, heat, score} this round
let secondsLeft = 120;
let timerId = null;
let quenchActive = false;
let roundScore = 0;
let wordsForgedTotal = 0;
let running = false;

const root = document.getElementById('app');
buildPlayScreen(root);

const currentWord = () => picked.map((i) => rack[i]).join('');

/** Deal a rack that always holds at least one forgeable word. */
function dealFairRack(size, band, seed) {
  const rng = mulberry32(seed);
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = dealRack(size, rng);
    if (rackHasWord(candidate, band)) return candidate;
  }
  // Fallback: plant a real in-band word's letters into the rack.
  const inBand = WORDS.filter((w) => {
    const heat = wordHeat(w);
    return w.length >= 4 && w.length <= size && heat >= band.low && heat <= band.high;
  });
  const word = inBand[Math.floor(rng() * inBand.length)].toUpperCase();
  const fresh = dealRack(size, rng);
  for (let i = 0; i < word.length; i++) fresh[i] = word[i];
  return fresh;
}

function startRound(index) {
  roundIndex = index;
  roundDef = ROUNDS[index];
  found = [];
  usedWords = new Set();
  picked = [];
  quenchActive = false;
  roundScore = 0;
  player.sparks = roundSparks(player);
  secondsLeft = roundSeconds(roundDef, player);
  rack = dealFairRack(roundRackSize(roundDef, player), roundDef.band, 1000 + index * 77 + player.roundsCleared);
  running = true;
  renderRound(roundDef, 0);
  renderFound(found);
  renderRack(rack, [], picked);
  renderCurrentWord('', 0, roundDef.band, false);
  renderStats(player, secondsLeft);
  setFeedback(`${roundDef.name}: forge ${roundDef.goal} words inside ${roundDef.band.low}–${roundDef.band.high} heat before the timer ends.`, '');
  startTimer();
}

function startTimer() {
  stopTimer();
  if (frozen) return;
  timerId = setInterval(() => {
    secondsLeft -= 1;
    renderStats(player, secondsLeft);
    if (secondsLeft <= 0) {
      stopTimer();
      endRound(false, 'Time ran out');
    }
  }, 1000);
}

function stopTimer() {
  if (timerId !== null) { clearInterval(timerId); timerId = null; }
}

function refresh() {
  const word = currentWord();
  renderRack(rack, [], picked);
  renderCurrentWord(word, wordHeat(word), roundDef.band, quenchActive);
  renderStats(player, secondsLeft);
}

function pickTile(i) {
  if (!running || picked.includes(i)) return;
  picked.push(i);
  playTick();
  refresh();
}

function unpickLast() {
  picked.pop();
  playTick();
  refresh();
}

function clearWord() {
  picked = [];
  playTick();
  refresh();
}

function forgeWord() {
  if (!running) return;
  const word = currentWord();
  const band = quenchActive
    ? { low: Math.max(0, roundDef.band.low - 3), high: roundDef.band.high + 3 }
    : roundDef.band;
  const result = judgeAttempt(word, band, usedWords, player.streak);
  if (result.verdict === 'forged') {
    player.score += result.score;
    roundScore += result.score;
    const coins = coinsFor(result.score);
    player.coins += coins;
    player.streak += 1;
    player.bestStreak = Math.max(player.bestStreak, player.streak);
    player.wordsForged += 1;
    wordsForgedTotal += 1;
    usedWords.add(word.toUpperCase());
    found.push({ word: word.toUpperCase(), heat: result.heat, score: result.score });
    // Replace the forged tiles with fresh letters.
    const rng = mulberry32(Date.now() % 2147483647);
    for (const i of picked) rack[i] = dealRack(1, rng)[0];
    picked = [];
    if (quenchActive) quenchActive = false;
    playForge();
    setFeedback(`${result.message} +${coins} 🪙`, 'good');
    renderFound(found);
    renderRound(roundDef, found.length);
    refresh();
    if (found.length >= roundDef.goal) {
      stopTimer();
      running = false;
      const bonus = secondsLeft * 5 + player.sparks * 20;
      player.score += bonus;
      player.coins += 10;
      roundScore += bonus;
      playRoundClear();
      renderStats(player, secondsLeft);
      setTimeout(() => showRoundClear(roundDef, roundScore, player, () => {
        player.roundsCleared = roundIndex + 1;
        if (roundIndex + 1 >= ROUNDS.length) {
          endGame(true);
        } else {
          showShop(player, () => startRound(roundIndex + 1));
        }
      }), 450);
    }
  } else if (result.verdict === 'cold' || result.verdict === 'hot') {
    player.score += result.score;
    roundScore += result.score;
    player.streak = 0;
    if (quenchActive) quenchActive = false;
    playCrack();
    setFeedback(`${result.message} Streak reset.`, 'warn');
    refresh();
  } else if (result.verdict === 'notaword') {
    loseSpark(result.message);
  } else {
    setFeedback(result.message, 'warn');
    playError();
  }
}

function loseSpark(message) {
  player.sparks -= 1;
  player.streak = 0;
  playSparkLost();
  setFeedback(`${message} One spark lost — ${player.sparks} left.`, 'bad');
  refresh();
  if (player.sparks <= 0) {
    stopTimer();
    endRound(false, 'Out of sparks');
  }
}

function endRound(won, reason) {
  running = false;
  if (!won) {
    setTimeout(() => endGame(false, reason), 450);
  }
}

function endGame(won, reason) {
  running = false;
  stopTimer();
  if (won) playVictory();
  renderStats(player, secondsLeft);
  document.getElementById('overlay').classList.add('hidden');
  showEnd(player, won, wordsForgedTotal, () => {
    player = freshPlayer();
    wordsForgedTotal = 0;
    startRound(0);
  });
  if (!won && reason) setFeedback(reason + ' — the forge went cold.', 'bad');
  if (won) setFeedback(victoryTitle(wordsForgedTotal, player.score), 'good');
}

/** Power-ups. */
function useBellows() {
  if (!running || player.powerUps.bellows <= 0) return;
  player.powerUps.bellows -= 1;
  picked = [];
  rack = dealFairRack(roundRackSize(roundDef, player), roundDef.band, (Date.now() % 100000) + 5);
  playTick();
  setFeedback('Bellows! A fresh rack, dealt hot.', 'good');
  refresh();
}

function useQuench() {
  if (!running || player.powerUps.quench <= 0 || quenchActive) return;
  player.powerUps.quench -= 1;
  quenchActive = true;
  playTick();
  setFeedback('Quench! The band is 3 wider for your next word.', 'good');
  refresh();
}

function useEmber() {
  if (!running || player.powerUps.ember <= 0) return;
  const hint = findForgeableWord(rack, roundDef.band);
  if (!hint) {
    setFeedback('No forgeable word hides in this rack — use the Bellows.', 'warn');
    return;
  }
  player.powerUps.ember -= 1;
  playTick();
  setFeedback(`Ember Hint: "${hint}" forges at ${wordHeat(hint)} heat — inside ${roundDef.band.low}–${roundDef.band.high}.`, 'good');
  renderStats(player, secondsLeft);
}

/** Keyboard play: type letters, Enter forges, Backspace undoes, Esc clears. */
document.addEventListener('keydown', (event) => {
  if (!document.getElementById('overlay').classList.contains('hidden')) return;
  if (!running) return;
  const key = event.key;
  if (key === 'Enter') { event.preventDefault(); forgeWord(); return; }
  if (key === 'Backspace') { event.preventDefault(); unpickLast(); return; }
  if (key === 'Escape') { event.preventDefault(); clearWord(); return; }
  if (/^[a-zA-Z]$/.test(key)) {
    const letter = key.toUpperCase();
    const idx = rack.findIndex((ch, i) => ch === letter && !picked.includes(i));
    if (idx >= 0) pickTile(idx);
  }
});

document.getElementById('rack').addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (!tile) return;
  const i = Number(tile.dataset.index);
  if (picked.includes(i)) {
    // Tapping a picked tile unpicks it and everything after it.
    picked = picked.slice(0, picked.indexOf(i));
    playTick();
    refresh();
  } else {
    pickTile(i);
  }
});

document.getElementById('btn-forge').addEventListener('click', forgeWord);
document.getElementById('btn-clear').addEventListener('click', clearWord);
document.getElementById('btn-bellows').addEventListener('click', useBellows);
document.getElementById('btn-quench').addEventListener('click', useQuench);
document.getElementById('btn-ember').addEventListener('click', useEmber);
document.getElementById('btn-rules').addEventListener('click', () => showRules(() => {}));
document.getElementById('btn-sound').addEventListener('click', (event) => {
  const muted = toggleMute();
  event.currentTarget.textContent = muted ? '🔇 Muted' : '🔊 Sound';
});

/** ---------- ?shot= staging: dense, real mid-play frames for screenshots ---------- */
function stageShot(n) {
  if (n === 1) {
    // Round 2, mid-play: BRAVE half-built, 3 words forged, streak hot.
    player = freshPlayer();
    player.score = 1240; player.coins = 85; player.streak = 2; player.bestStreak = 3;
    player.powerUps = { bellows: 2, quench: 1, ember: 1 };
    roundIndex = 1; roundDef = ROUNDS[1];
    rack = ['B', 'R', 'A', 'V', 'E', 'T', 'O', 'N', 'L'];
    picked = [0, 1, 2, 3, 4]; // BRAVE — 11 heat, inside 10–15
    found = [
      { word: 'STONE', heat: 11, score: 110 },
      { word: 'LIGHT', heat: 11, score: 110 },
      { word: 'CRAFT', heat: 13, score: 130 },
    ];
    usedWords = new Set(found.map((f) => f.word));
    secondsLeft = 47;
    running = true;
    renderRound(roundDef, found.length);
    renderFound(found);
    renderRack(rack, [], picked);
    renderCurrentWord('BRAVE', wordHeat('BRAVE'), roundDef.band, false);
    renderStats(player, secondsLeft);
    setFeedback('FORGED! "CRAFT" — 13 heat inside 10–15, 5 letters × streak ×3 = 130 pts. +5 🪙', 'good');
  } else if (n === 2) {
    // Between rounds: the shop, coins to spend.
    player = freshPlayer();
    player.score = 980; player.coins = 120;
    player.powerUps = { bellows: 1, quench: 0, ember: 2 };
    roundIndex = 0; roundDef = ROUNDS[0];
    rack = ['S', 'T', 'O', 'N', 'E', 'L', 'I', 'G', 'H'];
    found = [{ word: 'STONE', heat: 11, score: 110 }, { word: 'LIGHT', heat: 11, score: 110 }];
    secondsLeft = 0;
    renderRound(roundDef, found.length);
    renderFound(found);
    renderRack(rack, [], []);
    renderCurrentWord('', 0, roundDef.band, false);
    renderStats(player, 0);
    setFeedback('Round 1 · Kindling cleared! Spend your coins, then take on Embers.', 'good');
    showShop(player, () => {});
  } else if (n === 3) {
    // Round 4, Inferno: narrow band, JUMBO half-built, 5 words forged.
    player = freshPlayer();
    player.score = 3420; player.coins = 64; player.streak = 3; player.bestStreak = 4;
    player.powerUps = { bellows: 1, quench: 2, ember: 0 };
    player.upgrades = { spark: 1, time: 1, rack: 1 };
    player.maxSparks = 4;
    roundIndex = 3; roundDef = ROUNDS[3];
    rack = ['J', 'U', 'M', 'P', 'O', 'Q', 'A', 'R', 'T', 'Z'];
    picked = [0, 1, 2, 3]; // JUMP — 12 heat, inside 12–16
    found = [
      { word: 'QUICK', heat: 14, score: 210 },
      { word: 'BRONZE', heat: 15, score: 225 },
      { word: 'FORGE', heat: 12, score: 180 },
      { word: 'BUZZ', heat: 16, score: 192 },
      { word: 'JACKET', heat: 13, score: 234 },
    ];
    usedWords = new Set(found.map((f) => f.word));
    secondsLeft = 38;
    running = true;
    renderRound(roundDef, found.length);
    renderFound(found);
    renderRack(rack, [], picked);
    renderCurrentWord('JUMP', wordHeat('JUMP'), roundDef.band, false);
    renderStats(player, secondsLeft);
    setFeedback('FORGED! "JACKET" — 13 heat inside 12–16, 6 letters × streak ×4 = 234 pts. +7 🪙', 'good');
  } else if (n === 4) {
    // Victory: all 5 rounds cleared.
    player = freshPlayer();
    player.score = 5870; player.coins = 210; player.streak = 4; player.bestStreak = 5;
    player.roundsCleared = 5; player.wordsForged = 31;
    wordsForgedTotal = 31;
    roundIndex = 4; roundDef = ROUNDS[4];
    rack = ['S', 'U', 'N', 'F', 'O', 'R', 'G', 'E', 'M', 'A'];
    found = [
      { word: 'QUICK', heat: 14, score: 336 },
      { word: 'MASTER', heat: 13, score: 312 },
      { word: 'GOLDEN', heat: 13, score: 312 },
    ];
    secondsLeft = 12;
    renderRound(roundDef, found.length);
    renderFound(found);
    renderRack(rack, [], []);
    renderCurrentWord('', 0, roundDef.band, false);
    renderStats(player, secondsLeft);
    setFeedback('Master Smith of the Sunforge!', 'good');
    showEnd(player, true, 31, () => {});
  }
}

if (shotMode) {
  stageShot(Number(shotMode));
} else {
  startRound(0);
}
