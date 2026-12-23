// Partículas, golpes e seta de mira, desenhados em blocos na mesma grade de pixels da arte.

import { u } from './tela.js';

const PALETAS = {
  slash: ['#f4ead0', '#d8cdb8', '#aaa19f'],
  fire: ['#f5cf6a', '#ec7f5a', '#9a2a2a'],
  ice: ['#f4ead0', '#b4e2e2', '#3372a0'],
  lightning: ['#f4ead0', '#f5cf6a', '#d99a3e'],
  arcane: ['#f4ead0', '#cf7fae', '#54296a'],
  shield: ['#b4e2e2', '#62aecb', '#20406b'],
  heal: ['#f4ead0', '#c0cc74', '#3b6b3f'],
  buff: ['#f5cf6a', '#c0cc74', '#7a9a48'],
  break: ['#f4ead0', '#f5cf6a', '#d0463a'],
  ult: ['#f4ead0', '#f5cf6a', '#d0463a'],
};
const AMBIENTE = {
  fireflies: { n: 22, cores: ['#c0cc74', '#7a9a48'], vy: -2, vx: 4, pisca: true },
  embers: { n: 34, cores: ['#ec7f5a', '#d0463a', '#f5cf6a'], vy: -16, vx: 5 },
  abyss: { n: 28, cores: ['#8f4590', '#54296a', '#cf7fae'], vy: -7, vx: 2, pisca: true },
};
const rnd = (a, b) => a + Math.random() * (b - a);
const parado = window.matchMedia('(prefers-reduced-motion: reduce)');

class FxCanvas {
  constructor() {
    this.ambiente = [];
    this.golpes = [];
    this.cacos = [];
    this.pausado = false;
    this.seta = null;
    this.estilo = 'fireflies';
    this.antes = 0;
  }

  init() {
    this.fundo = document.getElementById('fx-fundo').getContext('2d');
    this.frente = document.getElementById('fx-frente').getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    requestAnimationFrame((t) => this.quadro(t));
  }

  resize() {
    this.w = Math.ceil(window.innerWidth / u());
    this.h = Math.ceil(window.innerHeight / u());
    for (const { canvas } of [this.fundo, this.frente]) {
      canvas.width = this.w;
      canvas.height = this.h;
    }
    this.setBiome(this.estilo);
  }

  setBiome(estilo) {
    this.estilo = AMBIENTE[estilo] ? estilo : 'fireflies';
    const a = AMBIENTE[this.estilo];
    this.ambiente = Array.from({ length: a.n }, () => ({
      x: rnd(0, this.w), y: rnd(0, this.h), vx: rnd(-a.vx, a.vx), vy: a.vy * rnd(0.5, 1.4), fase: rnd(0, 6), cor: a.cores[Math.floor(rnd(0, a.cores.length))],
    }));
  }

  /** Coordenadas em px da janela. modo: normal | break | kill */
  setAimArrow(seta) {
    this.seta = seta;
  }

  spawnImpact(x, y, tipo = 'slash') {
    const cores = PALETAS[tipo] || PALETAS.slash;
    const forte = tipo === 'break' || tipo === 'ult';
    const sobe = tipo === 'heal' || tipo === 'buff' || tipo === 'fire';
    const faiscas = Array.from({ length: forte ? 34 : 14 }, () => {
      const ang = rnd(0, Math.PI * 2);
      const v = rnd(20, forte ? 150 : 90);
      return { x: rnd(-4, 4), y: rnd(-4, 4), vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - (sobe ? 45 : 15), vida: rnd(0.25, 0.6), cor: cores[Math.floor(rnd(0, 3))], s: Math.random() < 0.35 ? 2 : 1 };
    });
    const raio = [[0, -70]];
    while (raio.at(-1)[1] < 20) raio.push([rnd(-11, 11), raio.at(-1)[1] + rnd(9, 15)]);
    this.golpes.push({ x: x / u(), y: y / u(), tipo, cores, faiscas, raio, t: 0, dir: Math.random() < 0.5 ? 1 : -1, forte });
  }

  /** O inimigo morto vira os próprios pixels, que se espalham e caem. */
  desmanchar(img) {
    if (!img?.naturalWidth || parado.matches) return;
    const r = img.getBoundingClientRect();
    const [w, h] = [img.naturalWidth, img.naturalHeight];
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, w, h).data;
    const passo = Math.max(3, Math.round(Math.sqrt((w * h) / 900)));
    for (let py = 0; py < h; py += passo) {
      for (let px = 0; px < w; px += passo) {
        const i = (py * w + px) * 4;
        if (d[i + 3] < 128) continue;
        this.cacos.push({
          x: r.left / u() + (px / w) * (r.width / u()), y: r.top / u() + (py / h) * (r.height / u()),
          vx: (px / w - 0.5) * 130 + rnd(-30, 30), vy: rnd(-130, -10) - (1 - py / h) * 40,
          cor: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`, vida: rnd(0.45, 1.1), s: passo,
        });
      }
    }
  }

  bloco(ctx, x, y, cor, s = 1) {
    ctx.fillStyle = cor;
    ctx.fillRect(Math.round(x), Math.round(y), s, s);
  }

  linha(ctx, x0, y0, x1, y1, cor, s) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
    for (let i = 0; i <= n; i++) this.bloco(ctx, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, cor, s);
  }

  desenharGolpe(g, dt) {
    const c = this.frente;
    g.t += dt;
    const k = g.t / (g.forte ? 0.5 : 0.28);
    if (k < 1) {
      if (g.tipo === 'slash' || g.forte) {
        const r = g.forte ? 44 : 30;
        for (let i = 0; i < 90; i++) {
          const p = i / 90;
          if (p > k * 1.8 || p < k * 1.8 - 0.9) continue;
          const ang = -2.5 + p * 2.6;
          const esp = Math.round(Math.sin(p * Math.PI) * (g.forte ? 7 : 5));
          for (let e = 0; e < esp; e++) this.bloco(c, g.x + Math.cos(ang) * (r - e) * g.dir, g.y + 10 + Math.sin(ang) * (r - e) * 0.9, e < 2 ? g.cores[0] : g.cores[1], 2);
        }
      }
      if (g.tipo === 'lightning') for (let i = 1; i < g.raio.length; i++) for (const [cor, s] of [[g.cores[2], 4], [g.cores[0], 2]]) this.linha(c, g.x + g.raio[i - 1][0], g.y + g.raio[i - 1][1], g.x + g.raio[i][0], g.y + g.raio[i][1], cor, s);
      if (['ice', 'arcane', 'shield', 'break', 'ult'].includes(g.tipo)) {
        const r = 6 + k * (g.forte ? 62 : 30);
        const n = Math.round(r * 5);
        for (let i = 0; i < n; i++) if (g.tipo !== 'ice' || i % 6 < 3) this.bloco(c, g.x + Math.cos((i / n) * 6.283) * r, g.y + Math.sin((i / n) * 6.283) * r * 0.8, k < 0.5 ? g.cores[0] : g.cores[1], k < 0.6 ? 2 : 1);
      }
    }
    for (const f of g.faiscas) {
      if (g.t > f.vida) continue;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += (g.tipo === 'heal' || g.tipo === 'buff' ? -30 : 190) * dt;
      this.bloco(c, g.x + f.x, g.y + f.y, f.cor, f.s);
    }
    return g.t < 0.65;
  }

  desenharSeta({ x0, y0, x1, y1, modo }) {
    const s = 1 / u();
    const [ax, ay, bx, by] = [x0 * s, y0 * s, x1 * s, y1 * s];
    const cx = ax + (bx - ax) * 0.25;
    const cy = Math.min(ay, by) - 30;
    const cor = modo === 'kill' ? '#d0463a' : modo === 'break' ? '#f5cf6a' : '#f4ead0';
    const n = 16;
    const off = parado.matches ? 0 : (performance.now() / 500) % 1;
    for (let i = 0; i < n; i++) {
      const t = (i + off) / n;
      const x = (1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx;
      const y = (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by;
      const tam = 2 + Math.round(t * 2);
      this.bloco(this.frente, x - 1, y - 1, '#0d0b14', tam + 2);
      this.bloco(this.frente, x, y, cor, tam);
    }
    for (const [cr, e] of [['#0d0b14', 4], [cor, 2]]) {
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        this.linha(this.frente, bx + dx * 10 - e / 2, by + dy * 10 - e / 2, bx + dx * 10 - e / 2, by + dy * 5 - e / 2, cr, e);
        this.linha(this.frente, bx + dx * 10 - e / 2, by + dy * 10 - e / 2, bx + dx * 5 - e / 2, by + dy * 10 - e / 2, cr, e);
      }
    }
  }

  quadro(agora) {
    requestAnimationFrame((t) => this.quadro(t));
    if (!document.getElementById('battle-screen').classList.contains('ativa')) return;
    const dt = Math.min(0.05, (agora - this.antes) / 1000);
    this.antes = agora;
    if (this.pausado) return;
    const f = this.fundo;
    f.clearRect(0, 0, this.w, this.h);
    const a = AMBIENTE[this.estilo];
    for (const p of this.ambiente) {
      if (!parado.matches) {
        p.x = (p.x + (p.vx + Math.sin(agora / 900 + p.fase) * 4) * dt + this.w) % this.w;
        p.y = (p.y + p.vy * dt + this.h) % this.h;
      }
      if (!a.pisca || Math.sin(agora / 600 + p.fase * 3) > -0.3) this.bloco(f, p.x, p.y, p.cor, p.fase > 4 ? 2 : 1);
    }
    this.frente.clearRect(0, 0, this.w, this.h);
    this.golpes = this.golpes.filter((g) => this.desenharGolpe(g, dt));
    this.cacos = this.cacos.filter((k) => {
      k.vida -= dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.vy += 300 * dt;
      this.bloco(this.frente, k.x, k.y, k.cor, k.vida < 0.2 ? 1 : k.s);
      return k.vida > 0;
    });
    if (this.seta) this.desenharSeta(this.seta);
  }
}

export const canvasFx = new FxCanvas();
