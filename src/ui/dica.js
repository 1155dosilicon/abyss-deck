// Caixa de dica que segue o mouse. Qualquer elemento com data-tip / data-tip-title ganha uma.

import { KEYWORD_GLOSSARY } from '../data/cards.js';
import { u } from './tela.js';

let pausa = 0;
let ultima = [0, 0];
const caixa = () => document.getElementById('dica');

export function mostrarDica(x, y, titulo, corpo, chaves = []) {
  const el = caixa();
  const termos = chaves.filter((k) => KEYWORD_GLOSSARY[k]).map((k) => `<p><b>${k}</b> ${KEYWORD_GLOSSARY[k]}</p>`).join('');
  el.innerHTML = `${titulo ? `<strong>${titulo}</strong>` : ''}${corpo ? `<p>${corpo}</p>` : ''}${termos}`;
  el.classList.remove('oculto');
  posicionar(x, y);
}

function posicionar(x, y) {
  ultima = [x, y];
  const el = caixa();
  const m = 6 * u();
  const { width, height } = el.getBoundingClientRect();
  let left = x + m;
  let top = y + m;
  if (left + width > window.innerWidth - m) left = x - width - m;
  if (top + height > window.innerHeight - m) top = y - height - m;
  el.style.left = `${Math.max(m, left)}px`;
  el.style.top = `${Math.max(m, top)}px`;
}

export function esconderDica() {
  clearTimeout(pausa);
  caixa()?.classList.add('oculto');
}

/** Dica fixa logo acima de um elemento, depois de uma pausa: não atrapalha quem só está passando o mouse. */
export function dicaAcima(alvo, chaves) {
  clearTimeout(pausa);
  if (!chaves.length) return;
  pausa = setTimeout(() => {
    const r = alvo.getBoundingClientRect();
    mostrarDica(0, 0, '', '', chaves);
    const { width, height } = caixa().getBoundingClientRect();
    caixa().style.left = `${Math.min(window.innerWidth - width - 4 * u(), Math.max(4 * u(), r.left + (r.width - width) / 2))}px`;
    caixa().style.top = `${Math.max(4 * u(), r.top - height - 14 * u())}px`;
  }, 450);
}

/** Termos do glossário citados num texto. */
export function termosDe(texto) {
  return Object.keys(KEYWORD_GLOSSARY).filter((k) => texto.includes(k)).slice(0, 3);
}

/** O texto do elemento mudou com a dica dele aberta. */
export function atualizarDica(el) {
  if (!caixa().classList.contains('oculto') && el.matches(':hover')) mostrarDica(...ultima, el.dataset.tipTitle || '', el.dataset.tip || '');
}

export function ligarDicas(bloqueada) {
  document.addEventListener('mouseover', (e) => {
    const el = !bloqueada() && e.target.closest('[data-tip], [data-tip-title]');
    if (!el) return;
    mostrarDica(e.clientX, e.clientY, el.dataset.tipTitle || '', el.dataset.tip || '', (el.dataset.tipKws || '').split('|'));
  });
  document.addEventListener('mousemove', (e) => {
    if (!caixa().classList.contains('oculto') && e.target.closest('[data-tip], [data-tip-title]')) posicionar(e.clientX, e.clientY);
  });
  document.addEventListener('mouseout', (e) => {
    const el = e.target.closest('[data-tip], [data-tip-title]');
    if (el && !el.contains(e.relatedTarget)) esconderDica();
  });
}
