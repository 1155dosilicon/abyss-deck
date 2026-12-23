// Pele das cartas: moldura, arte e brilho desenhados pixel a pixel, na paleta do jogo.
// Edições não colocam um degradê por cima: elas trocam a rampa de cor da própria ilustração
// (o tom claro/escuro de cada pixel fica, a cor muda) e usam dithering de Bayer nas transições.

import { getCardArt } from './card-art.js';

const M = 12; // margem em volta da carta, para chamas e pontas da moldura
const W = 92;
const ARTE = { x: 4, y: 17, w: 84, h: 42 };
const QUADRO_MS = 66; // ~15 quadros por segundo: ritmo de pixel art e barato
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const parado = window.matchMedia('(prefers-reduced-motion: reduce)');

const abgr = (hex) => { const n = parseInt(hex.slice(1), 16); return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; };
const rampa = (...cores) => Uint32Array.from(cores.map(abgr));
const PRETO = abgr('#0d0b14');
// Seis tons, do escuro ao claro.
const R = {
  rubro: rampa('#2a0f16', '#5a1a20', '#9a2a2a', '#d0463a', '#ec7f5a', '#f6b48a'),
  ouro: rampa('#3a1d14', '#6b3a20', '#a5622e', '#d99a3e', '#f5cf6a', '#f4ead0'),
  verde: rampa('#10221f', '#1e4034', '#3b6b3f', '#7a9a48', '#c0cc74', '#f4ead0'),
  azul: rampa('#121d38', '#20406b', '#3372a0', '#62aecb', '#b4e2e2', '#f4ead0'),
  roxo: rampa('#1b1726', '#2a1740', '#54296a', '#8f4590', '#cf7fae', '#f4ead0'),
  prata: rampa('#1b1726', '#2f2a3d', '#4d4658', '#78707e', '#aaa19f', '#f4ead0'),
};
const ARCO = [R.rubro, R.ouro, R.verde, R.azul, R.roxo];
const MOLDURA = { attack: R.rubro, skill: R.azul, power: R.ouro, status: R.prata };
const METAL = { uncommon: R.prata, rare: R.ouro, legendary: R.ouro };
const CHAMA = { fire: R.rubro, slash: R.rubro, ice: R.azul, lightning: R.ouro, arcane: R.roxo, none: R.ouro };

// Cantos (superior esquerdo; os outros são espelhos). k contorno, 1 a 5 tons do metal, r rubi.
const CANTO = {
  uncommon: ['.kkkk..', 'k4443k.', 'k43kkk.', 'k4k....', 'k3k....', '.k.....'],
  rare: ['.kkkkk...', 'k44443kk.', 'k454333k.', 'k44kkkkk.', 'k43k.....', 'k33k.....', '.k3k.....', '..k......'],
  legendary: ['kk.........', 'k5kkkk.....', '.k4444kkkk.', '.k4rr43333k', '.k4rr4kkkk.', '.k444k.....', '..k3k......', '..k3k......', '..k3k......', '...k.......'],
};
const DESLOCA = { uncommon: 2, rare: 3, legendary: 4 };
const JOIA = {
  uncommon: ['..k..', '.k4k.', 'k432k', '.k2k.', '..k..'],
  rare: ['...k...', '..k5k..', '.k543k.', 'k54432k', '.k432k.', '..k2k..', '...k...'],
  legendary: ['k...k...k', 'kk.k5k.kk', 'k4k543k4k', '.k54432k.', '..k432k..', '...k2k...', '....k....'],
};

const LUM = (c) => ((c & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + ((c >> 16) & 255) * 0.11) / 255;
const tomDe = (c) => { const l = LUM(c); return l < 0.1 ? 0 : l < 0.21 ? 1 : l < 0.36 ? 2 : l < 0.55 ? 3 : l < 0.78 ? 4 : 5; };

/** Ruído suave barato para chamas e plasma. */
const TAB = Float32Array.from({ length: 4096 }, (_, i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); });
function ruido(x, y) {
  const xi = Math.floor(x); const yi = Math.floor(y);
  let fx = x - xi; let fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => TAB[(a * 57 + b * 131) & 4095];
  const cima = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * fx;
  const baixo = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * fx;
  return cima + (baixo - cima) * fy;
}
const frac = (n) => n - Math.floor(n);

class Pele {
  constructor(card, canvas, altura) {
    this.card = card;
    this.canvas = canvas;
    this.H = altura;
    this.cw = W + M * 2;
    this.ch = altura + M * 2;
    canvas.width = this.cw;
    canvas.height = this.ch;
    this.ctx = canvas.getContext('2d');
    this.img = this.ctx.createImageData(this.cw, this.ch);
    this.out = new Uint32Array(this.img.data.buffer);
    this.mx = 0; this.my = 0; // ponteiro, de -1 a 1
    this.semente = Math.random() * 50;
    this.edicao = card.edition || 'base';
    this.viva = this.edicao !== 'base' || card.rarity === 'legendary' || card.rarity === 'rare';
    this.montarMoldura();
    const { cores, fundo } = getCardArt(card.art);
    this.arte = cores;
    this.fundo = fundo;
    this.tons = Uint8Array.from(cores, tomDe);
    this.desenhar(0);
  }

  /** Parte fixa: tom e rampa de cada pixel da moldura. */
  montarMoldura() {
    const { cw, ch, H, card } = this;
    this.fixo = new Uint32Array(cw * ch); // 0 = transparente
    this.tomFixo = new Uint8Array(cw * ch); // 0 = não brilha; senão, tom + 1
    this.metal = new Uint8Array(cw * ch);
    this.volta = new Float32Array(cw * ch); // posição no perímetro, para luzes que correm
    const lenda = card.rarity === 'legendary';
    const metal = METAL[card.rarity];
    const cor = lenda ? R.prata : MOLDURA[card.type] || R.prata;
    this.cor = cor;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = Math.min(x, y, W - 1 - x, H - 1 - y);
        const canto = (x === 0 || x === W - 1) && (y === 0 || y === H - 1);
        if (canto) continue;
        const i = (y + M) * cw + x + M;
        this.volta[i] = y === d || H - 1 - y === d ? x + (y === d ? 0 : W + H) : y + (x === d ? 2 * W + H : W);
        if (d === 0) { this.fixo[i] = PRETO; continue; }
        const luz = y < 3 || x === 1;
        let tom = d === 1 ? (luz ? 4 : 2) : d === 2 ? (luz ? 3 : 1) : 2;
        if (y > 2 && y < 16 && d > 2) tom = lenda ? 1 : 2; // faixa do nome
        if (y >= H - 14 && d > 2) tom = 1;
        const r = metal && d === 1 ? metal : cor;
        this.fixo[i] = r[tom];
        this.tomFixo[i] = tom + 1;
        if (metal && d === 1) this.metal[i] = 1;
      }
    }
    if (!metal) return;
    const pinta = (px, py, ch2, espelha) => {
      const i = (py + M) * cw + px + M;
      if (ch2 === '.' || i < 0 || i >= this.fixo.length) return;
      if (ch2 === 'k') { this.fixo[i] = PRETO; this.tomFixo[i] = 0; this.metal[i] = 0; return; }
      if (ch2 === 'r') { this.fixo[i] = (CHAMA[card.element] || R.rubro)[4]; this.tomFixo[i] = 0; return; }
      const tom = Math.max(1, Number(ch2) - (espelha ? 1 : 0));
      this.fixo[i] = metal[tom]; this.tomFixo[i] = tom + 1; this.metal[i] = 1;
      this.volta[i] = px + py;
    };
    const s = DESLOCA[card.rarity];
    CANTO[card.rarity].forEach((linha, ly) => [...linha].forEach((c, lx) => {
      const [x, y] = [lx - s, ly - s];
      pinta(x, y, c, false);
      pinta(W - 1 - x, y, c, false);
      pinta(x, H - 1 - y, c, true);
      pinta(W - 1 - x, H - 1 - y, c, true);
    }));
    const j = JOIA[card.rarity];
    const jx = Math.round((W - j[0].length) / 2);
    const corJoia = lenda ? CHAMA[card.element] || R.rubro : card.rarity === 'rare' ? R.rubro : R.azul;
    j.forEach((linha, ly) => [...linha].forEach((c, lx) => {
      if (c === '.') return;
      const i = (ly - j.length + 3 + M) * cw + jx + lx + M;
      this.fixo[i] = c === 'k' ? PRETO : corJoia[Number(c)];
      this.tomFixo[i] = 0; this.metal[i] = 0;
    }));
  }

  /** Cor de um pixel com brilho: `tom` de 0 a 5, `orig` a cor sem efeito. */
  tingir(x, y, t, tom, orig, naArte) {
    // Atrás do nome e do rodapé o brilho fica escuro, para o texto continuar legível.
    const teto = !naArte && x > 2 && x < W - 3 && ((y > 2 && y < 16) || (y > this.H - 15 && y < this.H - 3)) ? 2 : 5;
    const b = BAYER[(y & 3) * 4 + (x & 3)];
    const px = this.mx * 0.35; const py = this.my * 0.25;
    switch (this.edicao) {
      case 'polychrome': {
        const onda = ruido(x * 0.035 + t * 0.25, y * 0.045 - t * 0.12) * 1.5;
        const f = frac((x + y * 1.3) / 150 + onda * 0.45 + t * 0.09 + px + py) * 5;
        const h = Math.floor(f + (b - 0.5) * 0.9 + 5) % 5;
        const lampejo = frac((x - y * 0.6) / 110 - t * 0.28 + px) < 0.07 ? 1 : 0;
        return ARCO[h][Math.min(teto, tom + lampejo)];
      }
      case 'holo': {
        const f = frac((x + y) / 46 - t * 0.22 - px - py);
        if (naArte && f > 0.5 + (b - 0.5) * 0.2) return orig;
        const cor = [R.roxo, R.azul, R.verde, R.azul][Math.floor(frac((x - y * 0.8) / 74 + t * 0.1 + px + (b - 0.5) * 0.12) * 4)];
        const fio = (x + y * 2 + Math.floor(t * 6)) % 7 === 0 && f < 0.3 ? 1 : 0;
        return cor[Math.min(teto, tom + fio + (f > 0.18 && f < 0.3 ? 1 : 0))];
      }
      case 'foil': {
        const f = Math.abs(frac((x + y * 0.55) / 120 - t * 0.26 - px) - 0.5) * 2;
        const luz = f < 0.1 ? 2 : f < 0.24 + (b - 0.5) * 0.2 ? 1 : 0;
        if (!luz && naArte) return orig;
        return (luz === 2 ? R.prata : R.azul)[Math.min(teto, tom + luz)];
      }
      case 'runic': {
        const f = frac((this.H - y) / 60 - t * 0.35 + ruido(x * 0.12, 3) * 0.35);
        if (f < 0.12 + (b - 0.5) * 0.08) return R.verde[Math.min(teto, tom + 2)];
        if (naArte) return f < 0.3 && b < 0.4 ? R.verde[tom] : orig;
        return R.verde[tom];
      }
      default: return orig;
    }
  }

  desenhar(t) {
    const { out, fixo, tomFixo, metal, volta, cw, ch, H, card } = this;
    const tt = t + this.semente;
    const lenda = card.rarity === 'legendary';
    const editada = this.edicao !== 'base';
    const chama = CHAMA[card.element] || R.rubro;
    const corrida = frac(tt * 0.22) * (W + H) * 2;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const i = y * cw + x;
        let c = fixo[i];
        if (!c) {
          if (!lenda) { out[i] = 0; continue; }
          // Chamas que sobem pela borda e morrem na margem.
          const dx = Math.max(M - x, x - (M + W - 1), 0);
          const dy = Math.max(M - y, y - (M + H - 1), 0);
          // Na mão as cartas se encostam: de lado a chama fica curta para não cobrir a vizinha.
          const d = Math.hypot(dx * (H === 126 ? 2.6 : 1), dy * (y < M ? 0.75 : 1.6));
          const v = ruido(x * 0.16, y * 0.12 + tt * 2.1) * 0.75 + ruido(x * 0.4, y * 0.3 + tt * 3.4) * 0.4 - d * 0.082 + (BAYER[(y & 3) * 4 + (x & 3)] - 0.5) * 0.1;
          out[i] = v > 0.62 ? chama[4] : v > 0.47 ? chama[3] : v > 0.34 ? chama[2] : v > 0.25 ? chama[1] : 0;
          continue;
        }
        const tom = tomFixo[i] - 1;
        if (tom >= 0) {
          if (metal[i]) {
            if (METAL[card.rarity] === R.ouro) {
              const longe = Math.abs(volta[i] - corrida);
              if (longe < 5) c = R.ouro[5];
              else if (longe < 11) c = R.ouro[Math.min(5, tom + 1)];
            }
          } else if (editada) c = this.tingir(x - M, y - M, tt, tom, c, false);
        }
        out[i] = c;
      }
    }
    // Arte: desliza até 2 pixels com o ponteiro, como se tivesse fundo.
    const ox = Math.round(this.mx * 2); const oy = Math.round(this.my * 1.4);
    for (let y = -1; y <= ARTE.h; y++) {
      const linha = (y + ARTE.y + M) * cw + ARTE.x + M;
      for (let x = 0; x < ARTE.w; x++) {
        if (y < 0 || y === ARTE.h) { out[linha + x] = PRETO; continue; }
        const j = Math.min(ARTE.h - 1, Math.max(0, y + oy)) * ARTE.w + Math.min(ARTE.w - 1, Math.max(0, x + ox));
        out[linha + x] = editada && (this.fundo[j] || this.edicao === 'foil') ? this.tingir(x + ARTE.x, y + ARTE.y, tt, this.tons[j], this.arte[j], true) : this.arte[j];
      }
    }
    if (this.viva) this.faiscas(tt, lenda || this.edicao === 'polychrome' ? 6 : this.edicao === 'holo' ? 5 : 3);
    this.ctx.putImageData(this.img, 0, 0);
  }

  /** Estrelinhas de quatro pontas que acendem em lugares diferentes a cada ciclo. */
  faiscas(t, n) {
    const { out, cw } = this;
    for (let k = 0; k < n; k++) {
      const p = t * 0.7 + k * 0.37;
      const ciclo = Math.floor(p); const f = p - ciclo;
      if (f > 0.42) continue;
      const x = M + 6 + Math.floor(TAB[(ciclo * 31 + k * 977) & 4095] * (W - 12));
      const y = M + 6 + Math.floor(TAB[(ciclo * 73 + k * 389) & 4095] * (ARTE.y + ARTE.h - 12));
      const r = f < 0.1 || f > 0.32 ? 0 : f < 0.17 || f > 0.25 ? 1 : 3;
      for (let a = -r; a <= r; a++) {
        const cor = Math.abs(a) > 1 ? R.ouro[4] : R.ouro[5];
        out[y * cw + x + a] = cor;
        out[(y + a) * cw + x] = cor;
      }
    }
  }
}

const peles = new Map(); // elemento da carta → Pele
const olho = new IntersectionObserver((vistos) => vistos.forEach((v) => { const p = peles.get(v.target); if (p) p.visivel = v.isIntersecting; }));

/** Coloca a pele na carta. `altura` em unidades. */
export function vestirCarta(el, card, altura = 128) {
  const canvas = document.createElement('canvas');
  canvas.className = 'carta-pele';
  el.prepend(canvas);
  const p = new Pele(card, canvas, altura);
  peles.set(el, p);
  olho.observe(el);
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    p.mx = ((e.clientX - r.left) / r.width) * 2 - 1;
    p.my = ((e.clientY - r.top) / r.height) * 2 - 1;
    p.mexeu = true;
  });
  el.addEventListener('pointerleave', () => { p.mx = 0; p.my = 0; p.mexeu = true; });
}

/** cloneNode não copia o conteúdo do canvas; isto copia. */
export function copiarPele(de, para) {
  const origem = de.querySelector('.carta-pele');
  const alvo = para.querySelector('.carta-pele');
  if (origem && alvo) { alvo.width = origem.width; alvo.height = origem.height; alvo.getContext('2d').drawImage(origem, 0, 0); }
}

let antes = 0;
function quadro(agora) {
  requestAnimationFrame(quadro);
  if (agora - antes < QUADRO_MS) return;
  antes = agora;
  for (const [el, p] of peles) {
    if (!el.isConnected) {
      if (p.entrou) { peles.delete(el); olho.unobserve(el); }
      continue;
    }
    p.entrou = true;
    if (!p.visivel || (!p.mexeu && (!p.viva || parado.matches))) continue;
    p.mexeu = false;
    p.desenhar(parado.matches ? 0 : agora / 1000);
  }
}
requestAnimationFrame(quadro);

// ---------- Revelação do prêmio ----------

const LUZ = { common: null, uncommon: R.azul, rare: R.ouro, legendary: R.rubro };
const LADO = 210;

function desenharVerso(c, altura) {
  c.width = W; c.height = altura;
  const x = c.getContext('2d');
  const img = x.createImageData(W, altura);
  const o = new Uint32Array(img.data.buffer);
  for (let py = 0; py < altura; py++) {
    for (let px = 0; px < W; px++) {
      const d = Math.min(px, py, W - 1 - px, altura - 1 - py);
      const b = BAYER[(py & 3) * 4 + (px & 3)];
      const r = Math.hypot(px - W / 2 + 0.5, py - altura / 2 + 0.5);
      let cor = d === 0 ? PRETO : d === 1 ? R.ouro[3] : d === 2 ? R.ouro[1] : d === 3 ? PRETO : R.roxo[Math.max(0, Math.min(2, Math.round(2.2 - r / 30 + b - 0.5)))];
      if (d > 5 && (px + py) % 12 === 0 && r > 32) cor = R.roxo[2];
      if (d > 5 && (px - py + 240) % 12 === 0 && r > 32) cor = R.roxo[2];
      if (r < 24) cor = r < 17 ? PRETO : r < 18.5 ? R.ouro[4] : R.rubro[Math.max(1, 4 - Math.floor((r - 17) / 2 + b))]; // o eclipse do título
      o[py * W + px] = cor;
    }
  }
  x.putImageData(img, 0, 0);
}

/** Raios e brasas atrás da carta, na cor da raridade. */
function acenderLuz(el, raridade) {
  const cor = LUZ[raridade];
  if (!cor || parado.matches) return;
  const c = document.createElement('canvas');
  c.className = 'carta-luz';
  c.width = LADO; c.height = LADO;
  el.prepend(c);
  const x = c.getContext('2d');
  const img = x.createImageData(LADO, LADO);
  const o = new Uint32Array(img.data.buffer);
  const dura = raridade === 'legendary' ? 2.6 : raridade === 'rare' ? 1.7 : 0.9;
  const raios = raridade === 'legendary' ? 14 : raridade === 'rare' ? 10 : 8;
  const ini = performance.now();
  let ultimo = 0;
  const passo = (agora) => {
    const t = (agora - ini) / 1000;
    if (t > dura || !el.isConnected) { c.remove(); return; }
    requestAnimationFrame(passo);
    if (agora - ultimo < 50) return;
    ultimo = agora;
    const forca = Math.min(1, t * 7) * (1 - (t / dura) ** 2);
    for (let py = 0; py < LADO; py++) {
      for (let px = 0; px < LADO; px++) {
        const dx = px - LADO / 2; const dy = py - LADO / 2;
        const r = Math.hypot(dx, dy) / (LADO / 2);
        const a = (Math.atan2(dy, dx) / 6.2832 + 0.5) * raios;
        const feixe = Math.abs(frac(a + t * 0.6) - 0.5) * 2;
        const onda = Math.abs(r - t * 2.4) < 0.05 ? 0.9 : 0;
        const v = Math.max(onda, (feixe * 0.8 + 0.35 - r * 0.95) * forca) + (BAYER[(py & 3) * 4 + (px & 3)] - 0.5) * 0.22;
        o[py * LADO + px] = r > 1 ? 0 : v > 0.62 ? cor[5] : v > 0.46 ? cor[4] : v > 0.3 ? cor[3] : v > 0.17 ? cor[2] : 0;
      }
    }
    x.putImageData(img, 0, 0);
  };
  requestAnimationFrame(passo);
}

/** Entrega a carta de costas e vira depois de `espera` ms. Devolve a função que vira na hora. */
export function revelarCarta(el, card, espera, aoVirar) {
  if (parado.matches) return () => {};
  const verso = document.createElement('canvas');
  verso.className = 'carta-verso';
  desenharVerso(verso, 128);
  el.appendChild(verso);
  el.classList.add('fechada');
  let virou = false;
  const virar = () => {
    if (virou || !el.isConnected) return;
    virou = true;
    el.classList.add('vira');
    setTimeout(() => {
      verso.remove();
      el.classList.remove('fechada');
      acenderLuz(el, card.rarity);
      aoVirar?.();
    }, 130);
    setTimeout(() => el.classList.remove('vira'), 300);
  };
  if (['rare', 'legendary'].includes(card.rarity)) setTimeout(() => { if (!virou) el.classList.add('ansiosa'); }, Math.max(0, espera - 550));
  const abrir = () => { el.classList.remove('ansiosa'); virar(); };
  setTimeout(abrir, espera);
  return abrir;
}
