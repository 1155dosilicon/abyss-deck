// Motor Procedural de Pintura Digital de Cartas em HTML5 Canvas — Abyss Deck
// Gera ilustrações dark-fantasy sombreadas, volumétricas e com bloom (sem ícones genéricos de 3 linhas!).

const ART_CACHE = new Map();

function seeded(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const ELEMENT_PALETTES = {
  slash: { bg0: '#2d0c14', bg1: '#120810', c1: '#fb923c', c2: '#ef4444', c3: '#fff7ed' },
  fire: { bg0: '#3b0d09', bg1: '#140608', c1: '#f97316', c2: '#dc2626', c3: '#fef08a' },
  ice: { bg0: '#0a2540', bg1: '#050c1a', c1: '#38bdf8', c2: '#0284c7', c3: '#e0f2fe' },
  lightning: { bg0: '#241545', bg1: '#0a071a', c1: '#facc15', c2: '#a855f7', c3: '#fefce8' },
  arcane: { bg0: '#2a0e42', bg1: '#0a0718', c1: '#c084fc', c2: '#38bdf8', c3: '#fae8ff' },
  none: { bg0: '#16233d', bg1: '#070c18', c1: '#7dd3fc', c2: '#f59e0b', c3: '#f8fafc' },
};

function drawBackdrop(ctx, w, h, pal, rand) {
  const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 8, w * 0.5, h * 0.5, w * 0.72);
  g.addColorStop(0, pal.bg0);
  g.addColorStop(1, pal.bg1);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Nuvens volumétricas sutis no fundo
  for (let i = 0; i < 6; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const r = 35 + rand() * 75;
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    cg.addColorStop(0, i % 2 === 0 ? `${pal.c1}2b` : `${pal.c2}26`);
    cg.addColorStop(1, 'transparent');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, w, h);
  }

  // Raios diagonais dramáticos
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const x0 = w * (0.15 + i * 0.32);
    const lg = ctx.createLinearGradient(x0, 0, x0 + 40, h);
    lg.addColorStop(0, `${pal.c3}18`);
    lg.addColorStop(1, 'transparent');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(x0 - 18, 0);
    ctx.lineTo(x0 + 22, 0);
    ctx.lineTo(x0 + 66, h);
    ctx.lineTo(x0 + 14, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSparks(ctx, w, h, pal, rand, count = 24) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.8 + rand() * 2.6;
    ctx.fillStyle = i % 3 === 0 ? pal.c3 : i % 2 === 0 ? pal.c1 : pal.c2;
    ctx.globalAlpha = 0.35 + rand() * 0.65;
    ctx.shadowBlur = 8;
    ctx.shadowColor = pal.c1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawVignette(ctx, w, h) {
  const vg = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.25, w * 0.5, h * 0.5, w * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(3,5,12,0.78)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

function drawBlade(ctx, x0, y0, x1, y1, width, colorCore, colorEdge) {
  ctx.save();
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  ctx.translate(x0, y0);
  ctx.rotate(ang);

  // Aura da lâmina
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowBlur = 18;
  ctx.shadowColor = colorEdge;
  const aura = ctx.createLinearGradient(0, -width, len, width);
  aura.addColorStop(0, 'transparent');
  aura.addColorStop(0.35, colorEdge);
  aura.addColorStop(1, '#ffffff');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.55, -width * 1.15, len, 0);
  ctx.quadraticCurveTo(len * 0.55, width * 0.5, 0, 0);
  ctx.fill();

  // Corpo metálico chanfrado
  ctx.globalCompositeOperation = 'source-over';
  ctx.shadowBlur = 0;
  const metal = ctx.createLinearGradient(0, -width * 0.5, 0, width * 0.5);
  metal.addColorStop(0, '#ffffff');
  metal.addColorStop(0.45, colorCore);
  metal.addColorStop(0.55, '#334155');
  metal.addColorStop(1, '#0f172a');
  ctx.fillStyle = metal;
  ctx.beginPath();
  ctx.moveTo(14, -width * 0.24);
  ctx.lineTo(len * 0.86, -width * 0.34);
  ctx.lineTo(len, 0);
  ctx.lineTo(len * 0.86, width * 0.34);
  ctx.lineTo(14, width * 0.24);
  ctx.closePath();
  ctx.fill();

  // Guarda e punho dourados
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(10, -width * 0.72, 6, width * 1.44);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-10, -width * 0.2, 20, width * 0.4);
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(-11, 0, width * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShieldForm(ctx, cx, cy, scale, accent, rimColor = '#cbd5e1') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Halo hexagonal energético
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 74);
  halo.addColorStop(0, `${accent}70`);
  halo.addColorStop(0.6, `${accent}22`);
  halo.addColorStop(1, 'transparent');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.fill();

  // Corpo do escudo forjado com iluminação metálica
  ctx.globalCompositeOperation = 'source-over';
  const body = ctx.createLinearGradient(-46, -54, 48, 56);
  body.addColorStop(0, '#475569');
  body.addColorStop(0.35, '#1e293b');
  body.addColorStop(0.55, '#0f172a');
  body.addColorStop(1, '#334155');

  const path = () => {
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(44, -40);
    ctx.quadraticCurveTo(46, 18, 0, 56);
    ctx.quadraticCurveTo(-46, 18, -44, -40);
    ctx.closePath();
  };

  ctx.shadowBlur = 16;
  ctx.shadowColor = 'rgba(0,0,0,0.9)';
  path();
  ctx.fillStyle = body;
  ctx.fill();

  // Divisão de luz esquerda/direita
  ctx.save();
  path();
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.fillRect(-50, -60, 50, 120);
  // Borda metálica interna
  ctx.restore();

  // Borda forjada
  ctx.shadowBlur = 0;
  path();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = rimColor;
  ctx.stroke();

  // Gema rúnica brilhante no centro
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowBlur = 16;
  ctx.shadowColor = accent;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(15, 0);
  ctx.lineTo(0, 24);
  ctx.lineTo(-15, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 13);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRuneCircle(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.shadowBlur = 14;
  ctx.shadowColor = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([7, 5]);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Hexagrama arcano
  for (let s = 0; s < 2; s++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (Math.PI * 2 * i) / 3 + (s * Math.PI) / 3 - Math.PI / 2;
      const px = Math.cos(a) * r * 0.74;
      const py = Math.sin(a) * r * 0.74;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSlashSweep(ctx, cx, cy, r, startA, endA, color, width = 18) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(cx, cy);
  ctx.shadowBlur = 22;
  ctx.shadowColor = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, r, startA, endA);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = width * 0.35;
  ctx.beginPath();
  ctx.arc(0, 0, r, startA + 0.08, endA - 0.08);
  ctx.stroke();
  ctx.restore();
}

function drawFlamePlume(ctx, cx, cy, scale, pal, rand) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const ox = (rand() - 0.5) * 42 * scale;
    const oy = (rand() - 0.5) * 28 * scale;
    const rad = (24 + rand() * 34) * scale;
    const fg = ctx.createRadialGradient(cx + ox, cy + oy, 3, cx + ox, cy + oy, rad);
    fg.addColorStop(0, i < 3 ? '#ffffff' : pal.c3);
    fg.addColorStop(0.4, pal.c1);
    fg.addColorStop(0.75, `${pal.c2}88`);
    fg.addColorStop(1, 'transparent');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawIceCrystal(ctx, cx, cy, len, wid, angle, bright = true) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const g = ctx.createLinearGradient(0, -len, 0, len);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, bright ? '#bae6fd' : '#38bdf8');
  g.addColorStop(0.7, '#0284c7');
  g.addColorStop(1, '#082f49');
  ctx.shadowBlur = 16;
  ctx.shadowColor = '#38bdf8';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -len);
  ctx.lineTo(wid, -len * 0.15);
  ctx.lineTo(wid * 0.65, len * 0.72);
  ctx.lineTo(0, len);
  ctx.lineTo(-wid * 0.65, len * 0.72);
  ctx.lineTo(-wid, -len * 0.15);
  ctx.closePath();
  ctx.fill();

  // Faceta especular
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.moveTo(0, -len);
  ctx.lineTo(wid * 0.85, -len * 0.15);
  ctx.lineTo(0, len * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLightningBolt(ctx, x0, y0, x1, y1, jitter, color, rand) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pts = [{ x: x0, y: y0 }];
  const segs = 7;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    pts.push({
      x: x0 + (x1 - x0) * t + (rand() - 0.5) * jitter,
      y: y0 + (y1 - y0) * t + (rand() - 0.5) * jitter * 0.5,
    });
  }
  pts.push({ x: x1, y: y1 });

  ctx.shadowBlur = 22;
  ctx.shadowColor = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();
}

function paintCardIllustration(artId, element) {
  const W = 260;
  const H = 166;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const pal = ELEMENT_PALETTES[element] || ELEMENT_PALETTES.none;
  const rand = seeded(`${artId}_${element}`);

  drawBackdrop(ctx, W, H, pal, rand);

  // Composições específicas de alta qualidade por tipo de carta
  switch (artId) {
    case 'slash_basic':
    case 'iaijutsu':
      drawSlashSweep(ctx, W * 0.5, H * 0.82, 118, -Math.PI * 0.86, -Math.PI * 0.14, artId === 'iaijutsu' ? '#facc15' : '#f97316', 18);
      drawBlade(ctx, 44, 134, 218, 34, 18, '#e2e8f0', artId === 'iaijutsu' ? '#facc15' : '#fb923c');
      break;

    case 'crimson_rend':
    case 'vampiric_edge':
    case 'blood_detonate':
      drawRuneCircle(ctx, W * 0.5, H * 0.52, 56, '#e11d48');
      drawSlashSweep(ctx, W * 0.45, H * 0.72, 95, -Math.PI * 0.9, -Math.PI * 0.1, '#f43f5e', 20);
      drawSlashSweep(ctx, W * 0.55, H * 0.76, 82, -Math.PI * 0.85, -Math.PI * 0.2, '#fb7185', 10);
      drawBlade(ctx, 36, 136, 216, 26, 20, '#fecdd3', '#f43f5e');
      break;

    case 'twin_fang':
    case 'phantom_combo':
    case 'blade_storm':
      drawSlashSweep(ctx, W * 0.5, H * 0.5, 68, -Math.PI * 0.9, Math.PI * 0.1, '#f97316', 14);
      drawSlashSweep(ctx, W * 0.5, H * 0.5, 58, Math.PI * 0.15, Math.PI * 1.15, '#ef4444', 14);
      drawBlade(ctx, 42, 136, 210, 30, 15, '#f8fafc', '#fb923c');
      drawBlade(ctx, 218, 136, 50, 30, 15, '#fecaca', '#ef4444');
      break;

    case 'whirlwind':
      drawRuneCircle(ctx, W * 0.5, H * 0.52, 64, '#fb923c');
      drawSlashSweep(ctx, W * 0.5, H * 0.52, 62, 0.2, Math.PI * 1.35, '#fb923c', 16);
      drawSlashSweep(ctx, W * 0.5, H * 0.52, 42, Math.PI * 0.9, Math.PI * 2.1, '#fde047', 11);
      break;

    case 'blood_moon':
    case 'eclipse_blade': {
      // Lua sangrenta / Eclipse gigante
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(W * 0.5, H * 0.48, 28, W * 0.5, H * 0.48, 80);
      mg.addColorStop(0, artId === 'blood_moon' ? '#f43f5e' : '#c084fc');
      mg.addColorStop(0.5, artId === 'blood_moon' ? '#be123c88' : '#7e22ce88');
      mg.addColorStop(1, 'transparent');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.48, 80, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = artId === 'blood_moon' ? '#be123c' : '#090612';
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.48, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = artId === 'blood_moon' ? '#fda4af' : '#f43f5e';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      drawSlashSweep(ctx, W * 0.5, H * 0.55, 86, -Math.PI * 0.85, -Math.PI * 0.15, '#ffffff', 12);
      break;
    }

    case 'execution':
    case 'guard_breaker':
      drawShieldForm(ctx, W * 0.5, H * 0.52, 0.95, '#ef4444', '#94a3b8');
      drawLightningBolt(ctx, 48, 18, 212, 148, 26, '#facc15', rand);
      drawSlashSweep(ctx, W * 0.5, H * 0.52, 74, -Math.PI * 0.85, -Math.PI * 0.15, '#f43f5e', 16);
      break;

    case 'shield_basic':
    case 'iron_fortress':
    case 'counter_guard':
    case 'eternal_bastion':
    case 'titan_plate':
      drawRuneCircle(ctx, W * 0.5, H * 0.52, 66, artId === 'eternal_bastion' ? '#facc15' : '#38bdf8');
      drawShieldForm(ctx, W * 0.5, H * 0.52, 1.15, artId === 'eternal_bastion' || artId === 'titan_plate' ? '#facc15' : '#38bdf8', '#e2e8f0');
      break;

    case 'rune_bash':
    case 'shield_slam':
    case 'steel_avalanche':
      drawSlashSweep(ctx, W * 0.58, H * 0.5, 76, -0.7, 0.7, '#f97316', 20);
      drawShieldForm(ctx, W * 0.44, H * 0.52, 1.08, '#f59e0b', '#fde68a');
      break;

    case 'runic_thorns':
    case 'fury_aura':
    case 'tiger_stance':
      drawRuneCircle(ctx, W * 0.5, H * 0.52, 62, pal.c1);
      for (let i = 0; i < 5; i++) {
        const x = 42 + i * 44;
        const hSp = i === 2 ? 126 : i === 1 || i === 3 ? 102 : 76;
        const sg = ctx.createLinearGradient(x, H - hSp, x, H);
        sg.addColorStop(0, '#fef08a');
        sg.addColorStop(0.5, pal.c1);
        sg.addColorStop(1, '#1e293b');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(x, H - hSp);
        ctx.lineTo(x + 22, H - 8);
        ctx.lineTo(x - 22, H - 8);
        ctx.closePath();
        ctx.fill();
      }
      break;

    case 'fireball':
    case 'inferno_wave':
    case 'thermal_detonation':
      drawFlamePlume(ctx, W * 0.5, H * 0.54, artId === 'inferno_wave' ? 1.5 : 1.2, pal, rand);
      drawRuneCircle(ctx, W * 0.5, H * 0.54, 52, '#f97316');
      break;

    case 'astral_meteor':
      drawFlamePlume(ctx, W * 0.62, H * 0.62, 1.4, pal, rand);
      drawSlashSweep(ctx, W * 0.32, H * 0.3, 120, 0.15, 0.9, '#c084fc', 24);
      ctx.save();
      ctx.fillStyle = '#fef08a';
      ctx.shadowBlur = 28;
      ctx.shadowColor = '#f43f5e';
      ctx.beginPath();
      ctx.arc(W * 0.62, H * 0.6, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;

    case 'frost_lance':
    case 'cryo_barrier':
    case 'frost_nova':
    case 'absolute_zero':
      drawRuneCircle(ctx, W * 0.5, H * 0.52, 62, '#38bdf8');
      drawIceCrystal(ctx, W * 0.5, H * 0.5, 62, 22, artId === 'frost_lance' ? 0.82 : 0, true);
      drawIceCrystal(ctx, W * 0.34, H * 0.6, 42, 14, -0.45, false);
      drawIceCrystal(ctx, W * 0.66, H * 0.6, 42, 14, 0.45, false);
      break;

    case 'volt_chain':
    case 'thunder_break':
    case 'lightning_twin':
    case 'aegis_judgment':
      drawRuneCircle(ctx, W * 0.5, H * 0.72, 54, '#c084fc');
      drawLightningBolt(ctx, W * 0.38, 6, W * 0.5, H - 16, 42, '#facc15', rand);
      drawLightningBolt(ctx, W * 0.68, 10, W * 0.52, H - 20, 38, '#c084fc', rand);
      break;

    case 'prism_barrage':
    case 'arcane_bolt':
    case 'arcane_flow':
    case 'mana_surge':
    case 'abyssal_pact':
    case 'overdrive':
      drawRuneCircle(ctx, W * 0.5, H * 0.5, 64, '#c084fc');
      drawRuneCircle(ctx, W * 0.5, H * 0.5, 36, '#38bdf8');
      drawIceCrystal(ctx, W * 0.5, H * 0.5, 48, 22, 0, true);
      if (artId === 'prism_barrage') {
        drawLightningBolt(ctx, 130, 83, 250, 28, 14, '#ef4444', rand);
        drawLightningBolt(ctx, 130, 83, 250, 83, 14, '#38bdf8', rand);
        drawLightningBolt(ctx, 130, 83, 250, 138, 14, '#facc15', rand);
      }
      break;

    default: {
      // Elixir / Purify / Feint / Passo Fantasma
      drawRuneCircle(ctx, W * 0.5, H * 0.52, 58, pal.c1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const orb = ctx.createRadialGradient(W * 0.5, H * 0.52, 6, W * 0.5, H * 0.52, 46);
      orb.addColorStop(0, '#ffffff');
      orb.addColorStop(0.45, pal.c1);
      orb.addColorStop(1, 'transparent');
      ctx.fillStyle = orb;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.52, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
  }

  drawSparks(ctx, W, H, pal, rand, 26);
  drawVignette(ctx, W, H);
  return canvas.toDataURL('image/png');
}

export function getCardArtUrl(artId = 'slash_basic', element = 'slash') {
  const key = `${artId}__${element}`;
  if (!ART_CACHE.has(key)) {
    ART_CACHE.set(key, paintCardIllustration(artId, element));
  }
  return ART_CACHE.get(key);
}
