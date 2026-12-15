// shots.mjs — plays Twin Lanterns in headless Chrome over CDP with real
// mouse clicks and takes the four entry screenshots at 1280x480.
// It also plays every level to completion, which doubles as a playtest:
// if a difference cannot be clicked, the run fails loudly.
//
//   node tools/shots.mjs
//
// Screenshots land in screenshots/; extra QA frames of every scene land
// in /tmp/twin-lanterns-qa/ for eyeballing. Needs a Chrome/Chromium
// binary: set CHROME_PATH, or have Playwright's chromium installed.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LEVELS } from "../game/src/scenes.js";
import { SCENE_W, SCENE_H } from "../game/src/paint.js";

const repoDir = dirname(dirname(fileURLToPath(import.meta.url)));
const shotsDir = join(repoDir, "screenshots");
const qaDir = "/tmp/twin-lanterns-qa";
const SERVE_PORT = 8091;
const DEBUG_PORT = 9333;
const MAX_SHOT_BYTES = 250 * 1024;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = join(process.env.HOME, ".cache", "ms-playwright");
  if (existsSync(cache)) {
    for (const entry of readdirSync(cache).sort().reverse()) {
      for (const rel of ["chrome-linux64/chrome", "chrome-headless-shell-linux64/headless_shell"]) {
        const candidate = join(cache, entry, rel);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  for (const name of ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"]) {
    if (existsSync(name)) return name;
  }
  throw new Error("No Chrome/Chromium found; set CHROME_PATH.");
}

/* ---------------- tiny CDP client ---------------- */

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(`evaluate failed: ${JSON.stringify(result.exceptionDetails).slice(0, 400)}`);
    }
    return result.result.value;
  }

  async click(x, y) {
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await sleep(60);
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await sleep(50);
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  }

  async move(x, y) {
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  }

  async key(key, code, vk) {
    await this.send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: vk });
    await sleep(40);
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk });
  }

  async screenshot(path) {
    for (const quality of [86, 76, 64, 52]) {
      const { data } = await this.send("Page.captureScreenshot", {
        format: "jpeg",
        quality,
        captureBeyondViewport: false,
      });
      const bytes = Buffer.from(data, "base64");
      if (bytes.length <= MAX_SHOT_BYTES || quality === 52) {
        writeFileSync(path, bytes);
        console.log(`  shot ${path.split("/").pop()} — ${bytes.length} bytes (jpeg q${quality})`);
        return bytes.length;
      }
    }
  }
}

/* ---------------- play helpers ---------------- */

async function elementCenter(cdp, selector) {
  const rect = await cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, width: r.width, height: r.height, left: r.left, top: r.top };
  })()`);
  if (!rect) throw new Error(`element not found: ${selector}`);
  return rect;
}

async function clickDiff(cdp, levelIndex, diffId, panel = 1) {
  const diff = LEVELS[levelIndex].scene.diffs.find((d) => d.id === diffId);
  if (!diff) throw new Error(`no diff ${diffId} in level ${levelIndex}`);
  const rect = await elementCenter(cdp, panel === 0 ? "#canvas-left" : "#canvas-right");
  const x = rect.left + (diff.x / SCENE_W) * rect.width;
  const y = rect.top + (diff.y / SCENE_H) * rect.height;
  await cdp.click(x, y);
}

async function foundIds(cdp) {
  return cdp.evaluate(
    `[...document.querySelectorAll('#pips .pip.found')].map((p) => p.dataset.id)`,
  );
}

async function waitForOverlayButton(cdp, id) {
  for (let i = 0; i < 40; i++) {
    const ready = await cdp.evaluate(
      `!document.getElementById('overlay').hidden && !!document.getElementById(${JSON.stringify(id)})`,
    );
    if (ready) return;
    await sleep(150);
  }
  throw new Error(`overlay button #${id} never appeared`);
}

// Click every remaining difference of the level, then prove the win.
async function finishLevel(cdp, levelIndex, alreadyClicked = []) {
  const done = new Set(alreadyClicked);
  for (const diff of LEVELS[levelIndex].scene.diffs) {
    if (done.has(diff.id)) continue;
    await clickDiff(cdp, levelIndex, diff.id, 1);
    await sleep(230);
  }
  let found = await foundIds(cdp);
  const missing = LEVELS[levelIndex].scene.diffs.filter((d) => !found.includes(d.id));
  for (const diff of missing) {
    console.log(`  retry click on ${diff.id} (first click missed)`);
    await clickDiff(cdp, levelIndex, diff.id, 0);
    await sleep(300);
  }
  found = await foundIds(cdp);
  const still = LEVELS[levelIndex].scene.diffs.filter((d) => !found.includes(d.id));
  if (still.length) {
    throw new Error(`level ${levelIndex + 1}: unclickable differences: ${still.map((d) => d.id).join(", ")}`);
  }
  await waitForOverlayButton(cdp, "ov-next").catch(async () => {
    await waitForOverlayButton(cdp, "ov-replay");
  });
  const heading = await cdp.evaluate(`document.querySelector('#overlay-card h2')?.textContent`);
  console.log(`  level ${levelIndex + 1} won (${heading})`);
}

async function clickOverlay(cdp, id) {
  const rect = await elementCenter(cdp, `#${id}`);
  await cdp.click(rect.x, rect.y);
  await sleep(450);
}

/* ---------------- main ---------------- */

async function main() {
  mkdirSync(shotsDir, { recursive: true });
  mkdirSync(qaDir, { recursive: true });

  const server = spawn("node", ["serve.ts"], {
    cwd: repoDir,
    env: { ...process.env, PORT: String(SERVE_PORT) },
    stdio: "ignore",
  });
  const chrome = spawn(findChrome(), [
    "--headless=new",
    "--no-sandbox",
    "--disable-dev-shm-usage",
    `--remote-debugging-port=${DEBUG_PORT}`,
    "--window-size=1280,480",
    "--hide-scrollbars",
    "--force-device-scale-factor=1",
    "--no-first-run",
    "--mute-audio",
    `--user-data-dir=/tmp/twin-lanterns-chrome`,
    "about:blank",
  ], { stdio: "ignore" });

  try {
    let targets = null;
    for (let i = 0; i < 50 && !targets; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
        targets = await res.json();
      } catch {
        await sleep(200);
      }
    }
    const page = targets.find((t) => t.type === "page");
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve);
      ws.addEventListener("error", reject);
    });
    const cdp = new Cdp(ws);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280, height: 480, deviceScaleFactor: 1, mobile: false,
    });
    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${SERVE_PORT}/` });
    await sleep(1100);

    // Fresh progress so the menu starts clean, then reload.
    await cdp.evaluate(`localStorage.clear()`);
    await cdp.send("Page.reload");
    await sleep(1000);

    console.log("Level 1 — cover shot mid-play");
    const card = await elementCenter(cdp, '.level-card[data-level="0"]');
    await cdp.click(card.x, card.y);
    await sleep(600);
    for (const id of ["moon", "big-lantern", "sign"]) {
      await clickDiff(cdp, 0, id, 1);
      await sleep(650);
    }
    await cdp.screenshot(join(shotsDir, "1-cover.jpg"));
    await finishLevel(cdp, 0, ["moon", "big-lantern", "sign"]);
    await sleep(500);
    await cdp.screenshot(join(shotsDir, "3-win.jpg"));

    console.log("Level 2 — harbor, played through");
    await clickOverlay(cdp, "ov-next");
    await clickDiff(cdp, 1, "sail", 1);
    await sleep(400);
    await clickDiff(cdp, 1, "lighthouse-band", 0);
    await sleep(400);
    await cdp.screenshot(join(qaDir, "qa-level2-harbor.jpg"));
    await finishLevel(cdp, 1, ["sail", "lighthouse-band"]);

    console.log("Level 3 — tea house with hint ring and magnifier");
    await clickOverlay(cdp, "ov-next");
    for (const id of ["snowcap", "blossom", "shoji"]) {
      await clickDiff(cdp, 2, id, 1);
      await sleep(550);
    }
    await cdp.key("h", "KeyH", 72);
    await sleep(400);
    await cdp.key("z", "KeyZ", 90);
    const right = await elementCenter(cdp, "#canvas-right");
    // Lens over the tea house roof and shoji, where the detail is.
    await cdp.move(right.left + (252 / SCENE_W) * right.width, right.top + (212 / SCENE_H) * right.height);
    await sleep(2750); // let the toast fade; the hint ring is still up
    await cdp.screenshot(join(shotsDir, "2-tea-house.jpg"));
    await cdp.key("z", "KeyZ", 90);
    await finishLevel(cdp, 2, ["snowcap", "blossom", "shoji"]);

    for (const levelIndex of [3, 4, 5]) {
      console.log(`Level ${levelIndex + 1} — ${LEVELS[levelIndex].name}, played through`);
      await clickOverlay(cdp, "ov-next");
      const first = LEVELS[levelIndex].scene.diffs[0];
      const second = LEVELS[levelIndex].scene.diffs[1];
      await clickDiff(cdp, levelIndex, first.id, 1);
      await sleep(450);
      await clickDiff(cdp, levelIndex, second.id, 0);
      await sleep(450);
      await cdp.screenshot(join(qaDir, `qa-level${levelIndex + 1}.jpg`));
      await finishLevel(cdp, levelIndex, [first.id, second.id]);
    }

    console.log("Menu with every star lit");
    await clickOverlay(cdp, "ov-menu");
    await sleep(500);
    await cdp.screenshot(join(shotsDir, "4-menu.jpg"));
    console.log("All levels played to completion; screenshots written.");
    ws.close();
  } finally {
    chrome.kill();
    server.kill();
  }
}

main().catch((error) => {
  console.error("shots failed:", error.message);
  process.exit(1);
});
