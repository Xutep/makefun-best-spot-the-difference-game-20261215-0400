// effects.js — the juice layer drawn over both panels: found markers,
// sparkle bursts, floating score text, wrong-click crosses, the hint
// ring and the win confetti. Everything here is timed in seconds and
// drawn in scene coordinates (612x392), matching paint.js.

export class Effects {
  constructor() {
    this.particles = [];
    this.floaters = [];
    this.crosses = [];
    this.rings = [];
    this.confetti = [];
    this.hintRing = null;
  }

  reset() {
    this.particles = [];
    this.floaters = [];
    this.crosses = [];
    this.rings = [];
    this.confetti = [];
    this.hintRing = null;
  }

  burst(x, y) {
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 46 + Math.random() * 92;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 26,
        life: 0,
        ttl: 0.55 + Math.random() * 0.4,
        size: 2 + Math.random() * 3.2,
        color: ["#ffd166", "#9fe870", "#ffffff", "#ffb84d"][i % 4],
      });
    }
    this.rings.push({ x, y, life: 0, ttl: 0.55 });
  }

  floater(x, y, text, color = "#ffe3a3") {
    this.floaters.push({ x, y, text, color, life: 0, ttl: 1.15 });
  }

  cross(x, y) {
    this.crosses.push({ x, y, life: 0, ttl: 0.6 });
  }

  showHint(x, y) {
    this.hintRing = { x, y, life: 0, ttl: 3.6 };
  }

  celebrate(width) {
    const colors = ["#ffd166", "#ff8ac2", "#5dc8ff", "#9fe870", "#ffb84d", "#ffffff"];
    for (let i = 0; i < 130; i++) {
      this.confetti.push({
        x: Math.random() * width,
        y: -16 - Math.random() * 130,
        vx: (Math.random() - 0.5) * 46,
        vy: 74 + Math.random() * 96,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 7,
        w: 5 + Math.random() * 5,
        h: 8 + Math.random() * 6,
        color: colors[i % colors.length],
        life: 0,
        ttl: 3.4,
      });
    }
  }

  update(dt) {
    const step = (list) => {
      for (const item of list) item.life += dt;
      return list.filter((item) => item.life < item.ttl);
    };
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 190 * dt;
      p.vx *= 1 - 1.6 * dt;
    }
    for (const f of this.floaters) f.y -= 34 * dt;
    for (const c of this.confetti) {
      c.x += (c.vx + Math.sin(c.life * 5 + c.rot) * 26) * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    }
    this.particles = step(this.particles);
    this.floaters = step(this.floaters);
    this.crosses = step(this.crosses);
    this.rings = step(this.rings);
    this.confetti = step(this.confetti);
    if (this.hintRing) {
      this.hintRing.life += dt;
      if (this.hintRing.life >= this.hintRing.ttl) this.hintRing = null;
    }
  }

  // A found difference: gold ring, soft fill and a tick badge, gently pulsing.
  drawMarker(ctx, diff, now) {
    const pulse = 1 + Math.sin(now * 3.2 + diff.x * 0.05) * 0.045;
    const r = Math.max(17, diff.r * 0.78) * pulse;
    ctx.save();
    ctx.fillStyle = "rgba(120,230,110,0.16)";
    ctx.beginPath();
    ctx.arc(diff.x, diff.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#9fe870";
    ctx.lineWidth = 3.4;
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = 5;
    ctx.beginPath();
    ctx.arc(diff.x, diff.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    const bx = diff.x + r * 0.72;
    const by = diff.y - r * 0.72;
    ctx.fillStyle = "#57c84e";
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(bx - 4.6, by + 0.4);
    ctx.lineTo(bx - 1.2, by + 4);
    ctx.lineTo(bx + 5, by - 4.2);
    ctx.stroke();
    ctx.restore();
  }

  draw(ctx, now) {
    ctx.save();
    for (const ring of this.rings) {
      const t = ring.life / ring.ttl;
      ctx.strokeStyle = `rgba(255,209,102,${(1 - t) * 0.9})`;
      ctx.lineWidth = 3.4 * (1 - t) + 0.6;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, 14 + t * 52, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const p of this.particles) {
      const t = p.life / p.ttl;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const cross of this.crosses) {
      const t = cross.life / cross.ttl;
      const s = 11 + t * 5;
      ctx.strokeStyle = `rgba(255,90,80,${1 - t})`;
      ctx.lineWidth = 4.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cross.x - s, cross.y - s);
      ctx.lineTo(cross.x + s, cross.y + s);
      ctx.moveTo(cross.x + s, cross.y - s);
      ctx.lineTo(cross.x - s, cross.y + s);
      ctx.stroke();
    }
    if (this.hintRing) {
      const h = this.hintRing;
      const t = h.life / h.ttl;
      const r = 88 - Math.min(1, h.life / 1.1) * 34 + Math.sin(now * 6) * 4;
      ctx.strokeStyle = `rgba(93,200,255,${0.95 - t * 0.5})`;
      ctx.lineWidth = 3.6;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -now * 36;
      ctx.beginPath();
      ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const f of this.floaters) {
      const t = f.life / f.ttl;
      ctx.globalAlpha = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
      ctx.font = "800 21px 'Segoe UI', system-ui, sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(16,19,31,0.85)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawConfetti(ctx) {
    ctx.save();
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, (c.ttl - c.life) / 0.7);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    ctx.restore();
  }
}
