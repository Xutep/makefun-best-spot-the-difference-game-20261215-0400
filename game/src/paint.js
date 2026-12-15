// paint.js — every picture in Twin Lanterns is drawn here, with code only.
// A scene painter receives the canvas context and D, the set of difference
// ids that are "switched on" for this panel. The left panel is painted with
// an empty set, the right panel with every difference on, so the two panels
// are identical except exactly where a difference says otherwise.
// P(D, id, a, b) reads: a normally, b when difference `id` is on.

export const SCENE_W = 612;
export const SCENE_H = 392;

export function P(D, id, a, b) {
  return D.has(id) ? b : a;
}

// Deterministic pseudo-random generator: both panels must scatter their
// stars, petals and bubbles in exactly the same places.
export function rng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sky(ctx, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, SCENE_H);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SCENE_W, SCENE_H);
}

function stars(ctx, seed, count, ymax, color = "#ffffff") {
  const r = rng(seed);
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const x = r() * SCENE_W;
    const y = r() * ymax;
    const s = 0.7 + r() * 1.7;
    ctx.globalAlpha = 0.35 + r() * 0.65;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, color, rot = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fill();
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function rrect(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function poly(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function cloud(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  for (const [dx, dy, r] of [[0, 0, 22], [24, 4, 17], [-24, 5, 16], [8, -9, 16], [-10, -6, 14]]) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(x - 38 * s, y, 76 * s, 12 * s);
}

function bird(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x - 8 * s, y, 8 * s, Math.PI * 1.15, Math.PI * 1.95);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 8 * s, y, 8 * s, Math.PI * 1.05, Math.PI * 1.85);
  ctx.stroke();
}

function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// A paper lantern: ribbed oval with caps and a tassel.
function lantern(ctx, x, y, w, h, color, rib = "rgba(90,20,0,0.35)") {
  glow(ctx, x, y, w * 1.5, "rgba(255,190,90,0.28)");
  ellipse(ctx, x, y, w / 2, h / 2, color);
  ctx.strokeStyle = rib;
  ctx.lineWidth = 1.4;
  for (const f of [-0.62, -0.32, 0, 0.32, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(f) * w * 0.5 + 2, h / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  rect(ctx, x - w * 0.22, y - h / 2 - 4, w * 0.44, 6, "#7a3b14");
  rect(ctx, x - w * 0.22, y + h / 2 - 2, w * 0.44, 6, "#7a3b14");
  line(ctx, x, y + h / 2 + 4, x, y + h / 2 + 16, "#c0392b", 2.5);
  circle(ctx, x, y + h / 2 + 19, 3.5, "#e8a94e");
}

// A sagging string of small round lanterns between two points.
function lanternString(ctx, x1, y1, x2, y2, sag, count, colors, skipIndex = -1, recolorIndex = -1, recolor = "#ffffff") {
  ctx.strokeStyle = "rgba(20,16,40,0.8)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag * 2, x2, y2);
  ctx.stroke();
  for (let i = 0; i < count; i++) {
    if (i === skipIndex) continue;
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + sag * 2) + t * t * y2;
    const color = i === recolorIndex ? recolor : colors[i % colors.length];
    line(ctx, x, y, x, y + 7, "rgba(20,16,40,0.8)", 1.4);
    ellipse(ctx, x, y + 17, 9.5, 11, color);
    ellipse(ctx, x - 3, y + 13, 3.5, 5, "rgba(255,255,255,0.35)");
    rect(ctx, x - 4, y + 5, 8, 3.5, "#7a3b14");
  }
}

// Triangular bunting flags on a sagging rope.
function bunting(ctx, x1, y1, x2, y2, sag, count, colors, skipIndex = -1) {
  ctx.strokeStyle = "rgba(40,30,20,0.75)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag * 2, x2, y2);
  ctx.stroke();
  for (let i = 0; i < count; i++) {
    if (i === skipIndex) continue;
    const t = (i + 0.5) / count;
    const x = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * ((x1 + x2) / 2) + t * t * x2;
    const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + sag * 2) + t * t * y2;
    poly(ctx, [[x - 9, y], [x + 9, y], [x, y + 20]], colors[i % colors.length]);
  }
}

function pine(ctx, x, y, h, color, snow = false) {
  rect(ctx, x - 4, y - h * 0.16, 8, h * 0.16, "#5a3d22");
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const w = h * (0.52 - i * 0.1);
    const ty = y - h * 0.12 - i * h * 0.2;
    poly(ctx, [[x - w / 2, ty], [x + w / 2, ty], [x, ty - h * 0.34]], color);
    if (snow) poly(ctx, [[x - w / 4, ty - h * 0.17], [x + w / 4, ty - h * 0.17], [x, ty - h * 0.34]], "rgba(255,255,255,0.85)");
  }
}

function litWindow(ctx, x, y, w, h, lit, frame = "#3a2c1c") {
  rect(ctx, x - 3, y - 3, w + 6, h + 6, frame);
  rect(ctx, x, y, w, h, lit ? "#ffd98a" : "#2c3350");
  if (lit) glow(ctx, x + w / 2, y + h / 2, w * 1.1, "rgba(255,200,100,0.25)");
  line(ctx, x + w / 2, y, x + w / 2, y + h, frame, 2.5);
  line(ctx, x, y + h / 2, x + w, y + h / 2, frame, 2.5);
}

function cat(ctx, x, y, s, color = "#2b2440") {
  ellipse(ctx, x, y, 17 * s, 13 * s, color);                       // body
  circle(ctx, x + 13 * s, y - 13 * s, 10 * s, color);              // head
  poly(ctx, [[x + 5 * s, y - 20 * s], [x + 8 * s, y - 30 * s], [x + 13 * s, y - 21 * s]], color);
  poly(ctx, [[x + 15 * s, y - 21 * s], [x + 20 * s, y - 30 * s], [x + 22 * s, y - 19 * s]], color);
  ctx.strokeStyle = color;                                          // tail curl
  ctx.lineWidth = 5 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(x - 18 * s, y - 4 * s, 11 * s, Math.PI * 0.4, Math.PI * 1.5);
  ctx.stroke();
  circle(ctx, x + 16 * s, y - 14 * s, 1.7 * s, "#ffd166");         // eye
}

function signBoard(ctx, x, y, w, h, text, bg, fg) {
  rrect(ctx, x - w / 2, y - h / 2, w, h, 5, bg);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, 4);
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = `800 ${h * 0.52}px Georgia, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 1);
}

/* ------------------------------------------------------------------ */
/* Level 1 — Lantern Festival Street                                   */
/* ------------------------------------------------------------------ */

function paintLanternStreet(ctx, D) {
  sky(ctx, [[0, "#141a3d"], [0.55, "#2c2358"], [1, "#4a2b5e"]]);
  stars(ctx, 11, 90, 210);

  // Moon: crescent on the left, full on the right.
  const moonFull = P(D, "moon", false, true);
  glow(ctx, 522, 56, 62, "rgba(255,240,190,0.35)");
  circle(ctx, 522, 56, 27, "#f7ead0");
  if (!moonFull) circle(ctx, 536, 48, 24, "#1c2150");
  circle(ctx, 514, 64, 4, "rgba(200,180,140,0.5)");
  circle(ctx, 528, 44, 3, "rgba(200,180,140,0.45)");

  // Rooftop silhouettes with lit windows.
  rect(ctx, 0, 150, 150, 190, "#1d1a38");
  poly(ctx, [[-8, 152], [75, 108], [158, 152]], "#171430");
  rect(ctx, 462, 140, 150, 200, "#1d1a38");
  poly(ctx, [[454, 142], [537, 100], [620, 142]], "#171430");
  litWindow(ctx, 26, 182, 26, 34, true);
  litWindow(ctx, 92, 182, 26, 34, true);
  litWindow(ctx, 26, 244, 26, 34, false);
  litWindow(ctx, 92, 244, 26, 34, true);
  litWindow(ctx, 492, 176, 26, 34, true);
  litWindow(ctx, 552, 176, 26, 34, P(D, "window", true, false));
  litWindow(ctx, 492, 238, 26, 34, true);
  litWindow(ctx, 552, 238, 26, 34, true);

  // Distant rooftops in the middle.
  poly(ctx, [[150, 252], [230, 206], [310, 252]], "#241d47");
  poly(ctx, [[300, 252], [382, 200], [462, 252]], "#201a42");
  rect(ctx, 150, 252, 312, 88, "#241d47");

  // Strings of festival lanterns overhead.
  const palette = ["#ff5d5d", "#ffb84d", "#ffd166", "#7bd88a", "#5dc8ff", "#ff8ac2"];
  lanternString(ctx, 6, 66, 306, 40, 26, 9, palette);
  lanternString(ctx, 306, 40, 606, 70, 26, 9, palette.slice(2).concat(palette.slice(0, 2)));
  lanternString(ctx, 30, 138, 306, 112, 22, 8, palette.slice(3).concat(palette.slice(0, 3)));
  lanternString(ctx, 306, 112, 582, 142, 22, 8, palette.slice(1).concat(palette.slice(0, 1)));

  // Two big lanterns flanking the street.
  line(ctx, 86, 150, 86, 176, "#120e28", 3);
  lantern(ctx, 86, 208, 58, 66, P(D, "big-lantern", "#e2483d", "#1fa8a0"));
  line(ctx, 526, 150, 526, 176, "#120e28", 3);
  lantern(ctx, 526, 208, 58, 66, "#f08c2e");

  // Cobblestone street.
  rect(ctx, 0, 332, SCENE_W, 60, "#33254d");
  const r = rng(7);
  ctx.strokeStyle = "rgba(160,140,220,0.28)";
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 16; i++) {
      const x = i * 40 + (row % 2) * 20 + r() * 6;
      const y = 342 + row * 17;
      ctx.beginPath();
      ctx.ellipse(x, y, 17, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  glow(ctx, 306, 356, 190, "rgba(255,190,90,0.16)");

  // Tea stall, left.
  rect(ctx, 118, 268, 118, 66, "#5a3a24");
  rect(ctx, 118, 268, 118, 10, "#7a4e2e");
  for (let i = 0; i < 6; i++) {
    poly(ctx, [[112 + i * 21, 268], [133 + i * 21, 268], [128 + i * 21, 244], [117 + i * 21, 244]],
      i % 2 ? "#f4ecd8" : "#c0392b");
  }
  signBoard(ctx, 177, 292, 74, 30, P(D, "sign", "TEA", "PIE"), "#2e1c10", "#ffd98a");
  for (let i = 0; i < 4; i++) {           // jars on the counter
    rrect(ctx, 128 + i * 27, 316, 17, 15, 4, ["#b5651d", "#7a9e43", "#4e7fa8", "#a84e6e"][i]);
    rect(ctx, 131 + i * 27, 312, 11, 5, "#3a2c1c");
  }

  // Dumpling cart, right.
  rect(ctx, 384, 276, 104, 52, "#4e5e3a");
  rect(ctx, 384, 276, 104, 9, "#67784c");
  poly(ctx, [[378, 276], [494, 276], [478, 252], [394, 252]], "#8a5a2b");
  signBoard(ctx, 436, 300, 66, 26, "BUNS", "#24301a", "#e8f2c8");
  circle(ctx, 404, 336, 13, "#2b2440");
  circle(ctx, 404, 336, 5.5, "#8a7a5c");
  circle(ctx, 470, 336, 13, "#2b2440");
  circle(ctx, 470, 336, 5.5, "#8a7a5c");
  for (let i = 0; i < 3; i++) {           // steamer baskets
    ellipse(ctx, 404 + i * 32, 268, 14, 6, "#c9a35f");
    ellipse(ctx, 404 + i * 32, 262, 12, 5, "#dcb877");
  }

  // A cat watching the festival, centre of the street.
  if (!D.has("cat")) cat(ctx, 306, 352, 1.15);

  // Potted plants by the stalls.
  for (const px of [104, 500]) {
    poly(ctx, [[px - 13, 352], [px + 13, 352], [px + 9, 330], [px - 9, 330]], "#a8502e");
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = "#4e8a4a";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(px, 332);
      ctx.quadraticCurveTo(px + i * 7, 312, px + i * 11, 300 + Math.abs(i) * 5);
      ctx.stroke();
    }
  }
}

const lanternStreet = {
  diffs: [
    { id: "moon", x: 522, y: 56, r: 36, label: "The moon is full, not a crescent" },
    { id: "big-lantern", x: 86, y: 208, r: 38, label: "The big left lantern turned teal" },
    { id: "window", x: 565, y: 193, r: 30, label: "A window on the right went dark" },
    { id: "sign", x: 177, y: 292, r: 38, label: "The tea stall sign says PIE" },
    { id: "cat", x: 306, y: 346, r: 36, label: "The cat in the street is gone" },
  ],
  paint: paintLanternStreet,
};

/* ------------------------------------------------------------------ */
/* Level 2 — Harbor at Dawn                                            */
/* ------------------------------------------------------------------ */

function sailboat(ctx, x, y, s, sailColor, hullColor) {
  poly(ctx, [[x - 34 * s, y], [x + 34 * s, y], [x + 24 * s, y + 15 * s], [x - 24 * s, y + 15 * s]], hullColor);
  line(ctx, x, y, x, y - 62 * s, "#4a3421", 3.4 * s);
  poly(ctx, [[x + 3 * s, y - 60 * s], [x + 3 * s, y - 6 * s], [x + 30 * s, y - 6 * s]], sailColor);
  poly(ctx, [[x - 3 * s, y - 54 * s], [x - 3 * s, y - 6 * s], [x - 24 * s, y - 6 * s]], "#f7f2e2");
  poly(ctx, [[x, y - 62 * s], [x + 15 * s, y - 57 * s], [x, y - 51 * s]], "#e2483d");
}

function paintHarborDawn(ctx, D) {
  sky(ctx, [[0, "#3a4a8a"], [0.38, "#c65d7b"], [0.62, "#f2a65a"], [0.66, "#f7c873"]]);
  stars(ctx, 23, 34, 90);

  // Low sun and its glitter path on the water.
  glow(ctx, 128, 238, 96, "rgba(255,205,110,0.55)");
  circle(ctx, 128, 238, 34, "#ffd98a");
  circle(ctx, 128, 238, 27, "#ffe9b0");

  cloud(ctx, 96, 74, 1.15, "rgba(255,205,190,0.85)");
  cloud(ctx, 300, 52, 0.9, "rgba(255,190,180,0.75)");
  cloud(ctx, 470, 88, 1.05, "rgba(255,205,190,0.8)");
  cloud(ctx, 560, 44, 0.7, "rgba(255,190,180,0.7)");

  // Gulls.
  bird(ctx, 210, 96, 1, "#2c3350");
  bird(ctx, 262, 76, 0.8, "#2c3350");
  if (!D.has("gull")) bird(ctx, 348, 110, 0.9, "#2c3350");
  bird(ctx, 420, 70, 0.75, "#2c3350");
  bird(ctx, 176, 132, 0.7, "#2c3350");

  // Sea.
  const sea = ctx.createLinearGradient(0, 252, 0, SCENE_H);
  sea.addColorStop(0, "#e88a5c");
  sea.addColorStop(0.25, "#7a5a8a");
  sea.addColorStop(1, "#2e3a6e");
  ctx.fillStyle = sea;
  ctx.fillRect(0, 252, SCENE_W, SCENE_H - 252);
  const r = rng(31);
  ctx.strokeStyle = "rgba(255,220,170,0.5)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const y = 260 + r() * 122;
    const spread = 26 + (y - 252) * 0.85;
    const x = 128 + (r() - 0.5) * 2 * spread;
    const w = 9 + r() * 22;
    ctx.globalAlpha = 0.25 + r() * 0.55;
    line(ctx, x - w / 2, y, x + w / 2, y, "rgba(255,220,170,0.8)", 2.2);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(220,230,255,0.35)";
  for (let i = 0; i < 30; i++) {
    const x = r() * SCENE_W;
    const y = 262 + r() * 118;
    ctx.beginPath();
    ctx.arc(x, y, 9 + r() * 10, Math.PI * 1.08, Math.PI * 1.55);
    ctx.stroke();
  }

  // Headland and lighthouse, right.
  poly(ctx, [[452, 392], [486, 268], [540, 248], [612, 262], [612, 392]], "#3a3358");
  poly(ctx, [[486, 268], [540, 248], [612, 262], [612, 292], [520, 282]], "#4a4170");
  const lx = 548;
  poly(ctx, [[lx - 21, 262], [lx + 21, 262], [lx + 14, 150], [lx - 14, 150]], "#f4ecd8");
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(lx - 21, 262); ctx.lineTo(lx + 21, 262); ctx.lineTo(lx + 14, 150); ctx.lineTo(lx - 14, 150);
  ctx.closePath();
  ctx.clip();
  const band = P(D, "lighthouse-band", "#d64541", "#2e7fa8");
  rect(ctx, lx - 24, 168, 48, 22, band);
  rect(ctx, lx - 24, 212, 48, 22, band);
  ctx.restore();
  rect(ctx, lx - 17, 132, 34, 20, "#2c3350");
  rect(ctx, lx - 11, 136, 22, 13, P(D, "lamp", "#ffe9a0", "#39406b"));
  if (!D.has("lamp")) glow(ctx, lx, 142, 46, "rgba(255,230,150,0.5)");
  poly(ctx, [[lx - 20, 132], [lx + 20, 132], [lx, 112]], "#8a3324");
  litWindow(ctx, lx - 7, 240, 14, 18, true, "#5a4a3a");

  // Boats.
  sailboat(ctx, 196, 292, 1.05, "#f4ecd8", "#7a4e2e");
  sailboat(ctx, 336, 312, 0.9, P(D, "sail", "#4e8ac8", "#ffd166"), "#5a3a5e");
  sailboat(ctx, 448, 330, 0.72, "#e88ac2", "#3a5e4e");
  ellipse(ctx, 196, 316, 40, 5, "rgba(20,20,50,0.35)");
  ellipse(ctx, 336, 334, 34, 5, "rgba(20,20,50,0.35)");
  ellipse(ctx, 448, 348, 28, 4, "rgba(20,20,50,0.35)");

  // Fisher cottage and dock, left.
  rect(ctx, 18, 196, 92, 58, "#8a5a3e");
  poly(ctx, [[10, 198], [64, 162], [118, 198]], "#5e3a28");
  litWindow(ctx, 34, 214, 22, 26, true);
  rect(ctx, 74, 216, 24, 38, "#4e3220");
  circle(ctx, 93, 236, 2.6, "#ffd166");
  rect(ctx, 0, 308, 168, 10, "#6e4a2c");
  for (let i = 0; i < 6; i++) rect(ctx, 8 + i * 28, 318, 8, 34, "#54381f");
  for (let i = 0; i < 7; i++) line(ctx, 4 + i * 24, 308, 4 + i * 24, 318, "rgba(0,0,0,0.3)", 2);

  // Barrels and crates on the dock; one barrel is a difference.
  const barrelAt = (x, y) => {
    rrect(ctx, x, y, 24, 30, 6, "#9a6a38");
    line(ctx, x, y + 8, x + 24, y + 8, "#5e3f1e", 3);
    line(ctx, x, y + 22, x + 24, y + 22, "#5e3f1e", 3);
  };
  barrelAt(18, 278);
  barrelAt(46, 278);
  if (!D.has("barrel")) barrelAt(74, 278);
  rrect(ctx, 112, 282, 28, 26, 3, "#b5854a");
  line(ctx, 112, 282, 140, 308, "#7a5a30", 3);
  line(ctx, 140, 282, 112, 308, "#7a5a30", 3);

  // Flag pole at the end of the dock.
  line(ctx, 156, 308, 156, 226, "#4a3421", 4);
  poly(ctx, [[156, 226], [190, 236], [156, 248]], P(D, "flag", "#2e9e6b", "#e2483d"));
  circle(ctx, 156, 222, 4.5, "#ffd166");
}

const harborDawn = {
  diffs: [
    { id: "gull", x: 348, y: 110, r: 28, label: "One gull is missing from the sky" },
    { id: "lighthouse-band", x: 548, y: 201, r: 34, label: "The lighthouse stripes turned blue" },
    { id: "lamp", x: 548, y: 142, r: 28, label: "The lighthouse lamp is dark" },
    { id: "sail", x: 348, y: 288, r: 34, label: "The middle boat has a yellow sail" },
    { id: "barrel", x: 86, y: 293, r: 28, label: "A barrel vanished from the dock" },
    { id: "flag", x: 170, y: 237, r: 28, label: "The dock flag turned red" },
  ],
  paint: paintHarborDawn,
};

/* ------------------------------------------------------------------ */
/* Level 3 — Mountain Tea House                                        */
/* ------------------------------------------------------------------ */

function sakura(ctx, x, y, s, blossom, accent) {
  ctx.strokeStyle = "#4a3226";
  ctx.lineCap = "round";
  ctx.lineWidth = 13 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 8 * s, y - 60 * s, x - 6 * s, y - 108 * s);
  ctx.stroke();
  ctx.lineWidth = 7 * s;
  for (const [dx, dy] of [[-58, -128], [52, -140], [-24, -158], [30, -166]]) {
    ctx.beginPath();
    ctx.moveTo(x - 4 * s, y - 100 * s);
    ctx.quadraticCurveTo(x + dx * 0.6 * s, y + (dy + 26) * s, x + dx * s, y + dy * s);
    ctx.stroke();
  }
  const r = rng(41);
  const clusters = [[-62, -138, 40], [54, -150, 42], [-26, -172, 46], [34, -182, 44], [0, -140, 48], [-84, -112, 30], [82, -120, 32]];
  for (const [dx, dy, cr] of clusters) {
    for (let i = 0; i < 16; i++) {
      const a = r() * Math.PI * 2;
      const d = r() * cr * s;
      circle(ctx, x + dx * s + Math.cos(a) * d, y + dy * s + Math.sin(a) * d * 0.72,
        (8 + r() * 9) * s, r() < 0.24 ? accent : blossom);
    }
  }
}

function paintTeaHouse(ctx, D) {
  sky(ctx, [[0, "#a8c8e8"], [0.5, "#d8e8f2"], [1, "#f2e8d8"]]);
  glow(ctx, 84, 62, 70, "rgba(255,240,200,0.6)");
  circle(ctx, 84, 62, 26, "#fff3cf");
  cloud(ctx, 240, 56, 0.95, "rgba(255,255,255,0.9)");
  cloud(ctx, 480, 42, 0.8, "rgba(255,255,255,0.85)");

  // Snow-capped mountains; one cap shrinks as a difference.
  poly(ctx, [[-20, 240], [130, 84], [280, 240]], "#7a8ab0");
  const cap = P(D, "snowcap", 1, 0.55);
  poly(ctx, [[130 - 34 * cap, 84 + 40 * cap], [130, 84], [130 + 34 * cap, 84 + 40 * cap],
    [130 + 14 * cap, 84 + 30 * cap], [130, 84 + 42 * cap], [130 - 16 * cap, 84 + 28 * cap]], "#ffffff");
  poly(ctx, [[330, 240], [478, 66], [632, 240]], "#6878a4");
  poly(ctx, [[444, 106], [478, 66], [512, 106], [494, 94], [478, 108], [462, 92]], "#ffffff");
  poly(ctx, [[180, 240], [306, 128], [432, 240]], "#8a9ab8");
  poly(ctx, [[282, 150], [306, 128], [330, 150], [316, 142], [306, 152], [294, 140]], "#ffffff");
  rect(ctx, 0, 226, SCENE_W, 26, "rgba(255,255,255,0.35)");   // valley mist

  // Ground, stream and stepping stones.
  rect(ctx, 0, 248, SCENE_W, 144, "#7fae62");
  ellipse(ctx, 306, 404, 380, 66, "#8fbc70");
  poly(ctx, [[0, 344], [180, 330], [420, 338], [612, 326], [612, 392], [0, 392]], "#6fb7c9");
  const r = rng(53);
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 22; i++) {
    const x = r() * 580 + 10;
    const y = 344 + r() * 40;
    ctx.beginPath();
    ctx.arc(x, y, 10 + r() * 12, Math.PI * 1.1, Math.PI * 1.6);
    ctx.stroke();
  }
  for (const [x, y] of [[120, 366], [210, 376], [420, 368], [510, 378]]) {
    ellipse(ctx, x, y, 26, 9, "#9aa4ae");
    ellipse(ctx, x - 4, y - 3, 18, 6, "#b4bec8");
  }

  // Arched bridge over the stream; a railing post is a difference.
  ctx.strokeStyle = "#a8502e";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(306, 392, 118, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(306, 392, 132, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();
  for (let i = 0; i <= 8; i++) {
    if (i === 6 && D.has("bridge-post")) continue;
    const a = Math.PI * (1.2 + i * 0.075);
    line(ctx, 306 + Math.cos(a) * 118, 392 + Math.sin(a) * 118,
      306 + Math.cos(a) * 134, 392 + Math.sin(a) * 134, "#8a4024", 4.5);
  }

  // Tea house.
  const hx = 306;
  rect(ctx, hx - 104, 196, 208, 96, "#f2e4c8");
  rect(ctx, hx - 104, 196, 208, 10, "#d8c4a0");
  for (let i = 0; i < 5; i++) rect(ctx, hx - 104 + i * 52, 196, 7, 96, "#6e4a2c");
  // Curved tiled roof with a finial ornament.
  ctx.fillStyle = "#46536e";
  ctx.beginPath();
  ctx.moveTo(hx - 138, 202);
  ctx.quadraticCurveTo(hx, 128, hx + 138, 202);
  ctx.quadraticCurveTo(hx, 168, hx - 138, 202);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 2;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(hx + i * 27, 196 - Math.abs(i) * -2);
    ctx.quadraticCurveTo(hx + i * 20, 158, hx + i * 9, 146);
    ctx.stroke();
  }
  if (!D.has("finial")) {
    line(ctx, hx, 140, hx, 122, "#2c3350", 4);
    circle(ctx, hx, 116, 7, "#e8a94e");
    circle(ctx, hx, 116, 3, "#fff3cf");
  }
  // Shoji windows; the middle one lights up as a difference.
  const shoji = (x, lit) => {
    rect(ctx, x, 216, 40, 52, lit ? "#ffe2a0" : "#fdf8ec");
    ctx.strokeStyle = "#6e4a2c";
    ctx.lineWidth = 2.4;
    ctx.strokeRect(x, 216, 40, 52);
    for (let i = 1; i < 3; i++) line(ctx, x + i * 13.3, 216, x + i * 13.3, 268, "#6e4a2c", 1.8);
    for (let i = 1; i < 4; i++) line(ctx, x, 216 + i * 13, x + 40, 216 + i * 13, "#6e4a2c", 1.8);
    if (lit) glow(ctx, x + 20, 242, 44, "rgba(255,210,120,0.4)");
  };
  shoji(hx - 88, false);
  shoji(hx - 20, P(D, "shoji", false, true));
  shoji(hx + 48, false);
  // Round sign with a teapot mark.
  circle(ctx, hx + 84, 190, 15, "#a8502e");
  circle(ctx, hx + 84, 190, 11.5, "#f7ead0");
  ellipse(ctx, hx + 84, 193, 6.5, 4.5, "#46536e");
  poly(ctx, [[hx + 90, 190], [hx + 96, 186], [hx + 91, 194]], "#46536e");

  // Sakura left (one cluster turns white), pine right.
  sakura(ctx, 104, 330, 0.92, "#f2a7c3", P(D, "blossom", "#f7c8da", "#ffffff"));
  pine(ctx, 528, 336, 168, "#3e6e4e");
  pine(ctx, 566, 340, 122, "#35603f");
  const petals = rng(67);
  ctx.fillStyle = "rgba(247,200,218,0.9)";
  for (let i = 0; i < 26; i++) {
    ellipse(ctx, 30 + petals() * 220, 130 + petals() * 190, 3.4, 2.2, "rgba(247,200,218,0.9)", petals() * 3);
  }

  // Stone lanterns along the path; the left one's light is a difference.
  const stoneLantern = (x, y, lit) => {
    rect(ctx, x - 5, y - 34, 10, 34, "#8a929e");
    rrect(ctx, x - 13, y - 56, 26, 24, 3, "#9aa4ae");
    rect(ctx, x - 8, y - 51, 16, 14, lit ? "#ffd98a" : "#4a5468");
    if (lit) glow(ctx, x, y - 44, 34, "rgba(255,210,120,0.45)");
    poly(ctx, [[x - 18, y - 56], [x + 18, y - 56], [x, y - 72]], "#7a8492");
    circle(ctx, x, y - 75, 4, "#8a929e");
    rect(ctx, x - 14, y - 4, 28, 6, "#7a8492");
  };
  stoneLantern(196, 336, P(D, "stone-lantern", false, true));
  stoneLantern(424, 336, true);

  // Crane by the stream.
  if (!D.has("crane")) {
    const cx = 486, cy = 352;
    ellipse(ctx, cx, cy, 21, 11, "#f7f7f2", -0.25);
    ctx.strokeStyle = "#f7f7f2";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx + 16, cy - 6);
    ctx.quadraticCurveTo(cx + 30, cy - 24, cx + 26, cy - 36);
    ctx.stroke();
    circle(ctx, cx + 27, cy - 38, 6, "#f7f7f2");
    circle(ctx, cx + 27, cy - 41, 3, "#d64541");
    poly(ctx, [[cx + 32, cy - 38], [cx + 46, cy - 35], [cx + 32, cy - 33]], "#e8a94e");
    line(ctx, cx - 2, cy + 9, cx - 2, cy + 26, "#4a4a4a", 2.6);
    line(ctx, cx + 8, cy + 9, cx + 12, cy + 26, "#4a4a4a", 2.6);
    poly(ctx, [[cx - 20, cy - 4], [cx - 36, cy - 12], [cx - 18, cy + 4]], "#d8d8d2");
  }

  // Bamboo fence and shrubs.
  for (let i = 0; i < 7; i++) {
    rect(ctx, 18 + i * 15, 292, 7, 44, "#c9b877");
    line(ctx, 18 + i * 15, 306, 25 + i * 15, 306, "#a8945a", 2);
    line(ctx, 18 + i * 15, 322, 25 + i * 15, 322, "#a8945a", 2);
  }
  line(ctx, 14, 302, 122, 302, "#8a7648", 3.5);
  for (const [x, y, s] of [[160, 318, 1], [462, 320, 0.9], [66, 344, 0.8]]) {
    circle(ctx, x, y, 17 * s, "#5e9450");
    circle(ctx, x + 16 * s, y + 4 * s, 13 * s, "#6ea85e");
    circle(ctx, x - 15 * s, y + 5 * s, 12 * s, "#548a48");
  }
}

const teaHouse = {
  diffs: [
    { id: "snowcap", x: 130, y: 104, r: 34, label: "The left mountain lost some snow" },
    { id: "finial", x: 306, y: 124, r: 28, label: "The roof ornament is gone" },
    { id: "blossom", x: 104, y: 196, r: 52, label: "Sakura blossoms turned white" },
    { id: "shoji", x: 306, y: 242, r: 36, label: "The middle window is lit" },
    { id: "stone-lantern", x: 196, y: 292, r: 30, label: "The left stone lantern is lit" },
    { id: "bridge-post", x: 392, y: 300, r: 30, label: "A bridge railing post is missing" },
    { id: "crane", x: 492, y: 338, r: 38, label: "The crane by the stream is gone" },
  ],
  paint: paintTeaHouse,
};

/* ------------------------------------------------------------------ */
/* Level 4 — Desert Caravan Camp                                       */
/* ------------------------------------------------------------------ */

function tent(ctx, x, y, w, h, body, stripe) {
  poly(ctx, [[x - w / 2, y], [x + w / 2, y], [x, y - h]], body);
  poly(ctx, [[x - w * 0.22, y], [x + w * 0.22, y], [x, y - h * 0.62]], "#3a2a1c");
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y); ctx.lineTo(x, y - h);
  ctx.closePath();
  ctx.clip();
  rect(ctx, x - w / 2, y - h * 0.42, w, h * 0.13, stripe);
  rect(ctx, x - w / 2, y - h * 0.72, w, h * 0.1, stripe);
  ctx.restore();
  line(ctx, x, y - h, x, y - h - 16, "#5e4028", 3.5);
  poly(ctx, [[x, y - h - 16], [x + 20, y - h - 11], [x, y - h - 5]], stripe);
  line(ctx, x - w / 2, y, x - w / 2 - 16, y + 4, "rgba(90,60,30,0.7)", 2);
  line(ctx, x + w / 2, y, x + w / 2 + 16, y + 4, "rgba(90,60,30,0.7)", 2);
}

function cactus(ctx, x, y, s, arms) {
  ctx.fillStyle = "#3e7a4e";
  ctx.beginPath();
  ctx.roundRect(x - 11 * s, y - 96 * s, 22 * s, 96 * s, 11 * s);
  ctx.fill();
  if (arms.includes("left")) {
    ctx.beginPath();
    ctx.roundRect(x - 34 * s, y - 72 * s, 15 * s, 38 * s, 7 * s);
    ctx.fill();
    rect(ctx, x - 34 * s, y - 46 * s, 26 * s, 13 * s, "#3e7a4e");
  }
  if (arms.includes("right")) {
    ctx.beginPath();
    ctx.roundRect(x + 19 * s, y - 84 * s, 15 * s, 42 * s, 7 * s);
    ctx.fill();
    rect(ctx, x + 8 * s, y - 54 * s, 26 * s, 13 * s, "#3e7a4e");
  }
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1.6;
  for (const dx of [-5, 0, 5]) line(ctx, x + dx * s, y - 90 * s, x + dx * s, y - 6 * s, "rgba(255,255,255,0.3)", 1.6);
  circle(ctx, x, y - 100 * s, 6 * s, "#ff8ac2");
  circle(ctx, x, y - 100 * s, 2.6 * s, "#ffd166");
}

function camel(ctx, x, y, s, blanket) {
  const hide = "#a8743a";
  const dark = "#96692f";
  // Legs.
  ctx.strokeStyle = dark;
  ctx.lineWidth = 8 * s;
  ctx.lineCap = "round";
  for (const [lx, bend] of [[-38, 4], [-24, -3], [30, -4], [44, 3]]) {
    ctx.beginPath();
    ctx.moveTo(x + lx * s, y - 52 * s);
    ctx.lineTo(x + (lx + bend) * s, y - 26 * s);
    ctx.lineTo(x + lx * s, y);
    ctx.stroke();
  }
  ellipse(ctx, x, y - 66 * s, 56 * s, 27 * s, hide);                 // body
  ellipse(ctx, x - 16 * s, y - 90 * s, 21 * s, 17 * s, hide);        // hump
  ctx.strokeStyle = hide;                                            // neck
  ctx.lineWidth = 17 * s;
  ctx.beginPath();
  ctx.moveTo(x + 46 * s, y - 78 * s);
  ctx.quadraticCurveTo(x + 72 * s, y - 96 * s, x + 70 * s, y - 122 * s);
  ctx.stroke();
  ellipse(ctx, x + 76 * s, y - 126 * s, 15 * s, 9 * s, hide, 0.25);  // head
  poly(ctx, [[x + 62 * s, y - 132 * s], [x + 66 * s, y - 142 * s], [x + 70 * s, y - 131 * s]], dark);
  circle(ctx, x + 78 * s, y - 129 * s, 2.2 * s, "#2c1c10");
  ctx.strokeStyle = dark;                                            // tail
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(x - 54 * s, y - 78 * s);
  ctx.quadraticCurveTo(x - 64 * s, y - 56 * s, x - 60 * s, y - 38 * s);
  ctx.stroke();
  // Saddle blanket with a diamond pattern.
  rrect(ctx, x - 34 * s, y - 98 * s, 40 * s, 34 * s, 5 * s, blanket);
  poly(ctx, [[x - 14 * s, y - 94 * s], [x - 4 * s, y - 81 * s], [x - 14 * s, y - 68 * s], [x - 24 * s, y - 81 * s]], "#f7ead0");
  line(ctx, x - 34 * s, y - 64 * s, x + 6 * s, y - 64 * s, "#f7ead0", 3 * s);
}

function paintDesertCamp(ctx, D) {
  sky(ctx, [[0, "#2e2a5e"], [0.42, "#8a4a6e"], [0.68, "#e2703a"], [0.8, "#f2a65a"]]);
  stars(ctx, 71, 60, 130);
  // Early moon, top left; it vanishes as a difference.
  if (!D.has("moon")) {
    circle(ctx, 66, 52, 17, "#f7ead0");
    circle(ctx, 76, 46, 15, "#35306a");
  }
  // Setting sun with a halo ring; the ring is a difference.
  glow(ctx, 470, 196, 120, "rgba(255,170,80,0.5)");
  if (!D.has("sun-ring")) {
    ctx.strokeStyle = "rgba(255,220,160,0.75)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(470, 196, 58, 0, Math.PI * 2);
    ctx.stroke();
  }
  circle(ctx, 470, 196, 44, "#ffb84d");
  circle(ctx, 470, 196, 36, "#ffd98a");
  cloud(ctx, 190, 84, 0.9, "rgba(255,180,150,0.55)");
  cloud(ctx, 356, 58, 0.7, "rgba(255,180,150,0.45)");

  // Dunes.
  poly(ctx, [[0, 268], [150, 226], [330, 258], [612, 222], [612, 392], [0, 392]], "#c97f42");
  poly(ctx, [[0, 316], [200, 282], [430, 306], [612, 284], [612, 392], [0, 392]], "#e09a52");
  poly(ctx, [[0, 360], [260, 336], [612, 352], [612, 392], [0, 392]], "#eda95e");
  ctx.strokeStyle = "rgba(160,95,40,0.5)";
  ctx.lineWidth = 2.4;
  const r = rng(83);
  for (let i = 0; i < 18; i++) {
    const x = r() * 560 + 20;
    const y = 300 + r() * 80;
    ctx.beginPath();
    ctx.arc(x, y, 22 + r() * 26, Math.PI * 1.12, Math.PI * 1.5);
    ctx.stroke();
  }

  // Tents; the middle tent's stripe colour is a difference.
  tent(ctx, 118, 330, 138, 104, "#e8d8b8", "#a8502e");
  tent(ctx, 306, 344, 168, 126, "#f2e4c8", P(D, "tent-stripe", "#2e7fa8", "#c0392b"));
  tent(ctx, 492, 322, 116, 88, "#e0cda6", "#7a9e43");

  // Bunting between two poles behind the camp; one flag is a difference.
  line(ctx, 196, 330, 196, 238, "#5e4028", 4);
  line(ctx, 420, 336, 420, 244, "#5e4028", 4);
  bunting(ctx, 196, 242, 420, 248, 20, 9,
    ["#e2483d", "#ffd166", "#2e9e6b", "#5dc8ff", "#ff8ac2"], D.has("bunting-flag") ? 4 : -1);

  // Campfire in front of the middle tent; flame height is a difference.
  const fx = 306, fy = 372;
  glow(ctx, fx, fy - 16, 66, "rgba(255,160,60,0.45)");
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI;
    ellipse(ctx, fx + Math.cos(a) * 30, fy + 4 - Math.sin(a) * 5, 8, 5.5, "#8a7a68");
  }
  line(ctx, fx - 18, fy + 2, fx + 16, fy - 8, "#5e3a1e", 6);
  line(ctx, fx + 18, fy + 2, fx - 14, fy - 9, "#6e4626", 6);
  const flameH = P(D, "flame", 1, 0.55);
  poly(ctx, [[fx - 15, fy - 4], [fx, fy - 44 * flameH], [fx + 15, fy - 4]], "#e2703a");
  poly(ctx, [[fx - 9, fy - 4], [fx + 2, fy - 32 * flameH], [fx + 10, fy - 4]], "#ffb84d");
  poly(ctx, [[fx - 4.5, fy - 4], [fx + 1, fy - 20 * flameH], [fx + 6, fy - 4]], "#ffe9a0");
  const sparks = rng(97);
  ctx.fillStyle = "#ffd98a";
  for (let i = 0; i < 12; i++) {
    circle(ctx, fx + (sparks() - 0.5) * 44, fy - 30 - sparks() * 44, 1.6, "#ffd98a");
  }

  // Camel resting by the right tent; its blanket colour is a difference.
  camel(ctx, 498, 380, 0.84, P(D, "blanket", "#7a3a6e", "#2e9e6b"));

  // Cacti; the tall one's left arm is a difference.
  cactus(ctx, 44, 372, 1.05, P(D, "cactus-arm", ["left", "right"], ["right"]));
  cactus(ctx, 150, 382, 0.55, ["right"]);
  cactus(ctx, 578, 330, 0.6, ["left"]);

  // Clay pots and a rolled carpet by the left tent; one pot is a difference.
  const pot = (x, y, s, color) => {
    ellipse(ctx, x, y - 13 * s, 13 * s, 14 * s, color);
    rect(ctx, x - 6 * s, y - 32 * s, 12 * s, 9 * s, color);
    ellipse(ctx, x, y - 32 * s, 7 * s, 3 * s, "#5e3a1e");
  };
  pot(196, 366, 1, "#b5651d");
  if (!D.has("pot")) pot(226, 370, 0.8, "#a8502e");
  pot(172, 372, 0.7, "#c97f42");
  rrect(ctx, 66, 356, 62, 15, 7, "#7a3a6e");
  line(ctx, 78, 356, 78, 371, "#f7ead0", 3);
  line(ctx, 96, 356, 96, 371, "#f7ead0", 3);
  line(ctx, 114, 356, 114, 371, "#f7ead0", 3);

  // Dry shrubs and scattered stones.
  for (const [x, y] of [[250, 384], [430, 386], [96, 318]]) {
    ctx.strokeStyle = "#8a6e3a";
    ctx.lineWidth = 2.4;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + i * 5, y - 12, x + i * 8, y - 18 + Math.abs(i) * 3);
      ctx.stroke();
    }
  }
  for (const [x, y, s] of [[356, 384, 1], [140, 346, 0.8], [462, 350, 0.9]]) {
    ellipse(ctx, x, y, 13 * s, 7 * s, "#a88a68");
    ellipse(ctx, x - 3 * s, y - 3 * s, 8 * s, 4.5 * s, "#c0a67e");
  }
}

const desertCamp = {
  diffs: [
    { id: "sun-ring", x: 470, y: 140, r: 34, label: "The ring around the sun is gone" },
    { id: "tent-stripe", x: 248, y: 300, r: 36, label: "The middle tent stripes turned red" },
    { id: "bunting-flag", x: 308, y: 272, r: 26, label: "A bunting flag is missing" },
    { id: "flame", x: 306, y: 346, r: 32, label: "The campfire flame shrank" },
    { id: "blanket", x: 486, y: 308, r: 36, label: "The camel blanket turned green" },
    { id: "cactus-arm", x: 18, y: 300, r: 32, label: "The tall cactus lost an arm" },
    { id: "pot", x: 226, y: 350, r: 28, label: "A clay pot is missing" },
    { id: "moon", x: 66, y: 52, r: 28, label: "The little moon is gone" },
  ],
  paint: paintDesertCamp,
};

/* ------------------------------------------------------------------ */
/* Level 5 — Snowy Village Square                                      */
/* ------------------------------------------------------------------ */

function snowHouse(ctx, x, y, w, h, wall, roof, D, wreathId) {
  rect(ctx, x - w / 2, y - h, w, h, wall);
  poly(ctx, [[x - w / 2 - 12, y - h], [x + w / 2 + 12, y - h], [x, y - h - 44]], roof);
  poly(ctx, [[x - w / 2 - 12, y - h], [x + w / 2 + 12, y - h], [x, y - h - 44]], "rgba(255,255,255,0)");
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 8, y - h - 2);
  ctx.lineTo(x, y - h - 42);
  ctx.lineTo(x + w / 2 + 8, y - h - 2);
  ctx.stroke();
  // Icicles along the eaves.
  ctx.fillStyle = "rgba(220,240,255,0.9)";
  const n = Math.floor(w / 18);
  for (let i = 0; i < n; i++) {
    const ix = x - w / 2 + 8 + i * 18;
    poly(ctx, [[ix - 3, y - h + 2], [ix + 3, y - h + 2], [ix, y - h + 13 + (i % 3) * 4]], "rgba(220,240,255,0.9)");
  }
  litWindow(ctx, x - w / 2 + 14, y - h + 26, 24, 30, true);
  litWindow(ctx, x + w / 2 - 38, y - h + 26, 24, 30, true);
  rect(ctx, x - 14, y - 52, 28, 52, "#5e3a28");
  circle(ctx, x + 8, y - 27, 2.8, "#ffd166");
  if (wreathId && !D.has(wreathId)) {
    ctx.strokeStyle = "#3e7a4e";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(x, y - 38, 9, 0, Math.PI * 2);
    ctx.stroke();
    circle(ctx, x, y - 29, 3.4, "#d64541");
    circle(ctx, x - 8, y - 42, 2.6, "#ffd166");
    circle(ctx, x + 8, y - 42, 2.6, "#ffd166");
  }
}

function paintSnowySquare(ctx, D) {
  sky(ctx, [[0, "#5a6ea8"], [0.55, "#93a8cc"], [1, "#c8d4e8"]]);
  cloud(ctx, 110, 52, 1, "rgba(240,244,252,0.85)");
  cloud(ctx, 430, 40, 1.1, "rgba(240,244,252,0.8)");
  circle(ctx, 548, 58, 22, "#f2f4fa");
  glow(ctx, 548, 58, 52, "rgba(240,244,255,0.5)");

  // Houses with smoking chimneys; one smoke trail is a difference.
  const smoke = (x, y, puffs) => {
    for (let i = 0; i < puffs; i++) {
      circle(ctx, x + i * 9, y - i * 15, 7 + i * 3.4, `rgba(255,255,255,${0.75 - i * 0.13})`);
    }
  };
  rect(ctx, 66, 128, 16, 34, "#7a5a4a");
  smoke(74, 118, P(D, "smoke", 4, 1));
  snowHouse(ctx, 96, 322, 128, 104, "#a85a4a", "#5e3a4a", D, "wreath");
  rect(ctx, 486, 118, 16, 36, "#7a5a4a");
  smoke(494, 108, 4);
  snowHouse(ctx, 516, 322, 128, 112, "#4a6e8a", "#3a4a6e", D, null);

  // Snowy ground.
  rect(ctx, 0, 322, SCENE_W, 70, "#eef2fa");
  ellipse(ctx, 150, 392, 240, 34, "#f7f9fe");
  ellipse(ctx, 480, 394, 230, 36, "#f7f9fe");
  ctx.strokeStyle = "rgba(170,190,225,0.6)";
  ctx.lineWidth = 2;
  const drifts = rng(103);
  for (let i = 0; i < 14; i++) {
    const x = drifts() * 580 + 16;
    const y = 336 + drifts() * 46;
    ctx.beginPath();
    ctx.arc(x, y, 18 + drifts() * 22, Math.PI * 1.1, Math.PI * 1.55);
    ctx.stroke();
  }

  // The big decorated pine in the middle of the square.
  const tx = 306, ty = 352;
  rect(ctx, tx - 9, ty - 26, 18, 26, "#5a3d22");
  const tiers = [[104, 92], [86, 150], [66, 204], [44, 252]];
  for (const [w, top] of tiers) {
    poly(ctx, [[tx - w, ty - top + 66], [tx + w, ty - top + 66], [tx, ty - top]], "#2e5e42");
    poly(ctx, [[tx - w * 0.55, ty - top + 40], [tx + w * 0.55, ty - top + 40], [tx, ty - top]], "rgba(255,255,255,0.75)");
  }
  // Garland spiral and baubles; one bauble colour is a difference.
  ctx.strokeStyle = "#ffd166";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const y = ty - 244 + t * 196;
    const w = 16 + t * 82;
    const x = tx + Math.sin(t * Math.PI * 5.2) * w * 0.82;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const baubles = [
    [-30, -196, "#e2483d"], [26, -178, "#5dc8ff"], [-44, -148, "#ffd166"],
    [40, -128, "#ff8ac2"], [-58, -104, "#7bd88a"], [56, -84, "#e2483d"],
    [-70, -66, "#5dc8ff"], [18, -216, "#ff8ac2"], [-14, -158, "#e2483d"],
    [64, -112, "#ffd166"], [-38, -84, "#ff8ac2"],
  ];
  baubles.forEach(([dx, dy, color], i) => {
    const c = i === 4 ? P(D, "bauble", color, "#ffd166") : color;
    circle(ctx, tx + dx, ty + dy, 7, c);
    circle(ctx, tx + dx - 2.4, ty + dy - 2.4, 2.2, "rgba(255,255,255,0.75)");
  });
  // Star on top; its colour is a difference.
  const starColor = P(D, "star", "#ffd166", "#5dc8ff");
  glow(ctx, tx, ty - 262, 40, "rgba(255,215,110,0.55)");
  ctx.fillStyle = starColor;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? 8 : 19;
    const x = tx + Math.cos(a) * rad;
    const y = ty - 262 + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  // Presents under the tree; one box colour is a difference.
  const present = (x, y, w, h, box, ribbon) => {
    rect(ctx, x, y - h, w, h, box);
    rect(ctx, x + w / 2 - 3, y - h, 6, h, ribbon);
    rect(ctx, x, y - h, w, 6, ribbon);
    ellipse(ctx, x + w / 2 - 6, y - h - 4, 6, 3.6, ribbon, -0.5);
    ellipse(ctx, x + w / 2 + 6, y - h - 4, 6, 3.6, ribbon, 0.5);
  };
  present(tx - 92, ty + 6, 40, 30, "#c0392b", "#ffd166");
  present(tx + 54, ty + 8, 36, 26, P(D, "present", "#2e7fa8", "#7a3a6e"), "#f7ead0");
  present(tx - 40, ty + 14, 30, 22, "#2e9e6b", "#e2483d");

  // Snowman with scarf, carrot and buttons.
  const sx = 168, sy = 366;
  circle(ctx, sx, sy - 22, 30, "#ffffff");
  circle(ctx, sx, sy - 64, 21, "#ffffff");
  circle(ctx, sx, sy - 94, 15, "#ffffff");
  ellipse(ctx, sx, sy + 2, 38, 9, "rgba(170,190,225,0.55)");
  const scarf = P(D, "scarf", "#d64541", "#2e9e6b");
  rrect(ctx, sx - 16, sy - 84, 32, 10, 5, scarf);
  rrect(ctx, sx + 6, sy - 76, 10, 26, 4, scarf);
  line(ctx, sx + 8, sy - 50, sx + 14, sy - 50, "#f7ead0", 2.4);
  circle(ctx, sx - 5, sy - 97, 2.4, "#2c3350");
  circle(ctx, sx + 5, sy - 97, 2.4, "#2c3350");
  const carrotDir = P(D, "carrot", 1, -1);
  poly(ctx, [[sx, sy - 93], [sx + 22 * carrotDir, sy - 89], [sx, sy - 87]], "#e2703a");
  for (let i = 0; i < 3; i++) circle(ctx, sx, sy - 70 + i * 13, 2.8, "#2c3350");
  ctx.strokeStyle = "#6e4a2c";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(sx - 18, sy - 68);
  ctx.lineTo(sx - 44, sy - 88);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx + 18, sy - 68);
  ctx.lineTo(sx + 42, sy - 56);
  ctx.stroke();
  // Top hat.
  rect(ctx, sx - 15, sy - 112, 30, 5, "#2c3350");
  rect(ctx, sx - 10, sy - 132, 20, 21, "#2c3350");
  rect(ctx, sx - 10, sy - 117, 20, 6, "#d64541");

  // Lamp posts; the right lamp's glow is a difference.
  const lampPost = (x, y, lit) => {
    line(ctx, x, y, x, y - 92, "#2c3350", 5);
    line(ctx, x - 12, y, x + 12, y, "#2c3350", 5);
    poly(ctx, [[x - 13, y - 104], [x + 13, y - 104], [x, y - 118]], "#2c3350");
    rrect(ctx, x - 9, y - 104, 18, 20, 3, lit ? "#ffe9a0" : "#5a6a8a");
    if (lit) glow(ctx, x, y - 94, 48, "rgba(255,230,150,0.5)");
  };
  lampPost(52, 368, true);
  lampPost(560, 368, P(D, "lamp", true, false));

  // Bench and a sled.
  rect(ctx, 396, 356, 74, 7, "#7a4e2e");
  rect(ctx, 396, 338, 74, 6, "#7a4e2e");
  rect(ctx, 402, 363, 7, 16, "#4a3421");
  rect(ctx, 458, 363, 7, 16, "#4a3421");
  rect(ctx, 402, 344, 6, 14, "#4a3421");
  rect(ctx, 458, 344, 6, 14, "#4a3421");
  rect(ctx, 396, 352, 74, 4, "#ffffff");
  const sledX = 516;
  ctx.strokeStyle = "#a8502e";
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(sledX - 34, 380);
  ctx.lineTo(sledX + 26, 380);
  ctx.quadraticCurveTo(sledX + 44, 380, sledX + 44, 366);
  ctx.stroke();
  rect(ctx, sledX - 32, 368, 62, 6, P(D, "sled", "#c0392b", "#2e7fa8"));
  line(ctx, sledX - 24, 374, sledX - 24, 380, "#7a4e2e", 4);
  line(ctx, sledX + 18, 374, sledX + 18, 380, "#7a4e2e", 4);

  // Falling snow, identical in both panels.
  const snow = rng(109);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  for (let i = 0; i < 130; i++) {
    circle(ctx, snow() * SCENE_W, snow() * SCENE_H, 1 + snow() * 2.2, "rgba(255,255,255,0.85)");
  }
}

const snowySquare = {
  diffs: [
    { id: "star", x: 306, y: 90, r: 32, label: "The tree-top star turned blue" },
    { id: "bauble", x: 248, y: 248, r: 28, label: "A green bauble turned gold" },
    { id: "present", x: 378, y: 346, r: 32, label: "A present turned purple" },
    { id: "scarf", x: 182, y: 304, r: 26, label: "The snowman scarf turned green" },
    { id: "carrot", x: 180, y: 274, r: 24, label: "The carrot nose points the other way" },
    { id: "smoke", x: 86, y: 92, r: 36, label: "The chimney smoke thinned out" },
    { id: "wreath", x: 96, y: 284, r: 28, label: "The door wreath is gone" },
    { id: "lamp", x: 560, y: 274, r: 32, label: "The right lamp went dark" },
    { id: "sled", x: 516, y: 372, r: 36, label: "The sled turned blue" },
  ],
  paint: paintSnowySquare,
};

/* ------------------------------------------------------------------ */
/* Level 6 — Underwater Reef                                           */
/* ------------------------------------------------------------------ */

function fish(ctx, x, y, s, body, fin, flip = 1) {
  ellipse(ctx, x, y, 20 * s, 11 * s, body);
  poly(ctx, [[x - 18 * s * flip, y], [x - 32 * s * flip, y - 11 * s], [x - 32 * s * flip, y + 11 * s]], fin);
  poly(ctx, [[x - 2 * s, y - 10 * s], [x + 6 * s, y - 18 * s], [x + 10 * s, y - 9 * s]], fin);
  circle(ctx, x + 12 * s * flip, y - 3 * s, 2.6 * s, "#12303e");
  circle(ctx, x + 13 * s * flip, y - 4 * s, 1 * s, "#ffffff");
  ctx.strokeStyle = fin;
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.arc(x + 6 * s * flip, y, 8 * s, Math.PI * 0.6, Math.PI * 1.4);
  ctx.stroke();
}

function coralBranch(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  const branch = (bx, by, angle, len, w, depth) => {
    const ex = bx + Math.cos(angle) * len;
    const ey = by + Math.sin(angle) * len;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    circle(ctx, ex, ey, w * 0.62, color);
    if (depth === 0) return;
    branch(ex, ey, angle - 0.5, len * 0.72, w * 0.74, depth - 1);
    branch(ex, ey, angle + 0.42, len * 0.68, w * 0.74, depth - 1);
  };
  branch(x, y, -Math.PI / 2, 34 * s, 9 * s, 3);
}

function seaweed(ctx, x, y, h, color, seed) {
  const r = rng(seed);
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const bx = x + (i - 2) * 9;
    const sway = (r() - 0.5) * 26;
    ctx.lineWidth = 6.5 - Math.abs(i - 2);
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.bezierCurveTo(bx + sway, y - h * 0.35, bx - sway, y - h * 0.7, bx + sway * 0.7, y - h);
    ctx.stroke();
  }
}

function paintReef(ctx, D) {
  sky(ctx, [[0, "#2e8aa8"], [0.45, "#1e6e8e"], [1, "#123e5e"]]);
  // Light rays from the surface.
  ctx.fillStyle = "rgba(190,240,255,0.13)";
  for (const [x, w] of [[70, 60], [210, 84], [380, 56], [500, 76]]) {
    poly(ctx, [[x, 0], [x + w, 0], [x + w + 90, 392], [x + 40, 392]], "rgba(190,240,255,0.12)");
  }
  // Distant rock silhouettes.
  poly(ctx, [[-10, 392], [40, 240], [120, 300], [170, 392]], "rgba(16,60,86,0.8)");
  poly(ctx, [[470, 392], [540, 250], [622, 310], [622, 392]], "rgba(16,60,86,0.8)");

  // Sandy floor.
  poly(ctx, [[0, 356], [160, 340], [360, 350], [612, 338], [612, 392], [0, 392]], "#e8d8a8");
  const sand = rng(127);
  ctx.fillStyle = "rgba(180,150,90,0.6)";
  for (let i = 0; i < 60; i++) circle(ctx, sand() * SCENE_W, 348 + sand() * 40, 1.6, "rgba(180,150,90,0.6)");

  // Corals and anemones; one coral colour is a difference.
  coralBranch(ctx, 66, 366, 1.15, P(D, "coral", "#ff7a6e", "#b48ae0"));
  coralBranch(ctx, 548, 368, 1.0, "#ff9a5c");
  coralBranch(ctx, 470, 374, 0.7, "#ff6e9a");
  const anemone = (x, y, color) => {
    ellipse(ctx, x, y, 26, 12, color);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 5.5, y - 6);
      ctx.quadraticCurveTo(x + i * 7, y - 22, x + i * 8.5, y - 30 + Math.abs(i) * 2);
      ctx.stroke();
      circle(ctx, x + i * 8.5, y - 31 + Math.abs(i) * 2, 3.2, "#ffffff");
    }
  };
  anemone(150, 362, "#c86ec8");
  anemone(392, 368, "#5ec8a8");
  seaweed(ctx, 116, 378, P(D, "seaweed", 118, 74), "#2e8a5e", 131);
  seaweed(ctx, 512, 380, 96, "#35996a", 137);
  seaweed(ctx, 262, 384, 62, "#2e8a5e", 139);

  // Rocks.
  for (const [x, y, s] of [[210, 368, 1], [330, 376, 0.8], [586, 356, 0.9]]) {
    ellipse(ctx, x, y, 34 * s, 17 * s, "#5a7a8a");
    ellipse(ctx, x - 8 * s, y - 7 * s, 22 * s, 11 * s, "#6e92a4");
  }

  // A school of small fish; one of them changes colour.
  const school = rng(149);
  for (let i = 0; i < 14; i++) {
    const x = 120 + (i % 5) * 44 + school() * 16;
    const y = 84 + Math.floor(i / 5) * 34 + school() * 12;
    const odd = i === 7;
    fish(ctx, x, y, 0.52, odd ? P(D, "school-fish", "#ffb84d", "#5dc8ff") : "#ffb84d", "#e2703a");
  }

  // Big blue fish and a clownfish by the anemone; stripes are a difference.
  fish(ctx, 452, 150, 1.25, "#3a7ac8", "#2a5a9e", -1);
  const clown = (x, y) => {
    fish(ctx, x, y, 0.85, "#ff8a3d", "#e2703a");
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, 17, 9.4, 0, 0, Math.PI * 2);
    ctx.clip();
    const stripes = P(D, "clown-stripes", 3, 2);
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < stripes; i++) rect(ctx, x - 10 + i * 11, y - 12, 6, 24, "#ffffff");
    ctx.restore();
  };
  clown(158, 312);

  // Turtle gliding top right; a shell spot is a difference.
  const tx = 512, ty = 84;
  ellipse(ctx, tx - 44, ty + 16, 17, 8, "#5e9e6e", 0.6);
  ellipse(ctx, tx + 30, ty + 20, 15, 7.5, "#5e9e6e", -0.5);
  ellipse(ctx, tx, ty, 46, 30, "#3e7a52");
  ellipse(ctx, tx, ty - 3, 38, 23, "#4e8a62");
  ctx.strokeStyle = "rgba(20,60,36,0.55)";
  ctx.lineWidth = 2.4;
  for (const [dx, dy, r] of [[-18, -8, 11], [6, -12, 12], [24, 2, 10], [-6, 8, 11], [-30, 6, 9]]) {
    ctx.beginPath();
    ctx.arc(tx + dx, ty + dy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!D.has("turtle-spot")) circle(ctx, tx + 6, ty - 12, 5.5, "#ffd98a");
  circle(ctx, tx + 52, ty - 6, 12, "#6ea87e");
  circle(ctx, tx + 56, ty - 9, 2.6, "#12303e");
  ctx.strokeStyle = "#3e6e4e";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(tx + 56, ty - 1, 5, Math.PI * 0.15, Math.PI * 0.75);
  ctx.stroke();

  // Seahorse holding the seaweed; its colour is a difference.
  const shx = 262, shy = 300;
  const shColor = P(D, "seahorse", "#ffd166", "#ff8ac2");
  ctx.strokeStyle = shColor;
  ctx.lineCap = "round";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(shx, shy - 44);
  ctx.bezierCurveTo(shx + 16, shy - 30, shx + 14, shy - 8, shx - 2, shy + 2);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(shx - 4, shy + 12, 10, Math.PI * 0.9, Math.PI * 2.3);
  ctx.stroke();
  ellipse(ctx, shx + 4, shy - 50, 13, 9, shColor, 0.4);
  poly(ctx, [[shx + 14, shy - 54], [shx + 30, shy - 48], [shx + 14, shy - 43]], shColor);
  poly(ctx, [[shx - 4, shy - 58], [shx + 2, shy - 70], [shx + 6, shy - 57]], shColor);
  circle(ctx, shx + 8, shy - 52, 2.4, "#12303e");
  ellipse(ctx, shx - 10, shy - 26, 9, 5, "rgba(255,255,255,0.55)", -0.7);

  // Jellyfish; its tentacle count is a difference.
  const jx = 84, jy = 96;
  ctx.fillStyle = "rgba(255,170,210,0.75)";
  ctx.beginPath();
  ctx.arc(jx, jy, 26, Math.PI, 0);
  ctx.quadraticCurveTo(jx + 13, jy + 10, jx, jy + 6);
  ctx.quadraticCurveTo(jx - 13, jy + 10, jx - 26, jy);
  ctx.fill();
  ellipse(ctx, jx - 8, jy - 12, 9, 6, "rgba(255,255,255,0.55)", -0.5);
  ctx.strokeStyle = "rgba(255,170,210,0.8)";
  ctx.lineWidth = 3.4;
  const tentacles = P(D, "jelly-tentacles", 5, 3);
  for (let i = 0; i < tentacles; i++) {
    const ox = (i - (tentacles - 1) / 2) * 10;
    ctx.beginPath();
    ctx.moveTo(jx + ox, jy + 6);
    ctx.bezierCurveTo(jx + ox - 7, jy + 26, jx + ox + 7, jy + 40, jx + ox - 3, jy + 58);
    ctx.stroke();
  }

  // Starfish and a pearl clam on the sand.
  if (!D.has("starfish")) {
    const stx = 316, sty = 366;
    ctx.fillStyle = "#ff9a5c";
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? 9 : 21;
      const x = stx + Math.cos(a) * rad;
      const y = sty + Math.sin(a) * rad * 0.72;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    circle(ctx, stx, sty, 3.4, "#e2703a");
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      circle(ctx, stx + Math.cos(a) * 12, sty + Math.sin(a) * 8.6, 2.2, "#e2703a");
    }
  }
  const clamX = 432, clamY = 368;
  ctx.fillStyle = "#c8a8d8";
  ctx.beginPath();
  ctx.arc(clamX, clamY, 24, Math.PI * 1.02, Math.PI * 1.98);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#e8d0f2";
  ctx.beginPath();
  ctx.arc(clamX, clamY, 24, Math.PI * 0.08, Math.PI * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(120,80,150,0.6)";
  ctx.lineWidth = 2.2;
  for (let i = -2; i <= 2; i++) line(ctx, clamX, clamY, clamX + i * 10, clamY - 21 + Math.abs(i) * 3, "rgba(120,80,150,0.6)", 2.2);
  if (!D.has("pearl")) {
    glow(ctx, clamX, clamY - 4, 22, "rgba(255,255,255,0.55)");
    circle(ctx, clamX, clamY - 4, 7.5, "#fdf6ff");
    circle(ctx, clamX - 2.4, clamY - 7, 2.4, "#ffffff");
  }

  // Bubble columns; one column loses bubbles as a difference.
  const bubbleColumn = (x, baseY, count, seed) => {
    const r = rng(seed);
    for (let i = 0; i < count; i++) {
      const bx = x + Math.sin(i * 1.7) * 9 + (r() - 0.5) * 6;
      const by = baseY - i * 30 - r() * 8;
      const br = 3.4 + r() * 4.6;
      ctx.strokeStyle = "rgba(220,245,255,0.85)";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
      circle(ctx, bx - br * 0.35, by - br * 0.35, br * 0.28, "rgba(255,255,255,0.9)");
    }
  };
  bubbleColumn(196, 330, P(D, "bubbles", 7, 3), 151);
  bubbleColumn(566, 322, 6, 157);
  bubbleColumn(352, 300, 5, 163);

  // Plankton sparkles.
  const plankton = rng(167);
  for (let i = 0; i < 70; i++) {
    circle(ctx, plankton() * SCENE_W, plankton() * 330, 1.3, "rgba(220,245,255,0.5)");
  }
}

const reef = {
  diffs: [
    { id: "coral", x: 66, y: 316, r: 42, label: "The left coral turned purple" },
    { id: "seaweed", x: 104, y: 272, r: 34, label: "The tall seaweed shrank" },
    { id: "school-fish", x: 236, y: 128, r: 32, label: "One little fish turned blue" },
    { id: "clown-stripes", x: 158, y: 312, r: 32, label: "The clownfish lost a stripe" },
    { id: "turtle-spot", x: 518, y: 72, r: 32, label: "The turtle lost its golden spot" },
    { id: "seahorse", x: 266, y: 268, r: 36, label: "The seahorse turned pink" },
    { id: "jelly-tentacles", x: 84, y: 126, r: 38, label: "The jellyfish lost two tentacles" },
    { id: "starfish", x: 316, y: 366, r: 32, label: "The starfish is gone" },
    { id: "pearl", x: 432, y: 356, r: 32, label: "The pearl is missing from the clam" },
    { id: "bubbles", x: 196, y: 216, r: 42, label: "A bubble column thinned out" },
  ],
  paint: paintReef,
};

export const SCENE_PAINTERS = {
  lanternStreet,
  harborDawn,
  teaHouse,
  desertCamp,
  snowySquare,
  reef,
};
