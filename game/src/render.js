// render.js — everything the player sees: the forge room, built as plain DOM
// so every letter, number and rule stays crisp and readable at any size.
// One screen holds the whole game: stats, heat band, rack, controls, found words.
import { letterHeat } from './heat.js';
import { POWER_UPS, UPGRADES } from './rounds.js';

const $ = (id) => document.getElementById(id);

/** Build the whole play screen once; main.js fills it in. */
export function buildPlayScreen(root) {
  root.innerHTML = `
  <header class="topbar">
    <div class="brand">⚒️ LETTERFORGE <span class="scope">5 rounds · 2,115 words · 3 power-ups</span></div>
    <div class="stats">
      <div class="stat"><span class="stat-label">SCORE</span><span class="stat-value" id="stat-score">0</span></div>
      <div class="stat"><span class="stat-label">COINS</span><span class="stat-value" id="stat-coins">30</span></div>
      <div class="stat"><span class="stat-label">STREAK</span><span class="stat-value" id="stat-streak">×1</span></div>
      <div class="stat"><span class="stat-label">SPARKS</span><span class="stat-value" id="stat-sparks">✦✦✦</span></div>
      <div class="stat timer"><span class="stat-label">TIME</span><span class="stat-value" id="stat-time">2:00</span></div>
    </div>
  </header>
  <section class="roundline">
    <span id="round-name">ROUND 1 · KINDLING</span>
    <span id="round-goal">Forge 0 / 5 words</span>
    <span id="round-tip" class="tip"></span>
  </section>
  <main class="board">
    <section class="left">
      <div class="bandbox">
        <div class="band-title">HEAT BAND — forge words inside it</div>
        <div class="band-track" id="band-track">
          <div class="band-zone" id="band-zone"></div>
          <div class="band-marker" id="band-marker"></div>
        </div>
        <div class="band-scale"><span>0</span><span id="band-low-label">9</span><span id="band-high-label">14</span><span>30</span></div>
        <div class="wordbox">
          <div class="word-label">YOUR WORD</div>
          <div class="word-current" id="word-current"><span class="placeholder">Tap letters or type…</span></div>
          <div class="word-heat">Heat <b id="word-heat">0</b> <span id="word-verdict"></span></div>
        </div>
      </div>
      <div class="rack" id="rack"></div>
      <div class="controls">
        <button id="btn-forge" class="btn primary">🔥 FORGE <kbd>Enter</kbd></button>
        <button id="btn-clear" class="btn">⌫ Clear <kbd>Esc</kbd></button>
        <button id="btn-bellows" class="btn power">🌬️ Bellows <span class="count" id="count-bellows">1</span></button>
        <button id="btn-quench" class="btn power">💧 Quench <span class="count" id="count-quench">1</span></button>
        <button id="btn-ember" class="btn power">🔥 Ember Hint <span class="count" id="count-ember">1</span></button>
        <button id="btn-rules" class="btn">📖 Rules</button>
        <button id="btn-sound" class="btn">🔊 Sound</button>
      </div>
      <div class="feedback" id="feedback">Forge a word whose heat lands inside the band. Click tiles or type letters.</div>
    </section>
    <aside class="right">
      <div class="found-title">WORDS FORGED <span id="found-count">0</span></div>
      <ol class="found" id="found-list"></ol>
      <div class="shop-note">Coins buy Bellows, Quench and Ember Hints — and forge upgrades between rounds.</div>
    </aside>
  </main>
  <div class="overlay hidden" id="overlay"></div>`;
}

/** Draw the rack tiles; used letters are dimmed, picked ones are raised. */
export function renderRack(rack, used, picked) {
  const el = $('rack');
  el.innerHTML = '';
  rack.forEach((letter, i) => {
    const tile = document.createElement('button');
    tile.className = 'tile' + (used[i] ? ' used' : '') + (picked.includes(i) ? ' picked' : '');
    tile.dataset.index = String(i);
    tile.innerHTML = `<span class="tile-letter">${letter}</span><span class="tile-heat">${letterHeat(letter)}</span>`;
    tile.setAttribute('aria-label', `letter ${letter}, heat ${letterHeat(letter)}`);
    el.appendChild(tile);
  });
}

/** Show the word being built, with its running heat and a live verdict. */
export function renderCurrentWord(word, heat, band, quenchActive) {
  const box = $('word-current');
  if (!word) {
    box.innerHTML = '<span class="placeholder">Tap letters or type…</span>';
  } else {
    box.textContent = word;
  }
  $('word-heat').textContent = String(heat);
  const verdict = $('word-verdict');
  const low = band.low - (quenchActive ? 3 : 0);
  const high = band.high + (quenchActive ? 3 : 0);
  if (!word) { verdict.textContent = ''; verdict.className = ''; }
  else if (heat < low) { verdict.textContent = '— too cold ❄️'; verdict.className = 'verdict cold'; }
  else if (heat > high) { verdict.textContent = '— too hot 🥵'; verdict.className = 'verdict hot'; }
  else { verdict.textContent = '— IN THE BAND ✓'; verdict.className = 'verdict good'; }
  $('band-low-label').textContent = String(low);
  $('band-high-label').textContent = String(high);
  const zone = $('band-zone');
  zone.style.left = `${(low / 30) * 100}%`;
  zone.style.width = `${((high - low) / 30) * 100}%`;
  const marker = $('band-marker');
  marker.style.left = `${Math.min(heat, 30) / 30 * 100}%`;
  marker.classList.toggle('inband', heat >= low && heat <= high && word.length > 0);
}

/** Score, coins, streak, sparks, timer. */
export function renderStats(player, secondsLeft) {
  $('stat-score').textContent = player.score.toLocaleString('en-US');
  $('stat-coins').textContent = String(player.coins);
  $('stat-streak').textContent = `×${1 + Math.min(player.streak, 4)}`;
  $('stat-sparks').textContent = '✦'.repeat(Math.max(player.sparks, 0)) + '·'.repeat(Math.max(player.maxSparks - player.sparks, 0));
  const m = Math.floor(Math.max(secondsLeft, 0) / 60);
  const s = Math.floor(Math.max(secondsLeft, 0) % 60);
  $('stat-time').textContent = `${m}:${String(s).padStart(2, '0')}`;
  $('stat-time').parentElement.classList.toggle('low', secondsLeft <= 15);
  $('count-bellows').textContent = String(player.powerUps.bellows);
  $('count-quench').textContent = String(player.powerUps.quench);
  $('count-ember').textContent = String(player.powerUps.ember);
}

/** Round header: name, goal progress, tip. */
export function renderRound(roundDef, forgedCount) {
  $('round-name').textContent = `ROUND ${roundDef.round} · ${roundDef.name.toUpperCase()}`;
  $('round-goal').textContent = `Forge ${forgedCount} / ${roundDef.goal} words`;
  $('round-tip').textContent = roundDef.tip;
}

/** The list of words forged so far this round (with heat and points). */
export function renderFound(found) {
  const list = $('found-list');
  list.innerHTML = '';
  for (const entry of found) {
    const li = document.createElement('li');
    li.innerHTML = `<b>${entry.word}</b><span>heat ${entry.heat}</span><span>+${entry.score}</span>`;
    list.appendChild(li);
  }
  $('found-count').textContent = String(found.length);
}

/** The feedback line under the controls — always says why. */
export function setFeedback(text, kind) {
  const el = $('feedback');
  el.textContent = text;
  el.className = `feedback ${kind || ''}`;
}

/** The rules overlay. */
export function showRules(onClose) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
  <div class="panel">
    <h2>⚒️ How to play Letterforge</h2>
    <p><b>The twist — heat bands.</b> Every letter carries heat: vowels are cool (1), common letters warm (2–3), rare letters blazing (4–6). A word's heat is the sum of its letters.</p>
    <p><b>Forge:</b> build a real word (3+ letters, from the 2,115-word dictionary) whose heat lands <b>inside the round's band</b>. Forged words score heat × letters × streak.</p>
    <p><b>Cracked:</b> a real word outside the band still scores half — but breaks your streak.</p>
    <p><b>Not a word:</b> costs one spark ✦. Lose all sparks and the round ends.</p>
    <p><b>Goal:</b> forge the round's target words before the timer runs out. 5 rounds, bands climb and narrow.</p>
    <p><b>Power-ups:</b> 🌬️ Bellows re-deals the rack · 💧 Quench widens the band by 3 for one word · 🔥 Ember Hint reveals a forgeable word. Buy more with coins between rounds, along with permanent upgrades.</p>
    <p><b>Controls:</b> click tiles or type letters · Enter forges · Backspace removes a letter · Esc clears the word.</p>
    <button class="btn primary" id="rules-close">Got it — back to the forge</button>
  </div>`;
  $('rules-close').addEventListener('click', () => { overlay.classList.add('hidden'); overlay.innerHTML = ''; onClose(); });
}

/** Shop overlay between rounds. */
export function showShop(player, onDone) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  const up = (key) => {
    const u = UPGRADES[key];
    const owned = player.upgrades[key];
    const soldOut = owned >= u.max;
    return `<div class="shop-item">
      <div><b>${u.icon} ${u.name}</b> — ${u.blurb}</div>
      <div class="shop-buy"><span>${soldOut ? 'OWNED' : `${u.cost} 🪙`}</span>
      <button class="btn" data-upgrade="${key}" ${soldOut || player.coins < u.cost ? 'disabled' : ''}>Buy</button></div>
    </div>`;
  };
  const pw = (key) => {
    const p = POWER_UPS[key];
    return `<div class="shop-item">
      <div><b>${p.icon} ${p.name}</b> — ${p.blurb} <span class="nowrap">have ${player.powerUps[key]}</span></div>
      <div class="shop-buy"><span>${p.cost} 🪙</span>
      <button class="btn" data-power="${key}" ${player.coins < p.cost ? 'disabled' : ''}>Buy</button></div>
    </div>`;
  };
  overlay.innerHTML = `
  <div class="panel">
    <h2>🛒 Between rounds — spend your coins</h2>
    <p class="coins-line">You hold <b>${player.coins} 🪙</b> · Score <b>${player.score.toLocaleString('en-US')}</b></p>
    <h3>Power-ups</h3>${pw('bellows')}${pw('quench')}${pw('ember')}
    <h3>Permanent forge upgrades</h3>${up('spark')}${up('time')}${up('rack')}
    <button class="btn primary" id="shop-done">Next round →</button>
  </div>`;
  overlay.querySelectorAll('[data-power]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.power;
    if (player.coins >= POWER_UPS[key].cost) {
      player.coins -= POWER_UPS[key].cost;
      player.powerUps[key]++;
      showShop(player, onDone);
    }
  }));
  overlay.querySelectorAll('[data-upgrade]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.upgrade;
    if (player.coins >= UPGRADES[key].cost && player.upgrades[key] < UPGRADES[key].max) {
      player.coins -= UPGRADES[key].cost;
      player.upgrades[key]++;
      if (key === 'spark') player.maxSparks = 3 + player.upgrades.spark;
      showShop(player, onDone);
    }
  }));
  $('shop-done').addEventListener('click', () => { overlay.classList.add('hidden'); overlay.innerHTML = ''; onDone(); });
}

/** Round-cleared overlay. */
export function showRoundClear(roundDef, roundScore, player, onNext) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
  <div class="panel">
    <h2>✅ Round ${roundDef.round} · ${roundDef.name} cleared!</h2>
    <p>You forged ${roundDef.goal} words in the band. Round score <b>${roundScore.toLocaleString('en-US')}</b> · Total <b>${player.score.toLocaleString('en-US')}</b> · Coins <b>${player.coins} 🪙</b></p>
    <button class="btn primary" id="clear-next">Shop &amp; next round →</button>
  </div>`;
  $('clear-next').addEventListener('click', () => { overlay.classList.add('hidden'); overlay.innerHTML = ''; onNext(); });
}

/** Game over / victory overlay. */
export function showEnd(player, won, wordsForged, onRestart) {
  const overlay = $('overlay');
  overlay.classList.remove('hidden');
  const title = won ? '🏆 SUNFORGE MASTER!' : '💔 The forge went cold';
  const line = won
    ? `You forged ${wordsForged} words across all 5 rounds. Final score <b>${player.score.toLocaleString('en-US')}</b> · best streak ×${1 + Math.min(player.bestStreak, 4)}.`
    : `You forged ${wordsForged} words and cleared ${player.roundsCleared} of 5 rounds. Final score <b>${player.score.toLocaleString('en-US')}</b>.`;
  overlay.innerHTML = `
  <div class="panel">
    <h2>${title}</h2>
    <p>${line}</p>
    <p>Letterforge — 5 rounds · 2,115 words · 3 power-ups. Play again to beat your score.</p>
    <button class="btn primary" id="end-restart">🔥 Forge again</button>
  </div>`;
  $('end-restart').addEventListener('click', () => { overlay.classList.add('hidden'); overlay.innerHTML = ''; onRestart(); });
}
