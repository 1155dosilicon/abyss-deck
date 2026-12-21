// Motor Canvas 60fps para Atmosfera de Bioma, VFX de Combate e Seta Bézier de Mira — Abyss Deck

class CanvasFXEngine {
  constructor() {
    this.bgCanvas = null;
    this.bgCtx = null;
    this.fxCanvas = null;
    this.fxCtx = null;
    this.biomeStyle = 'fireflies';
    this.ambient = [];
    this.effects = [];
    this.aimArrow = null; // { x0, y0, x1, y1, color, mode: 'normal'|'break'|'kill' }
    this.rafId = null;
    this.lastTime = 0;
    this.running = false;
  }

  init() {
    this.bgCanvas = document.getElementById('bg-fx-canvas');
    this.fxCanvas = document.getElementById('combat-fx-canvas');
    if (!this.bgCanvas || !this.fxCanvas) return;
    this.bgCtx = this.bgCanvas.getContext('2d');
    this.fxCtx = this.fxCanvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.seedAmbient();
    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      this.loop(this.lastTime);
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [this.bgCanvas, this.fxCanvas]) {
      if (!c) continue;
      const rect = c.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width || window.innerWidth));
      const h = Math.max(1, Math.floor(rect.height || window.innerHeight));
      c.width = Math.floor(w * dpr);
      c.height = Math.floor(h * dpr);
      const ctx = c.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      c._w = w;
      c._h = h;
    }
  }

  setBiome(style = 'fireflies') {
    if (this.biomeStyle !== style) {
      this.biomeStyle = style;
      this.seedAmbient();
    }
  }

  seedAmbient() {
    const w = this.bgCanvas?._w || window.innerWidth;
    const h = this.bgCanvas?._h || window.innerHeight;
    this.ambient = [];
    const count = 42;
    for (let i = 0; i < count; i++) {
      this.ambient.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 18,
        vy: this.biomeStyle === 'fireflies' ? (Math.random() - 0.5) * 14 : -(18 + Math.random() * 44),
        r: 1.4 + Math.random() * 2.8,
        phase: Math.random() * Math.PI * 2,
        speed: 1.5 + Math.random() * 2.5,
        hue: Math.random(),
      });
    }
  }

  setAimArrow(arrow) {
    this.aimArrow = arrow;
  }

  spawnImpact(x, y, fxType = 'slash') {
    const now = performance.now();
    const palettes = {
      slash: ['#ffffff', '#fed7aa', '#f97316', '#ef4444'],
      fire: ['#fef08a', '#fb923c', '#ef4444', '#b91c1c'],
      ice: ['#ffffff', '#bae6fd', '#38bdf8', '#0284c7'],
      lightning: ['#ffffff', '#fef08a', '#facc15', '#c084fc'],
      arcane: ['#ffffff', '#f5d0fe', '#c084fc', '#38bdf8'],
      shield: ['#ffffff', '#fef08a', '#38bdf8', '#f59e0b'],
      heal: ['#ffffff', '#bbf7d0', '#4ade80', '#16a34a'],
      buff: ['#ffffff', '#fef08a', '#f59e0b', '#f43f5e'],
      ult: ['#ffffff', '#fef08a', '#f43f5e', '#38bdf8', '#c084fc'],
      break: ['#ffffff', '#fef08a', '#facc15', '#f97316'],
    };
    const cols = palettes[fxType] || palettes.slash;

    // 1. Slash crescent ribbon
    if (fxType === 'slash' || fxType === 'ult') {
      const count = fxType === 'ult' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        this.effects.push({
          kind: 'slash',
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 28,
          angle: (-0.55 + Math.random() * 1.1) + (i % 2 === 1 ? 1.2 : 0),
          radius: fxType === 'ult' ? 115 + i * 24 : 76,
          color: cols[2],
          start: now + i * 55,
          dur: fxType === 'ult' ? 380 : 280,
        });
      }
    }

    // 2. Jagged lightning bolt from sky
    if (fxType === 'lightning') {
      const pts = [];
      const topY = Math.max(20, y - 260);
      const segs = 8;
      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        pts.push({
          x: x + (s === 0 || s === segs ? 0 : (Math.random() - 0.5) * 44),
          y: topY + (y - topY) * t,
        });
      }
      this.effects.push({ kind: 'bolt', pts, color: '#facc15', start: now, dur: 290 });
    }

    // 3. Shockwave ring
    if (['fire', 'ice', 'arcane', 'shield', 'ult', 'break', 'lightning'].includes(fxType)) {
      this.effects.push({
        kind: 'ring',
        x,
        y,
        maxR: fxType === 'ult' || fxType === 'break' ? 150 : 88,
        color: cols[1],
        lineWidth: fxType === 'ult' || fxType === 'break' ? 6 : 3.5,
        start: now,
        dur: fxType === 'ult' || fxType === 'break' ? 460 : 340,
      });
    }

    // 4. Particles / shards
    const count = fxType === 'ult' || fxType === 'break' ? 32 : 16;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = (fxType === 'ult' || fxType === 'break' ? 220 : 140) + Math.random() * 210;
      this.effects.push({
        kind: fxType === 'ice' || fxType === 'break' ? 'shard' : 'spark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (fxType === 'heal' ? 120 : 20),
        gravity: fxType === 'heal' ? -90 : fxType === 'fire' ? -60 : 260,
        size: 3 + Math.random() * (fxType === 'break' ? 7 : 5),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        color: cols[i % cols.length],
        start: now,
        dur: 360 + Math.random() * 280,
      });
    }
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.renderAmbient(now, dt);
    this.renderCombatFx(now, dt);
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  renderAmbient(now, dt) {
    const ctx = this.bgCtx;
    const c = this.bgCanvas;
    if (!ctx || !c) return;
    const w = c._w || window.innerWidth;
    const h = c._h || window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    for (const p of this.ambient) {
      p.phase += dt * p.speed;
      p.x += (p.vx + Math.sin(p.phase) * 16) * dt;
      p.y += p.vy * dt;

      if (p.y < -12) { p.y = h + 12; p.x = Math.random() * w; }
      if (p.y > h + 12) { p.y = -12; p.x = Math.random() * w; }
      if (p.x < -12) p.x = w + 12;
      if (p.x > w + 12) p.x = -12;

      const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(p.phase * 1.6));
      let col;
      if (this.biomeStyle === 'fireflies') {
        col = p.hue > 0.4 ? `rgba(110, 231, 183, ${pulse * 0.72})` : `rgba(253, 224, 71, ${pulse * 0.65})`;
      } else if (this.biomeStyle === 'embers') {
        col = p.hue > 0.35 ? `rgba(251, 146, 60, ${pulse * 0.8})` : `rgba(254, 240, 138, ${pulse * 0.85})`;
      } else {
        col = p.hue > 0.45 ? `rgba(244, 63, 94, ${pulse * 0.72})` : `rgba(192, 132, 252, ${pulse * 0.68})`;
      }

      ctx.save();
      ctx.beginPath();
      ctx.fillStyle = col;
      ctx.shadowBlur = 10;
      ctx.shadowColor = col;
      ctx.arc(p.x, p.y, p.r * (0.8 + pulse * 0.35), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  renderCombatFx(now, dt) {
    const ctx = this.fxCtx;
    const c = this.fxCanvas;
    if (!ctx || !c) return;
    const w = c._w || window.innerWidth;
    const h = c._h || window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    // 1. Seta Bézier de mira (drag ou hover)
    if (this.aimArrow) {
      this.drawAimArrow(ctx, this.aimArrow, now);
    }

    // 2. Efeitos ativos
    const next = [];
    for (const fx of this.effects) {
      if (now < fx.start) {
        next.push(fx);
        continue;
      }
      const t = (now - fx.start) / fx.dur;
      if (t >= 1) continue;
      next.push(fx);

      ctx.save();
      if (fx.kind === 'slash') {
        const ease = 1 - Math.pow(1 - t, 3);
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.angle);
        ctx.globalAlpha = Math.max(0, 1 - t * 1.15);
        ctx.shadowBlur = 22;
        ctx.shadowColor = fx.color;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = (1 - t) * 14 + 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 26, fx.radius, -Math.PI * 0.82, -Math.PI * 0.82 + Math.PI * 0.68 * ease);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (1 - t) * 5 + 1.2;
        ctx.beginPath();
        ctx.arc(0, 26, fx.radius, -Math.PI * 0.8, -Math.PI * 0.8 + Math.PI * 0.65 * ease);
        ctx.stroke();
      } else if (fx.kind === 'bolt') {
        ctx.globalAlpha = Math.max(0, 1 - t * 1.2);
        ctx.shadowBlur = 24;
        ctx.shadowColor = fx.color;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = (1 - t) * 9 + 2;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        fx.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = (1 - t) * 3.5 + 1;
        ctx.stroke();
      } else if (fx.kind === 'ring') {
        const ease = 1 - Math.pow(1 - t, 3);
        ctx.globalAlpha = Math.max(0, 1 - t);
        ctx.strokeStyle = fx.color;
        ctx.shadowBlur = 16;
        ctx.shadowColor = fx.color;
        ctx.lineWidth = fx.lineWidth * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, 12 + fx.maxR * ease, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'spark' || fx.kind === 'shard') {
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.vy += fx.gravity * dt;
        fx.vx *= 0.96;
        fx.rot += fx.vrot * dt;
        ctx.globalAlpha = Math.max(0, 1 - t * t);
        ctx.fillStyle = fx.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = fx.color;
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.rot);
        if (fx.kind === 'shard') {
          const s = fx.size * (1 - t * 0.4);
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.4);
          ctx.lineTo(s * 0.7, 0);
          ctx.lineTo(0, s * 1.4);
          ctx.lineTo(-s * 0.7, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, fx.size * (1 - t * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
    this.effects = next;
  }

  drawAimArrow(ctx, arrow, now) {
    const { x0, y0, x1, y1, mode = 'normal' } = arrow;
    const color = mode === 'kill' ? '#f43f5e' : mode === 'break' ? '#facc15' : '#38bdf8';
    const cx = (x0 + x1) * 0.5;
    const cy = Math.min(y0, y1) - 110;

    ctx.save();
    // Glowing dashed quadratic curve
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.shadowBlur = 14;
    ctx.shadowColor = color;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -(now * 0.06);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrowhead tangent at t=1
    const dx = x1 - cx;
    const dy = y1 - cy;
    const ang = Math.atan2(dy, dx);
    ctx.translate(x1, y1);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-14, -9);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-14, 9);
    ctx.closePath();
    ctx.fill();

    // Pulsing target reticle
    const pulse = 1 + Math.sin(now * 0.01) * 0.12;
    ctx.rotate(-ang);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export const canvasFx = new CanvasFXEngine();
