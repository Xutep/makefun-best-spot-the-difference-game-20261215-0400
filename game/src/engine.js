// engine.js — the game itself: level state, timer, score, streaks,
// hints, mouse and keyboard input, the magnifier lens and the render
// loop that composites the pre-painted panels with markers and effects.

import { LEVELS } from "./scenes.js";
import { SCENE_W, SCENE_H } from "./paint.js";
import { Effects } from "./effects.js";
import { SoundBank } from "./audio.js";

const RENDER_SCALE = 2;          // canvas backing store is 2x for sharpness
const WRONG_TIME_PENALTY = 5;    // seconds
const WRONG_SCORE_PENALTY = 50;
const HINT_SCORE_COST = 150;
const HINTS_PER_LEVEL = 3;
const BASE_FIND_SCORE = 100;
const STREAK_BONUS = 20;
const TIME_BONUS_PER_SECOND = 5;

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export class Game {
  constructor(dom, hooks) {
    this.dom = dom;
    this.hooks = hooks;
    this.sound = new SoundBank();
    this.effects = new Effects();
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.found = new Set();
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.mistakes = 0;
    this.hintsLeft = HINTS_PER_LEVEL;
    this.hintsUsed = 0;
    this.timeLeft = this.level.seconds;
    this.playing = false;
    this.paused = false;
    this.over = false;
    this.revealed = false;
    this.lensOn = false;
    this.mouse = { panel: 0, x: SCENE_W / 2, y: SCENE_H / 2, inside: false };
    this.cursor = { x: SCENE_W / 2, y: SCENE_H / 2, active: false };
    this.shake = { panel: -1, until: 0 };
    this.lastWholeSecond = -1;
    this.toastTimer = 0;
    this.panelImages = [null, null];
    this.lastFrame = performance.now();
    this.bindInput();
    requestAnimationFrame((t) => this.frame(t));
  }

  /* ---------------- level lifecycle ---------------- */

  loadLevel(index) {
    this.levelIndex = index;
    this.level = LEVELS[index];
    this.found = new Set();
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.mistakes = 0;
    this.hintsLeft = HINTS_PER_LEVEL;
    this.hintsUsed = 0;
    this.timeLeft = this.level.seconds;
    this.playing = true;
    this.paused = false;
    this.over = false;
    this.revealed = false;
    this.lastWholeSecond = -1;
    this.effects.reset();
    this.paintPanels();
    this.buildPips();
    this.syncHud();
    this.setStreakText(`Find ${this.level.scene.diffs.length} differences. Click either picture.`);
    this.toast(`${this.level.name} — ${this.level.tagline}`);
  }

  // Paint both panels once, offscreen: left with no differences switched
  // on, right with all of them. The frame loop then only composites.
  paintPanels() {
    const all = new Set(this.level.scene.diffs.map((d) => d.id));
    this.panelImages = [new Set(), all].map((active) => {
      const canvas = document.createElement("canvas");
      canvas.width = SCENE_W * RENDER_SCALE;
      canvas.height = SCENE_H * RENDER_SCALE;
      const ctx = canvas.getContext("2d");
      ctx.scale(RENDER_SCALE, RENDER_SCALE);
      this.level.scene.paint(ctx, active);
      return canvas;
    });
  }

  remaining() {
    return this.level.scene.diffs.length - this.found.size;
  }

  /* ---------------- guessing ---------------- */

  guess(x, y, panel) {
    if (!this.playing || this.paused || this.over) return;
    this.sound.wake();
    const diffs = this.level.scene.diffs;
    let nearest = null;
    let nearestDist = Infinity;
    for (const diff of diffs) {
      const dist = Math.hypot(diff.x - x, diff.y - y);
      if (dist < nearestDist) {
        nearest = diff;
        nearestDist = dist;
      }
    }
    if (nearest && nearestDist <= Math.max(26, nearest.r)) {
      if (this.found.has(nearest.id)) {
        this.toast("Already found that one.");
        return;
      }
      this.onFound(nearest);
    } else {
      this.onWrong(x, y, panel);
    }
  }

  onFound(diff) {
    this.found.add(diff.id);
    const gained = BASE_FIND_SCORE + this.streak * STREAK_BONUS;
    this.score += gained;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.effects.burst(diff.x, diff.y);
    this.effects.floater(diff.x, diff.y - 30, `+${gained}`);
    this.sound.found(this.streak);
    this.toast(diff.label);
    this.setStreakText(
      this.remaining() === 0
        ? "That was the last one!"
        : `Streak x${this.streak} — next find is worth ${BASE_FIND_SCORE + this.streak * STREAK_BONUS}.`,
    );
    this.syncHud();
    if (this.remaining() === 0) this.win();
  }

  onWrong(x, y, panel) {
    this.mistakes += 1;
    this.streak = 0;
    this.timeLeft = Math.max(0, this.timeLeft - WRONG_TIME_PENALTY);
    this.score = Math.max(0, this.score - WRONG_SCORE_PENALTY);
    this.effects.cross(x, y);
    this.effects.floater(x, y - 24, `-${WRONG_TIME_PENALTY}s`, "#ff9a8a");
    this.shake = { panel, until: performance.now() + 260 };
    this.sound.wrong();
    this.setStreakText(`Not there — ${WRONG_TIME_PENALTY} seconds gone. Keep looking.`);
    this.syncHud();
    if (this.timeLeft <= 0) this.lose();
  }

  useHint() {
    if (!this.playing || this.paused || this.over || this.hintsLeft <= 0) return;
    const hidden = this.level.scene.diffs.filter((d) => !this.found.has(d.id));
    if (!hidden.length) return;
    this.sound.wake();
    const diff = hidden[Math.floor(Math.random() * hidden.length)];
    this.hintsLeft -= 1;
    this.hintsUsed += 1;
    this.score = Math.max(0, this.score - HINT_SCORE_COST);
    this.effects.showHint(diff.x, diff.y);
    this.sound.hint();
    this.toast("Hint: one difference hides inside the blue ring.");
    this.syncHud();
  }

  win() {
    this.over = true;
    const timeBonus = Math.round(this.timeLeft) * TIME_BONUS_PER_SECOND;
    this.score += timeBonus;
    const stars = this.mistakes <= 1 && this.hintsUsed === 0 ? 3
      : this.mistakes <= 4 && this.hintsUsed <= 1 ? 2 : 1;
    this.effects.celebrate(SCENE_W);
    this.sound.win();
    this.syncHud();
    const result = {
      levelIndex: this.levelIndex,
      score: this.score,
      stars,
      timeLeft: this.timeLeft,
      timeBonus,
      mistakes: this.mistakes,
      hintsUsed: this.hintsUsed,
      bestStreak: this.bestStreak,
      labels: this.level.scene.diffs.map((d) => d.label),
    };
    setTimeout(() => this.hooks.onWin(result), 850);
  }

  lose() {
    if (this.over) return;
    this.over = true;
    this.revealed = true;
    this.sound.lose();
    this.toast("Time up — the rings show what was hiding.");
    this.syncHud();
    const result = {
      levelIndex: this.levelIndex,
      score: this.score,
      foundCount: this.found.size,
      total: this.level.scene.diffs.length,
      missed: this.level.scene.diffs.filter((d) => !this.found.has(d.id)).map((d) => d.label),
    };
    setTimeout(() => this.hooks.onLose(result), 1100);
  }

  /* ---------------- controls ---------------- */

  setPaused(paused) {
    if (!this.playing || this.over) return;
    this.paused = paused;
  }

  toggleLens() {
    this.lensOn = !this.lensOn;
    this.dom.btnLens.classList.toggle("on", this.lensOn);
    if (this.lensOn) this.toast("Magnifier on — move the mouse over a picture. Z turns it off.");
    return this.lensOn;
  }

  toggleSound() {
    const on = this.sound.toggle();
    this.dom.btnSound.textContent = on ? "Sound on" : "Sound off";
    return on;
  }

  bindInput() {
    const canvases = [this.dom.canvasLeft, this.dom.canvasRight];
    canvases.forEach((canvas, panel) => {
      canvas.addEventListener("pointermove", (event) => {
        const pos = this.toScene(canvas, event);
        this.mouse = { panel, x: pos.x, y: pos.y, inside: true };
        this.cursor.active = false;
      });
      canvas.addEventListener("pointerleave", () => {
        if (this.mouse.panel === panel) this.mouse.inside = false;
      });
      canvas.addEventListener("pointerdown", (event) => {
        const pos = this.toScene(canvas, event);
        this.mouse = { panel, x: pos.x, y: pos.y, inside: true };
        this.guess(pos.x, pos.y, panel);
      });
    });
    window.addEventListener("keydown", (event) => this.onKey(event));
  }

  toScene(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * SCENE_W,
      y: ((event.clientY - rect.top) / rect.height) * SCENE_H,
    };
  }

  onKey(event) {
    const key = event.key.toLowerCase();
    const step = event.shiftKey ? 40 : 15;
    const moves = {
      arrowleft: [-step, 0], a: [-step, 0],
      arrowright: [step, 0], d: [step, 0],
      arrowup: [0, -step], w: [0, -step],
      arrowdown: [0, step], s: [0, step],
    };
    if (moves[key] && this.playing && !this.over) {
      event.preventDefault();
      this.cursor.active = true;
      this.cursor.x = Math.min(SCENE_W - 6, Math.max(6, this.cursor.x + moves[key][0]));
      this.cursor.y = Math.min(SCENE_H - 6, Math.max(6, this.cursor.y + moves[key][1]));
      this.sound.wake();
      return;
    }
    if ((key === "enter" || key === " ") && this.cursor.active) {
      event.preventDefault();
      this.guess(this.cursor.x, this.cursor.y, 0);
      return;
    }
    if (key === "h") this.useHint();
    else if (key === "z") this.toggleLens();
    else if (key === "m") this.toggleSound();
    else if (key === "p" || key === "escape") this.hooks.onPauseKey();
    else if (key === "r" && this.playing && !this.paused && !this.over) this.loadLevel(this.levelIndex);
  }

  /* ---------------- HUD ---------------- */

  buildPips() {
    this.dom.pips.innerHTML = "";
    for (const diff of this.level.scene.diffs) {
      const pip = document.createElement("span");
      pip.className = "pip";
      pip.dataset.id = diff.id;
      this.dom.pips.appendChild(pip);
    }
  }

  syncHud() {
    const total = this.level.scene.diffs.length;
    this.dom.levelName.textContent = this.level.name;
    this.dom.levelTag.textContent = `Level ${this.levelIndex + 1} of ${LEVELS.length} · ${total} differences`;
    for (const pip of this.dom.pips.children) {
      pip.classList.toggle("found", this.found.has(pip.dataset.id));
    }
    const left = this.remaining();
    this.dom.counterText.textContent = left === 0
      ? "All found!"
      : `${this.found.size} found · ${left} remaining`;
    this.dom.scoreText.textContent = String(this.score);
    this.dom.hintCount.textContent = String(this.hintsLeft);
    this.dom.btnHint.disabled = this.hintsLeft <= 0 || this.over;
    this.syncTimer();
  }

  syncTimer() {
    this.dom.timerText.textContent = formatClock(this.timeLeft);
    const frac = Math.max(0, Math.min(1, this.timeLeft / this.level.seconds));
    this.dom.timerFill.style.width = `${frac * 100}%`;
    const low = this.timeLeft <= 20 && this.playing && !this.over;
    this.dom.timerText.classList.toggle("low", low);
    this.dom.timerFill.classList.toggle("low", low);
  }

  setStreakText(text) {
    this.dom.streakText.textContent = text;
  }

  toast(text) {
    this.dom.toast.textContent = text;
    this.dom.toast.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.dom.toast.classList.remove("show"), 2600);
  }

  /* ---------------- frame loop ---------------- */

  frame(nowMs) {
    const dt = Math.min(0.05, (nowMs - this.lastFrame) / 1000);
    this.lastFrame = nowMs;
    if (this.playing && !this.paused && !this.over) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      const whole = Math.ceil(this.timeLeft);
      if (whole !== this.lastWholeSecond) {
        this.lastWholeSecond = whole;
        if (whole <= 10 && whole > 0) this.sound.tick();
        this.syncTimer();
      }
      if (this.timeLeft <= 0) this.lose();
    }
    if (!this.paused) this.effects.update(dt);
    this.drawPanel(this.dom.canvasLeft, 0, nowMs / 1000);
    this.drawPanel(this.dom.canvasRight, 1, nowMs / 1000);
    requestAnimationFrame((t) => this.frame(t));
  }

  drawPanel(canvas, panel, now) {
    const ctx = canvas.getContext("2d");
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 0, 0);
    ctx.clearRect(0, 0, SCENE_W, SCENE_H);
    let dx = 0;
    if (this.shake.panel === panel && performance.now() < this.shake.until) {
      dx = Math.sin(now * 90) * 3.2;
    }
    if (this.panelImages[panel]) {
      ctx.drawImage(this.panelImages[panel], dx, 0, SCENE_W, SCENE_H);
    }
    ctx.save();
    ctx.translate(dx, 0);
    for (const diff of this.level.scene.diffs) {
      if (this.found.has(diff.id) || this.revealed) {
        this.effects.drawMarker(ctx, diff, now);
      }
    }
    this.effects.draw(ctx, now);
    if (this.cursor.active && this.playing && !this.over) this.drawCursor(ctx);
    ctx.restore();
    if (this.lensOn && this.mouse.inside && this.mouse.panel === panel && !this.paused) {
      this.drawLens(ctx, panel, now);
    }
    this.effects.drawConfetti(ctx);
    if (this.paused) {
      ctx.fillStyle = "rgba(10,12,24,0.45)";
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
    }
  }

  drawCursor(ctx) {
    const { x, y } = this.cursor;
    ctx.save();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2.6;
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.stroke();
    for (const [x1, y1, x2, y2] of [[x - 25, y, x - 10, y], [x + 10, y, x + 25, y], [x, y - 25, x, y - 10], [x, y + 10, x, y + 25]]) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(x, y, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawLens(ctx, panel, now) {
    const { x, y } = this.mouse;
    const radius = 76;
    const zoom = 2.15;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(zoom, zoom);
    ctx.translate(-x, -y);
    if (this.panelImages[panel]) ctx.drawImage(this.panelImages[panel], 0, 0, SCENE_W, SCENE_H);
    for (const diff of this.level.scene.diffs) {
      if (this.found.has(diff.id) || this.revealed) this.effects.drawMarker(ctx, diff, now);
    }
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = "#e8a94e";
    ctx.lineWidth = 5;
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#8a5a1d";
    ctx.lineWidth = 11;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + radius * 0.68, y + radius * 0.68);
    ctx.lineTo(x + radius * 0.68 + 34, y + radius * 0.68 + 34);
    ctx.stroke();
    ctx.restore();
  }
}
