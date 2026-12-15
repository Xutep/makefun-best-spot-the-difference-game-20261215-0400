// main.js — boot, stage scaling, the menu / pause / win / lose screens,
// saved progress, and wiring the HUD buttons to the engine.

import { Game, formatClock } from "./engine.js";
import { LEVELS, levelDiffCount, totalDifferences } from "./scenes.js";

const $ = (id) => document.getElementById(id);

const dom = {
  stage: $("stage"),
  canvasLeft: $("canvas-left"),
  canvasRight: $("canvas-right"),
  levelName: $("level-name"),
  levelTag: $("level-tag"),
  pips: $("pips"),
  counterText: $("counter-text"),
  timerText: $("timer-text"),
  timerFill: $("timer-fill"),
  scoreText: $("score-text"),
  btnHint: $("btn-hint"),
  hintCount: $("hint-count"),
  btnLens: $("btn-lens"),
  btnPause: $("btn-pause"),
  btnSound: $("btn-sound"),
  btnMenu: $("btn-menu"),
  toast: $("toast"),
  streakText: $("streak-text"),
  overlay: $("overlay"),
  overlayCard: $("overlay-card"),
};

/* ---------------- saved progress ---------------- */

const SAVE_KEY = "twin-lanterns-progress-v1";

function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.stars) && Array.isArray(parsed.best)) return parsed;
    }
  } catch {
    // A fresh start is fine if storage is unavailable.
  }
  return { stars: LEVELS.map(() => 0), best: LEVELS.map(() => 0) };
}

const progress = loadProgress();

function saveProgress() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch {
    // Playing without saving beats crashing.
  }
}

function isUnlocked(index) {
  return index === 0 || progress.stars[index - 1] > 0;
}

function starRow(stars, className = "stars") {
  let html = `<span class="${className}">`;
  for (let i = 0; i < 3; i++) {
    html += i < stars ? "★" : '<span class="dim">★</span>';
  }
  return html + "</span>";
}

/* ---------------- game + screens ---------------- */

let screen = "menu"; // menu | playing | paused | won | lost

const game = new Game(dom, {
  onWin: showWin,
  onLose: showLose,
  onPauseKey: () => {
    if (screen === "playing") showPause();
    else if (screen === "paused") resume();
    else if (screen === "won" || screen === "lost") showMenu();
  },
});

function showOverlay(html) {
  dom.overlayCard.innerHTML = html;
  dom.overlay.hidden = false;
}

function hideOverlay() {
  dom.overlay.hidden = true;
  dom.overlayCard.innerHTML = "";
}

function startLevel(index) {
  screen = "playing";
  hideOverlay();
  dom.btnPause.textContent = "Pause";
  game.sound.wake();
  game.loadLevel(index);
}

function showMenu() {
  screen = "menu";
  game.setPaused(true);
  const cards = LEVELS.map((level, i) => {
    const unlocked = isUnlocked(i);
    const best = progress.best[i] ? ` · best ${progress.best[i]}` : "";
    return `<button class="level-card" data-level="${i}" ${unlocked ? "" : "disabled"}>
      <div class="num">Level ${i + 1}${unlocked ? "" : " · locked"}</div>
      <div class="name">${level.name}</div>
      <div class="meta">${levelDiffCount(level)} differences · ${formatClock(level.seconds)}${best}</div>
      ${starRow(progress.stars[i])}
    </button>`;
  }).join("");
  const totalStars = progress.stars.reduce((a, b) => a + b, 0);
  showOverlay(`
    <h1>Twin Lanterns</h1>
    <p class="sub">Two pictures, almost the same. ${totalDifferences()} differences hide across six scenes — ${totalStars} of ${LEVELS.length * 3} stars lit so far.</p>
    <p class="how">Click a difference in <b>either picture</b> to ring it. Fast finds build a <b>streak</b> worth more points,
    a wrong click costs <b>5 seconds</b>, and each level gives you <b>3 hints</b> and a <b>magnifier</b> (Z).
    Keyboard works too: arrows move the golden cursor, Enter marks it.</p>
    <div class="level-grid">${cards}</div>`);
  for (const card of dom.overlayCard.querySelectorAll(".level-card")) {
    card.addEventListener("click", () => {
      game.sound.click();
      startLevel(Number(card.dataset.level));
    });
  }
}

function showPause() {
  screen = "paused";
  game.setPaused(true);
  dom.btnPause.textContent = "Resume";
  showOverlay(`
    <h2>Paused</h2>
    <p class="sub">${game.level.name} — ${game.remaining()} of ${levelDiffCount(game.level)} differences still hiding, ${formatClock(game.timeLeft)} on the clock.</p>
    <div class="overlay-actions">
      <button id="ov-resume">Keep looking</button>
      <button id="ov-restart" class="ghost">Restart level</button>
      <button id="ov-menu" class="ghost">Level menu</button>
    </div>`);
  $("ov-resume").addEventListener("click", resume);
  $("ov-restart").addEventListener("click", () => startLevel(game.levelIndex));
  $("ov-menu").addEventListener("click", showMenu);
}

function resume() {
  screen = "playing";
  game.setPaused(false);
  dom.btnPause.textContent = "Pause";
  hideOverlay();
}

function showWin(result) {
  screen = "won";
  const i = result.levelIndex;
  progress.stars[i] = Math.max(progress.stars[i], result.stars);
  progress.best[i] = Math.max(progress.best[i], result.score);
  saveProgress();
  const isLast = i === LEVELS.length - 1;
  const foundList = result.labels.map((label) => `<b>✓</b> ${label}`).join(" &nbsp;·&nbsp; ");
  showOverlay(`
    <h2>${isLast ? "Every lantern lit!" : "Scene complete!"}</h2>
    ${starRow(result.stars, "big-stars")}
    <div class="stat-row">
      <div class="stat"><b>${result.score}</b><span>score</span></div>
      <div class="stat"><b>${formatClock(result.timeLeft)}</b><span>time left</span></div>
      <div class="stat"><b>+${result.timeBonus}</b><span>time bonus</span></div>
      <div class="stat"><b>${result.mistakes}</b><span>wrong clicks</span></div>
      <div class="stat"><b>x${result.bestStreak}</b><span>best streak</span></div>
    </div>
    <p class="found-list">${foundList}</p>
    <div class="overlay-actions">
      ${isLast ? "" : `<button id="ov-next">Next: ${LEVELS[i + 1].name}</button>`}
      <button id="ov-replay" class="ghost">Replay</button>
      <button id="ov-menu" class="ghost">Level menu</button>
    </div>`);
  if (!isLast) $("ov-next").addEventListener("click", () => startLevel(i + 1));
  $("ov-replay").addEventListener("click", () => startLevel(i));
  $("ov-menu").addEventListener("click", showMenu);
}

function showLose(result) {
  screen = "lost";
  const missed = result.missed.map((label) => `• ${label}`).join("<br>");
  showOverlay(`
    <h2>Out of time</h2>
    <p class="sub">You found ${result.foundCount} of ${result.total} in ${LEVELS[result.levelIndex].name}. The rings on the pictures show the rest:</p>
    <p class="found-list">${missed}</p>
    <div class="overlay-actions">
      <button id="ov-retry">Try again</button>
      <button id="ov-menu" class="ghost">Level menu</button>
    </div>`);
  $("ov-retry").addEventListener("click", () => startLevel(result.levelIndex));
  $("ov-menu").addEventListener("click", showMenu);
}

/* ---------------- HUD buttons + stage scaling ---------------- */

dom.btnHint.addEventListener("click", () => game.useHint());
dom.btnLens.addEventListener("click", () => game.toggleLens());
dom.btnSound.addEventListener("click", () => game.toggleSound());
dom.btnPause.addEventListener("click", () => {
  if (screen === "playing") showPause();
  else if (screen === "paused") resume();
});
dom.btnMenu.addEventListener("click", () => {
  if (screen === "playing" || screen === "paused") showMenu();
});
window.addEventListener("keydown", (event) => {
  if (screen === "menu" && /^[1-6]$/.test(event.key)) {
    const index = Number(event.key) - 1;
    if (isUnlocked(index)) startLevel(index);
  }
});

// The stage is designed at 1280x480; scale it to fit any desktop window.
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 480);
  dom.stage.style.transform = `scale(${scale})`;
}
window.addEventListener("resize", fitStage);
fitStage();

// Paint level 1 behind the menu so the first screen already shows the game.
game.loadLevel(0);
game.setPaused(true);
showMenu();
