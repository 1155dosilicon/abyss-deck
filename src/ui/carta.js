// Desenho de uma carta.

import { EDITION_META, ELEMENT_META, RARITY_META } from '../data/cards.js';
import { sound } from '../engine/audio.js';
import { blockWithEdition, estimateCardDamage } from '../engine/combat.js';
import { vestirCarta } from './brilho.js';
import { termosDe } from './dica.js';
import { uiIcon } from './icons.js';

const numero = (val, base) => `<b class="${val > base ? 'sobe' : val < base ? 'desce' : ''}">${val}</b>`;

/** Troca os marcadores {dmg:..}, {blk:..} e {blkDmg:..} pelos valores reais do momento. */
export function formatCardDesc(card, combat = null, alvo = null) {
  const ed = EDITION_META[card.edition || 'base'] || EDITION_META.base;
  const comboScale = (card.effects || []).find((e) => e.comboScale)?.comboScale || 0;
  const opts = { includeFirstAttack: card.type === 'attack', edition: card.edition || 'base' };
  return (card.desc || '')
    .replace(/\{dmg:(\d+)(?::([a-z]+))?(?::(\d+))?\}/g, (_, n, el, brk) => {
      const base = Number(n);
      if (!combat) return numero(Math.floor((base + (ed.flatBonus || 0)) * (ed.mult || 1)), base);
      return numero(estimateCardDamage(base, el || card.element, combat, alvo, { ...opts, breakBonus: Number(brk || 0), comboScale }), base);
    })
    .replace(/\{blkDmg:([\d.]+)(?::(\d+))?\}/g, (_, mult, pre) => {
      if (!combat) return 'dano';
      const cru = Math.round((combat.player.block + Number(pre || 0)) * Number(mult));
      return numero(estimateCardDamage(cru, card.element || 'slash', combat, alvo, opts), 0);
    })
    .replace(/\{blk:(\d+)\}/g, (_, n) => numero(blockWithEdition(Number(n), card.type, card.edition), Number(n)));
}

export function renderCardEl(card, { playable = true, combat = null, alvo = null, onClick = null, tecla = null } = {}) {
  const el = ELEMENT_META[card.element] || ELEMENT_META.none;
  const rar = RARITY_META[card.rarity] || RARITY_META.common;
  const ed = EDITION_META[card.edition || 'base'] || EDITION_META.base;
  const div = document.createElement('div');
  div.className = `carta tipo-${card.type} ed-${ed.id} rar-${card.rarity} ${playable ? '' : 'apagada'}`;
  div.dataset.uid = card.uid || card.id;
  div.innerHTML = `
    <div class="carta-nome ${card.name.length > 15 ? 'longo' : ''}">${card.name}</div>
    <div class="carta-arte">
      <span class="carta-custo">${card.cost}</span>
      <span class="carta-elemento">${uiIcon(el.icon)}</span>
    </div>
    <div class="carta-texto"><span>${formatCardDesc(card, combat, alvo)}</span></div>
    <div class="carta-pe"><span style="color:${ed.label ? '#f4ead0' : rar.color}">${ed.label || (card.rarity === 'starter' ? '' : rar.label)}</span></div>
    ${tecla ? `<kbd>${tecla}</kbd>` : ''}`;

  vestirCarta(div, card, combat ? 126 : 128);

  const termos = termosDe(`${ed.label} ${card.desc} ${card.exhaust ? 'Esgota' : ''} ${card.type === 'power' ? 'Poder' : ''}`);
  div.dataset.termos = termos.join('|');
  if (!combat) {
    div.dataset.tipTitle = card.name;
    div.dataset.tip = `${rar.label}. Elemento: ${el.label}.`;
    div.dataset.tipKws = termos.join('|');
  }
  if (onClick) {
    div.classList.add('clicavel');
    div.tabIndex = 0;
    div.setAttribute('role', 'button');
    div.addEventListener('mouseenter', () => sound.play('hover'));
    div.addEventListener('click', () => onClick(card, div));
    div.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(card, div); }
    });
  }
  return div;
}
