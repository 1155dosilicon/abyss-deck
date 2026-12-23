// Arte das cartas: cada ilustração é desenhada em 84 × 42 pixels com a paleta do jogo.

const W = 84;
const H = 42;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => n / 16);

// escuro → claro
const RAMPA = {
  slash: ['#2f2a3d', '#4d4658', '#78707e'],
  fire: ['#2a0f16', '#5a1a20', '#9a2a2a'],
  ice: ['#121d38', '#20406b', '#3372a0'],
  lightning: ['#1b1726', '#2a1740', '#54296a'],
  arcane: ['#2a1740', '#54296a', '#8f4590'],
  none: ['#10221f', '#1e4034', '#3b6b3f'],
  sangue: ['#1b1726', '#2a0f16', '#5a1a20'],
  ouro: ['#3a1d14', '#6b3a20', '#a5622e'],
};
const C = {
  k: '#0d0b14', sombra: '#2f2a3d', cinza: '#78707e', aco: '#aaa19f', osso: '#d8cdb8', luz: '#f4ead0', vinho: '#5a1a20', rubro: '#9a2a2a',
  verm: '#d0463a', coral: '#ec7f5a', pele: '#f6b48a', couro: '#6b3a20', cobre: '#a5622e', ouro: '#d99a3e', sol: '#f5cf6a',
  mar: '#20406b', azul: '#3372a0', ceu: '#62aecb', gelo: '#b4e2e2', roxo: '#54296a', uva: '#8f4590', rosa: '#cf7fae', musgo: '#3b6b3f', folha: '#7a9a48', lima: '#c0cc74',
};

let g; // contexto 2D da ilustração em andamento
let soFundo; // como estava a tela logo depois de pintar o fundo

const px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const cada = (fn) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = fn(x, y); if (c) px(x, y, c); } };

function fundo(nome, cx = 42, cy = 21, raio = 46) {
  const r = RAMPA[nome];
  cada((x, y) => {
    const v = 2.4 * (1 - Math.hypot(x - cx, (y - cy) * 1.5) / raio) + BAYER[(y % 4) * 4 + (x % 4)] - 0.5;
    return r[Math.max(0, Math.min(2, Math.round(v)))];
  });
  soFundo = pixels();
}
const pixels = () => new Uint32Array(g.getImageData(0, 0, W, H).data.buffer);
function linha(x0, y0, x1, y1, c, e = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) px(x0 + ((x1 - x0) * i) / n - (e - 1) / 2, y0 + ((y1 - y0) * i) / n - (e - 1) / 2, c, e, e);
}
function poli(pts, c) {
  cada((x, y) => {
    let dentro = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i]; const [xj, yj] = pts[j];
      if (yi > y + 0.5 !== yj > y + 0.5 && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
    return dentro && c;
  });
}
const disco = (cx, cy, r, c) => cada((x, y) => Math.hypot(x - cx, y - cy) <= r && c);
const anel = (cx, cy, r, c, e = 1) => cada((x, y) => Math.abs(Math.hypot(x - cx, y - cy) - r) <= e / 2 && c);
/** Rastro de lâmina: arco que afina nas pontas. Ângulos em voltas (0 a 1). */
function rastro(cx, cy, r, a0, a1, e, cor, borda) {
  cada((x, y) => {
    const a = (((Math.atan2(y - cy, x - cx) / (Math.PI * 2) - a0) % 1) + 1) % 1 / (a1 - a0);
    if (a > 1) return null;
    const d = Math.hypot(x - cx, y - cy) - r;
    const m = (e * Math.sin(Math.PI * a)) / 2;
    if (Math.abs(d) > m) return null;
    return d > m - 1.6 ? borda : cor;
  });
}
function espada(x0, y0, x1, y1, fio = C.osso, sombra = C.cinza, cabo = C.ouro) {
  const n = Math.hypot(x1 - x0, y1 - y0); const dx = (x1 - x0) / n; const dy = (y1 - y0) / n;
  const p = (t, l) => [x0 + dx * t - dy * l, y0 + dy * t + dx * l];
  poli([p(9, -4), p(n - 6, -4), p(n + 1, 0), p(n - 6, 4), p(9, 4)], C.k);
  poli([p(9, -3), p(n - 6, -3), p(n, 0), p(9, 0)], fio);
  poli([p(9, 0), p(n, 0), p(n - 6, 3), p(9, 3)], sombra);
  linha(...p(0, 0), ...p(8, 0), C.couro, 3);
  linha(...p(8, -6), ...p(8, 6), cabo, 3);
  disco(...p(-1, 0), 2, cabo);
}
function escudo(cx, cy, s, cor = C.azul, claro = C.ceu, metal = C.osso) {
  const f = (k) => [[-13, -14], [0, -17], [13, -14], [12, 3], [0, 16], [-12, 3]].map(([x, y]) => [cx + x * s * k, cy + y * s * k]);
  poli(f(1.14), C.k); poli(f(1.04), metal); poli(f(0.8), cor);
  poli(f(0.8).slice(0, 2).concat([[cx, cy + 12.8 * s], [cx - 9.6 * s, cy + 2.4 * s]]), claro);
  poli([[cx, cy - 6 * s], [cx + 4 * s, cy], [cx, cy + 6 * s], [cx - 4 * s, cy]], metal);
}
function chama(cx, cy, s, cores = [C.rubro, C.verm, C.ouro, C.sol, C.luz]) {
  const f = (k, dy) => [[0, -17], [4, -9], [9, -12], [10, 0], [12, 4], [7, 12], [-7, 12], [-12, 4], [-9, -6], [-5, -2], [-4, -10]].map(([x, y]) => [cx + x * s * k, cy + dy + y * s * k]);
  cores.forEach((c, i) => poli(f(1 - i * 0.19, i * 1.9 * s), c));
}
function cristal(cx, cy, h, w, inc = 0) {
  const p = (x, y) => [cx + x * w + y * inc, cy + y * h];
  poli([p(0, -1.08), p(1.25, -0.3), p(1.1, 0.75), p(0, 1.08), p(-1.1, 0.75), p(-1.25, -0.3)], C.k);
  poli([p(0, -1), p(0, 1), p(-0.8, 0.65), p(-1, -0.25)], C.gelo);
  poli([p(0, -1), p(1, -0.25), p(0.8, 0.65), p(0, 1)], C.ceu);
  poli([p(0, -0.2), p(1, -0.25), p(0.8, 0.65), p(0, 1)], C.azul);
}
function raio(x, y0, y1, c = C.sol, b = C.luz) {
  const h = y1 - y0;
  const f = (d) => [[5, 0], [12, 0], [6, 0.38], [12, 0.38], [-3, 1], [2, 0.55], [-4, 0.55]].map(([a, t]) => [x + a + (a > 3 ? d : -d), y0 + t * h]);
  poli(f(2), C.k); poli(f(0), c); linha(x + 7, y0 + 1, x + 1, y0 + h * 0.45, b);
}
function gota(cx, cy, s, c = C.verm, b = C.coral) {
  poli([[cx, cy - 7 * s], [cx + 4 * s, cy + 1 * s], [cx - 4 * s, cy + 1 * s]], c); disco(cx, cy + 1.5 * s, 4 * s, c); px(cx - 2 * s, cy + s, b, Math.ceil(s), Math.ceil(2 * s));
}
function estrela(cx, cy, r, c = C.rosa, b = C.luz) {
  poli([[cx, cy - r], [cx + r * 0.22, cy - r * 0.22], [cx + r, cy], [cx + r * 0.22, cy + r * 0.22], [cx, cy + r], [cx - r * 0.22, cy + r * 0.22], [cx - r, cy], [cx - r * 0.22, cy - r * 0.22]], c);
  disco(cx, cy, r * 0.2, b);
}
function bota(x, y, c, s) {
  poli([[x, y], [x + 9, y], [x + 9, y + 13], [x + 19, y + 17], [x + 19, y + 22], [x, y + 22]], C.k);
  poli([[x + 1, y + 1], [x + 8, y + 1], [x + 8, y + 14], [x + 18, y + 18], [x + 18, y + 21], [x + 1, y + 21]], c); px(x + 1, y + 3, s, 7, 2);
}
function caveira(cx, cy, c = C.luz) {
  disco(cx, cy, 11, C.k); disco(cx, cy, 10, c); px(cx - 6, cy + 6, C.k, 13, 9); px(cx - 5, cy + 6, c, 11, 7);
  disco(cx - 4, cy + 1, 2.6, C.k); disco(cx + 4, cy + 1, 2.6, C.k); px(cx, cy + 5, C.k, 1, 2); for (const i of [-3, 0, 3]) px(cx + i, cy + 10, C.k, 1, 3);
}
function punho(cx, cy, c = C.pele, s = C.coral) {
  px(cx - 10, cy - 8, C.k, 21, 18); px(cx - 9, cy - 7, c, 19, 16); for (const i of [-5, 0, 5]) px(cx + i, cy - 7, s, 1, 8); px(cx - 9, cy + 2, s, 13, 1); px(cx - 9, cy + 3, c, 12, 4); px(cx - 6, cy + 10, C.k, 14, 14); px(cx - 5, cy + 9, C.couro, 12, 15); px(cx - 5, cy + 11, C.ouro, 12, 2);
}
const faiscas = (c, pts) => pts.forEach(([x, y, s = 1]) => px(x, y, c, s, s));

const ARTES = {
  slash_basic() { fundo('slash'); rastro(38, 46, 36, 0.58, 0.95, 9, C.osso, C.luz); espada(14, 37, 66, 7); },
  shield_basic() { fundo('none'); escudo(42, 21, 1.05); },
  arcane_bolt() { fundo('arcane', 58, 20); for (let i = 0; i < 4; i++) linha(6 + i * 5, 27 - i, 50, 20 + (i - 1.5) * 2, i % 2 ? C.uva : C.rosa, 2); estrela(58, 20, 16); },
  crimson_rend() { fundo('sangue'); for (const [d, e] of [[0, 9], [14, 11], [28, 8]]) { linha(18 + d, 4, 30 + d, 38, C.vinho, e - 2); linha(20 + d, 5, 30 + d, 36, C.verm, e - 6); } faiscas(C.coral, [[16, 30, 2], [68, 12, 2], [64, 34], [12, 12]]); },
  rune_bash() { fundo('ouro', 56); escudo(34, 21, 1.05, C.cobre, C.ouro); for (const y of [9, 21, 33]) linha(54, 21 + (y - 21) * 0.4, 74, y, C.sol, 3); },
  twin_fang() { fundo('slash'); espada(12, 38, 62, 6); espada(72, 38, 22, 6, C.pele, C.rubro); },
  whirlwind() { fundo('slash'); rastro(42, 21, 17, 0, 0.62, 9, C.aco, C.luz); rastro(42, 21, 17, 0.5, 1.12, 9, C.cinza, C.osso); rastro(42, 21, 8, 0.2, 0.9, 5, C.aco, C.luz); },
  phantom_step() { fundo('none', 60); bota(14, 12, C.musgo, C.musgo); bota(28, 11, C.folha, C.musgo); bota(44, 10, C.couro, C.ouro); for (const y of [16, 22, 28]) linha(4, y, 12, y, C.lima); },
  iaijutsu() { fundo('slash', 42, 21, 60); linha(2, 26, 82, 15, C.k, 5); linha(2, 26, 82, 15, C.luz, 2); estrela(56, 18, 14, C.sol); },
  blood_detonate() { fundo('sangue'); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; linha(42 + Math.cos(a) * 11, 21 + Math.sin(a) * 9, 42 + Math.cos(a) * 25, 21 + Math.sin(a) * 18, i % 2 ? C.verm : C.rubro, 3); } gota(42, 21, 1.7); },
  blade_storm() { fundo('slash'); [[10, 2], [26, 8], [42, 0], [56, 10], [70, 3]].forEach(([x, y]) => { linha(x + 5, y - 8, x, y + 8, C.sombra, 1); espada(x + 1, y + 2, x - 5, y + 27, C.osso, C.cinza, C.cobre); }); },
  fury_aura() { fundo('fire'); chama(42, 23, 1.5, [C.vinho, C.rubro, C.verm]); punho(42, 17); },
  vampiric_edge() { fundo('sangue'); espada(14, 14, 72, 14, C.pele, C.verm, C.rubro); gota(34, 28, 0.9); gota(50, 33, 1); gota(64, 27, 0.7); },
  blood_moon() { fundo('sangue', 42, 18); disco(42, 19, 16, C.rubro); disco(41, 18, 14, C.verm); disco(36, 13, 3, C.rubro); disco(47, 22, 4, C.rubro); disco(38, 25, 2, C.rubro); poli([[0, 42], [0, 34], [12, 28], [22, 36], [34, 32], [50, 37], [66, 30], [84, 36], [84, 42]], C.k); },
  phantom_combo() { fundo('sangue', 50); for (let i = 0; i < 4; i++) rastro(14 + i * 13, 44, 34, 0.68, 0.95, 5 + i, [C.vinho, C.rubro, C.verm, C.coral][i], [C.rubro, C.verm, C.coral, C.luz][i]); },
  tiger_stance() { fundo('ouro'); disco(42, 23, 16, C.k); disco(42, 23, 15, C.ouro); for (const s of [-1, 1]) { poli([[42 + s * 15, 6], [42 + s * 5, 10], [42 + s * 14, 18]], C.ouro); for (const y of [17, 23, 29]) poli([[42 + s * 15, y - 2], [42 + s * 7, y], [42 + s * 15, y + 2]], C.k); px(42 + s * 6 - 2, 20, C.lima, 4, 3); px(42 + s * 6, 20, C.k, 1, 3); px(42 + s * 3 - 1, 32, C.luz, 2, 5); } poli([[38, 26], [47, 26], [42, 31]], C.verm); poli([[40, 8], [45, 8], [42, 15]], C.k); },
  fireball() { fundo('fire', 54); for (const [y, l] of [[12, 22], [19, 34], [26, 30], [32, 20]]) linha(52 - l, y, 52, y, C.verm, 3); disco(56, 22, 13, C.verm); disco(57, 22, 10, C.ouro); disco(58, 22, 7, C.sol); disco(59, 22, 3, C.luz); },
  lightning_twin() { fundo('lightning'); raio(26, 2, 38); raio(50, 4, 40); },
  frost_lance() { fundo('ice'); poli([[4, 38], [10, 40], [80, 4], [58, 9]], C.k); poli([[6, 37], [9, 39], [78, 5], [60, 10]], C.ceu); poli([[7, 38], [9, 39], [78, 5], [66, 13]], C.gelo); faiscas(C.gelo, [[20, 14, 2], [30, 8], [60, 28, 2], [48, 35], [70, 22]]); },
  cryo_barrier() { fundo('ice'); cristal(16, 26, 15, 6); cristal(68, 26, 15, 6); cristal(30, 22, 18, 7); cristal(54, 22, 18, 7); cristal(42, 20, 20, 9); },
  volt_chain() { fundo('lightning'); const p = [[2, 10], [14, 24], [20, 12], [34, 32], [42, 14], [54, 30], [60, 10], [72, 26], [84, 14]]; for (const [c, e] of [[C.ouro, 4], [C.luz, 2]]) for (let i = 1; i < p.length; i++) linha(...p[i - 1], ...p[i], c, e); for (const i of [2, 4, 6]) disco(...p[i], 3, C.sol); },
  inferno_wave() { fundo('fire'); [8, 25, 42, 59, 76].forEach((x, i) => chama(x, 28 - (i % 2) * 5, 1.15)); },
  thermal_detonation() { fundo('fire'); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; poli([[42 + Math.cos(a) * 34, 21 + Math.sin(a) * 26], [42 + Math.cos(a + 0.25) * 9, 21 + Math.sin(a + 0.25) * 9], [42 + Math.cos(a - 0.25) * 9, 21 + Math.sin(a - 0.25) * 9]], i % 2 ? C.verm : C.ouro); } disco(42, 21, 11, C.sol); disco(42, 21, 7, C.luz); },
  frost_nova() { fundo('ice'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.52; const x = 42 + Math.cos(a) * 19; const y = 21 + Math.sin(a) * 19; linha(42, 21, x, y, C.gelo, 2); for (const s of [-0.6, 0.6]) linha(42 + Math.cos(a) * 11, 21 + Math.sin(a) * 11, 42 + Math.cos(a) * 11 + Math.cos(a + s) * 7, 21 + Math.sin(a) * 11 + Math.sin(a + s) * 7, C.ceu, 2); } disco(42, 21, 4, C.luz); anel(42, 21, 28, C.azul, 2); },
  thunder_break() { fundo('lightning'); raio(40, 0, 36); poli([[10, 42], [18, 34], [32, 38], [40, 33], [50, 38], [64, 33], [76, 42]], C.k); faiscas(C.sol, [[24, 28, 2], [58, 27, 2], [18, 22], [66, 20], [30, 33]]); },
  mana_surge() { fundo('arcane'); [20, 64].forEach((x) => poli([[x, 12], [x + 5, 22], [x, 32], [x - 5, 22]], C.uva)); poli([[42, 2], [54, 21], [42, 40], [30, 21]], C.k); poli([[42, 4], [52, 21], [42, 38], [32, 21]], C.azul); poli([[42, 4], [42, 38], [32, 21]], C.ceu); poli([[42, 12], [46, 21], [42, 30], [38, 21]], C.luz); },
  prism_barrage() { fundo('arcane', 30); linha(0, 24, 32, 21, C.luz, 2); [[C.verm, 6], [C.sol, 21], [C.ceu, 36]].forEach(([c, y]) => linha(40, 21, 84, y, c, 5)); poli([[36, 4], [54, 36], [18, 36]], C.k); poli([[36, 7], [51, 34], [21, 34]], C.osso); poli([[36, 7], [51, 34], [36, 34]], C.aco); },
  arcane_flow() { fundo('arcane'); anel(42, 21, 17, C.rosa, 2); anel(42, 21, 12, C.uva, 1); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; disco(42 + Math.cos(a) * 17, 21 + Math.sin(a) * 17, 2, C.luz); } estrela(42, 21, 11); },
  astral_meteor() { fundo('arcane', 30, 30); poli([[84, 0], [60, 0], [22, 24], [34, 38]], C.rubro); poli([[84, 0], [68, 0], [26, 24], [34, 34]], C.ouro); disco(29, 29, 11, C.k); disco(29, 29, 10, C.cobre); disco(26, 26, 5, C.sol); disco(33, 32, 2, C.couro); faiscas(C.luz, [[10, 8], [20, 5], [48, 34], [70, 30], [8, 20], [60, 36]]); },
  iron_fortress() { fundo('none'); for (let y = 0; y < 5; y++) for (let x = -1; x < 6; x++) { const X = x * 16 + (y % 2) * 8; const Y = 10 + y * 7; px(X, Y, C.k, 16, 7); px(X + 1, Y, (x + y) % 3 ? C.cinza : C.aco, 14, 6); px(X + 1, Y, C.osso, 14, 1); } for (const x of [2, 24, 46, 68]) { px(x, 2, C.k, 14, 9); px(x + 1, 3, C.aco, 12, 7); px(x + 1, 3, C.luz, 12, 1); } },
  counter_guard() { fundo('none', 30); espada(80, 6, 40, 20, C.osso, C.cinza, C.rubro); escudo(28, 22, 1); faiscas(C.sol, [[44, 12, 2], [48, 24, 2], [42, 28], [50, 8]]); },
  runic_thorns() { fundo('none'); [[8, 24], [20, 14], [32, 26], [42, 6], [52, 26], [64, 14], [76, 24]].forEach(([x, y]) => { poli([[x, y - 2], [x + 8, 42], [x - 8, 42]], C.k); poli([[x, y], [x + 6, 42], [x, 42]], C.musgo); poli([[x, y], [x, 42], [x - 6, 42]], C.lima); }); },
  shield_slam() { fundo('ouro', 62); for (const [y, l] of [[8, 14], [16, 20], [26, 20], [34, 14]]) linha(4, y, 4 + l, y, C.ouro, 2); escudo(44, 21, 1.1, C.rubro, C.verm); estrela(68, 21, 15, C.sol); },
  eternal_bastion() { fundo('ouro'); px(26, 12, C.k, 32, 30); px(27, 13, C.aco, 30, 29); px(27, 13, C.osso, 8, 29); for (const x of [23, 35, 47]) { px(x, 4, C.k, 13, 10); px(x + 1, 5, C.osso, 11, 8); } px(36, 26, C.k, 12, 16); disco(42, 26, 6, C.k); px(41, 0, C.couro, 1, 6); poli([[42, 0], [54, 2], [42, 5]], C.verm); },
  titan_plate() { fundo('ouro'); poli([[22, 6], [34, 3], [42, 9], [50, 3], [62, 6], [66, 18], [56, 20], [54, 38], [30, 38], [28, 20], [18, 18]], C.k); poli([[24, 8], [34, 5], [42, 11], [42, 36], [32, 36], [30, 17], [21, 16]], C.osso); poli([[60, 8], [50, 5], [42, 11], [42, 36], [52, 36], [54, 17], [63, 16]], C.cinza); linha(33, 26, 51, 26, C.ouro, 2); disco(42, 18, 3, C.verm); },
  steel_avalanche() { fundo('slash'); [[14, 28, 11], [34, 14, 9], [40, 32, 12], [60, 20, 13], [76, 34, 9]].forEach(([x, y, r]) => { poli([[x - r, y], [x - r * 0.4, y - r], [x + r * 0.7, y - r * 0.8], [x + r, y + r * 0.3], [x + r * 0.2, y + r], [x - r * 0.8, y + r * 0.7]], C.k); poli([[x - r + 1, y], [x - r * 0.4, y - r + 1], [x + r * 0.6, y - r * 0.7], [x, y + 1]], C.osso); poli([[x + r * 0.6, y - r * 0.7], [x + r - 1, y + r * 0.3], [x + r * 0.2, y + r - 1], [x - r * 0.7, y + r * 0.6], [x, y + 1]], C.cinza); }); },
  aegis_judgment() { fundo('lightning'); raio(14, 0, 34); raio(62, 0, 34); px(40, 16, C.k, 5, 26); px(41, 16, C.couro, 3, 26); px(27, 5, C.k, 31, 15); px(28, 6, C.aco, 29, 13); px(28, 6, C.luz, 29, 3); px(39, 6, C.ouro, 7, 13); },
  guard_breaker() { fundo('slash'); escudo(42, 21, 1.1, C.mar, C.azul, C.aco); linha(44, 0, 38, 14, C.k, 4); linha(38, 14, 47, 23, C.k, 4); linha(47, 23, 40, 40, C.k, 4); linha(44, 0, 38, 14, C.sol, 2); linha(38, 14, 47, 23, C.sol, 2); linha(47, 23, 40, 40, C.sol, 2); faiscas(C.osso, [[20, 8, 2], [64, 12, 2], [66, 30], [16, 28]]); },
  tactical_feint() { fundo('none'); for (const [x, c, s] of [[24, C.musgo, C.musgo], [50, C.luz, C.osso]]) { poli([[x - 13, 6], [x + 13, 6], [x + 11, 24], [x, 38], [x - 11, 24]], C.k); poli([[x - 11, 8], [x + 11, 8], [x + 9, 23], [x, 35], [x - 9, 23]], c); poli([[x, 8], [x + 11, 8], [x + 9, 23], [x, 35]], s); poli([[x - 8, 14], [x - 2, 17], [x - 7, 19]], C.k); poli([[x + 8, 14], [x + 2, 17], [x + 7, 19]], C.k); linha(x - 4, 27, x + 4, 25, C.k, 2); } },
  elixir() { fundo('sangue'); px(37, 2, C.k, 11, 12); px(38, 3, C.couro, 9, 4); px(39, 7, C.gelo, 7, 7); disco(42, 25, 14, C.k); disco(42, 25, 13, C.gelo); disco(42, 25, 11, C.verm); cada((x, y) => y > 13 && y < 20 && Math.hypot(x - 42, y - 25) <= 11 && C.gelo); disco(37, 24, 2, C.pele); disco(46, 29, 1.5, C.coral); disco(43, 23, 1, C.coral); },
  purify_light() { fundo('arcane'); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; linha(42 + Math.cos(a) * 14, 21 + Math.sin(a) * 14, 42 + Math.cos(a) * (i % 2 ? 22 : 34), 21 + Math.sin(a) * (i % 2 ? 22 : 34), C.sol, 2); } disco(42, 21, 10, C.sol); disco(42, 21, 7, C.luz); },
  abyssal_pact() { fundo('sangue'); caveira(42, 17); chama(14, 30, 0.7, [C.roxo, C.uva, C.rosa]); chama(70, 30, 0.7, [C.roxo, C.uva, C.rosa]); },
  overdrive() { fundo('arcane'); [0, 1, 2].forEach((i) => { const x = 16 + i * 18; poli([[x, 5], [x + 9, 5], [x + 23, 21], [x + 9, 37], [x, 37], [x + 13, 21]], C.k); poli([[x + 2, 7], [x + 8, 7], [x + 20, 21], [x + 8, 35], [x + 2, 35], [x + 15, 21]], [C.uva, C.rosa, C.luz][i]); }); },
  execution() { fundo('sangue'); linha(42, 40, 42, 6, C.k, 5); linha(42, 40, 42, 6, C.couro, 3); poli([[43, 3], [62, 0], [70, 14], [62, 28], [43, 24]], C.k); poli([[44, 5], [60, 3], [66, 14], [60, 25], [44, 21]], C.aco); poli([[60, 3], [66, 14], [60, 25], [58, 14]], C.luz); poli([[41, 6], [28, 10], [41, 18]], C.cinza); gota(63, 33, 0.8); },
  eclipse_blade() { fundo('arcane'); disco(42, 20, 17, C.ouro); disco(42, 20, 15, C.sol); disco(42, 20, 13, C.k); espada(12, 38, 74, 4, C.luz, C.rosa, C.uva); },
  absolute_zero() { fundo('ice'); cristal(42, 21, 20, 12); linha(42, 21, 30, 12, C.luz); anel(42, 21, 23, C.gelo, 1); anel(42, 21, 28, C.ceu, 1); faiscas(C.luz, [[12, 10, 2], [70, 32, 2], [74, 10], [8, 30], [20, 36], [64, 5]]); },
  veu_navalhas() { fundo('none'); [0, 1, 2, 3].forEach((i) => rastro(10 + i * 21, 21, 15, 0.8, 1.2, 9, C.aco, C.luz)); },
  frenesi() { fundo('fire'); for (let i = 0; i < 6; i++) linha(6 + i * 11, 38 - (i % 2) * 5, 20 + i * 11, 5 + (i % 3) * 4, i % 2 ? C.luz : C.coral, 2); punho(42, 19, C.pele, C.verm); },
  ritual() { fundo('sangue'); anel(42, 21, 18, C.verm, 2); const p = [0, 1, 2, 3, 4].map((i) => [42 + Math.sin(i * 2.513) * 17, 21 - Math.cos(i * 2.513) * 17]); p.forEach((a, i) => linha(...a, ...p[(i + 1) % 5], C.rubro, 2)); gota(42, 22, 1); },
  egide() { fundo('arcane'); escudo(42, 21, 1.05, C.roxo, C.rosa, C.gelo); },
  eco() { fundo('sangue'); chama(27, 23, 1.15); cristal(58, 21, 17, 8); },
  colapso() { fundo('ice', 60); chama(30, 23, 1.1); poli([[36, 0], [84, 0], [84, 42], [28, 42], [42, 22]], C.mar); cristal(58, 21, 18, 10); },
  espinhosa() { fundo('none'); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; poli([[42 + Math.cos(a) * 27, 21 + Math.sin(a) * 21], [42 + Math.cos(a + 0.22) * 13, 21 + Math.sin(a + 0.22) * 13], [42 + Math.cos(a - 0.22) * 13, 21 + Math.sin(a - 0.22) * 13]], C.lima); } escudo(42, 21, 0.85, C.musgo, C.folha); },
  terremoto() { fundo('ouro'); px(0, 24, C.couro, 84, 18); px(0, 24, C.cobre, 84, 2); poli([[36, 24], [48, 24], [44, 32], [50, 42], [30, 42], [38, 33]], C.k); poli([[4, 24], [14, 14], [22, 24]], C.cobre); poli([[62, 24], [70, 12], [80, 24]], C.cobre); px(40, 2, C.k, 4, 16); px(33, 14, C.k, 18, 11); px(34, 15, C.aco, 16, 9); px(34, 15, C.luz, 16, 2); },
  fortaleza() { fundo('none'); escudo(22, 24, 0.8, C.musgo, C.folha); escudo(62, 24, 0.8, C.musgo, C.folha); escudo(42, 20, 1.08, C.cobre, C.ouro); },
  cinzas() { fundo('slash', 42, 40, 40); poli([[14, 42], [26, 32], [40, 27], [54, 31], [70, 42]], C.k); poli([[18, 42], [28, 34], [40, 29], [52, 33], [66, 42]], C.cinza); faiscas(C.verm, [[34, 36, 2], [46, 38, 2], [54, 39]]); for (const [x, y] of [[30, 24], [38, 16], [48, 21], [44, 9], [34, 6]]) px(x, y, C.cinza, 2, 2); },
};

const CACHE = new Map();

/** Pixels da ilustração (84 × 42) e quais deles são fundo: o brilho das edições passa por trás da figura. */
export function getCardArt(artId) {
  if (!CACHE.has(artId)) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    g = canvas.getContext('2d', { willReadFrequently: true });
    soFundo = null;
    (ARTES[artId] || ARTES.arcane_flow)();
    const cores = pixels();
    const fundoIgual = soFundo;
    CACHE.set(artId, { cores, fundo: Uint8Array.from(cores, (c, i) => (fundoIgual && fundoIgual[i] === c ? 1 : 0)) });
  }
  return CACHE.get(artId);
}

export const TEM_ARTE = (id) => Boolean(ARTES[id]);
