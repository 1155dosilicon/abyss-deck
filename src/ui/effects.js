// Reações na tela: números, falas, tremor e faixas.

import { reanimar } from './estado.js';
import { canvasFx } from './fx-canvas.js';
import { u } from './tela.js';

const camada = () => document.getElementById('fx-textos');

function soltar(cls, texto, x, y, vida) {
  const el = document.createElement('div');
  el.className = cls;
  el.textContent = texto;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  camada().appendChild(el);
  setTimeout(() => el.remove(), vida);
}

/** dy em unidades da arte. */
export function spawnFloatingText(ancora, texto, cls = 'dano', dy = 0) {
  if (!ancora) return;
  const r = ancora.getBoundingClientRect();
  soltar(`numero ${cls}`, texto, r.left + r.width / 2 + (Math.random() - 0.5) * 22 * u(), r.top + r.height * 0.34 + dy * u(), 900);
}

export function spawnElementFx(ancora, tipo) {
  if (!ancora) return;
  const r = ancora.getBoundingClientRect();
  canvasFx.spawnImpact(r.left + r.width / 2, r.top + r.height * 0.5, tipo);
}

export function spawnSpeechBubble(ancora, texto) {
  if (!ancora || !texto) return;
  const r = ancora.getBoundingClientRect();
  const m = 74 * u();
  soltar('fala', texto, Math.min(window.innerWidth - m, Math.max(m, r.left + r.width / 2)), Math.max(52 * u(), r.top - 24 * u()), 2400);
}

export function triggerShake(forte = false) {
  const tela = document.getElementById('battle-screen');
  tela.classList.remove('treme', 'treme-forte');
  reanimar(tela, forte ? 'treme-forte' : 'treme');
}

/** Congela a cena por um instante: é o que dá peso ao golpe. */
export async function pausaDeImpacto(ms) {
  const tela = document.getElementById('battle-screen');
  tela.classList.add('congela');
  canvasFx.pausado = true;
  await new Promise((ok) => setTimeout(ok, ms));
  canvasFx.pausado = false;
  tela.classList.remove('congela');
}

export function mostrarFaixa(titulo, sub = '', tom = '') {
  const el = document.getElementById('faixa');
  el.className = `faixa ${tom}`;
  el.innerHTML = `<strong>${titulo}</strong>${sub ? `<span>${sub}</span>` : ''}`;
  reanimar(el, 'mostra');
}

export function triggerLimitCutIn(hero) {
  const el = document.getElementById('corte-limite');
  el.style.setProperty('--cor', hero.accent);
  el.innerHTML = `<div><img src="${hero.sprite}" alt=""><strong>${hero.limitName}</strong></div>`;
  reanimar(el, 'mostra');
}
