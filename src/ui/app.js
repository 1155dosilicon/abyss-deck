// Controlador principal de UI — Abyss Deck (Slay the Spire × Balatro Edition)

import { CARD_MAP, CARDS, EDITION_META, ELEMENT_META, KEYWORD_GLOSSARY, RARITY_META, instantiateCard } from '../data/cards.js';
import { DIFFICULTIES, DIFFICULTY_MAP } from '../data/difficulty.js';
import { ENEMIES } from '../data/enemies.js';
import { SHRINE_EVENTS } from '../data/events.js';
import { HEROES, HERO_MAP } from '../data/heroes.js';
import { POTIONS, POTION_MAP } from '../data/potions.js';
import { RELICS, RELIC_MAP } from '../data/relics.js';
import { AFFIXES, BIOMES, resolveStage } from '../data/stages.js';
import { sound } from '../engine/audio.js';
import {
  activateLimitBreak,
  blockWithEdition,
  computeDamageBreakdown,
  createRun,
  endPlayerTurn,
  estimateCardDamage,
  estimateEnemyDamage,
  generateRewards,
  generateShopInventory,
  playCard,
  previewCardImpact,
  previewIncomingDamage,
  snapshotCombat,
  startCombat,
  usePotion,
} from '../engine/combat.js';
import { buildStageFromMapNode, generateActMap, getNodeById, getReachableNodeIds } from '../engine/mapgen.js';
import {
  clearSavedRun,
  loadCustomStages,
  loadSavedRun,
  loadSettings,
  loadStats,
  recordFloorReached,
  saveActiveRun,
  saveCustomStages,
  saveSettings,
  saveStats,
} from '../engine/storage.js';
import { balatroShader } from './balatro-shader.js';
import { getCardArtUrl } from './card-art.js';
import { attachCardPhysics } from './card-physics.js';
import {
  spawnElementFx,
  spawnFloatingText,
  spawnSpeechBubble,
  triggerBossPhaseBanner,
  triggerBreakBanner,
  triggerLimitCutIn,
  triggerScreenFlash,
  triggerShake,
} from './effects.js';
import { canvasFx } from './fx-canvas.js';
import { uiIcon } from './icons.js';

const STATUS_META = {
  strength: { icon: 'strength', label: 'Força', desc: 'Aumenta o dano base de cada golpe em +1 por acúmulo.', pos: true },
  vulnerable: { icon: 'vulnerable', label: 'Vulnerável', desc: 'Multiplica dano recebido por ×1.5.', pos: false },
  weak: { icon: 'weak', label: 'Fraqueza', desc: 'Multiplica dano causado por ×0.75.', pos: false },
  burn: { icon: 'burn', label: 'Queimadura', desc: 'Causa dano de fogo por turno e decai em 1.', pos: false },
  bleed: { icon: 'bleed', label: 'Sangramento', desc: 'Causa dano por turno e decai em 1.', pos: false },
  plated: { icon: 'plated', label: 'Armadura', desc: 'Ganha Escudo automático no fim de cada turno.', pos: true },
  thorns: { icon: 'thorns', label: 'Espinhos', desc: 'Devolve dano automático sempre que atacado.', pos: true },
  fortify: { icon: 'fortify', label: 'Bastião', desc: 'Mantém seu Escudo no início do próximo turno.', pos: true },
  comboMaster: { icon: 'comboMaster', label: 'Tigre', desc: 'A cada 3 ataques no turno: +1 Mana e +1 Força.', pos: true },
  arcaneFlow: { icon: 'arcaneFlow', label: 'Fluxo', desc: 'No início de cada turno: +1 carta e +10 LIMIT.', pos: true },
};

const NODE_META = {
  combat: { icon: 'slash', label: 'Combate', color: '#cbd5e1', desc: 'Enfrente inimigos para ganhar Ouro, Cartas e Poções.' },
  elite: { icon: 'elite', label: 'Elite', color: '#fb7185', desc: 'Inimigos reforçados. Garante Relíquia e alta chance de carta Holo/Rara!' },
  event: { icon: 'question', label: 'Santuário (?)', color: '#c084fc', desc: 'Evento misterioso de risco e recompensa.' },
  treasure: { icon: 'treasure', label: 'Tesouro', color: '#fbbf24', desc: 'Baú rúnico com Relíquia garantida, Ouro e Poção.' },
  shop: { icon: 'shop', label: 'Mercador', color: '#fde047', desc: 'Compre cartas especiais, relíquias, poções ou purgue cartas.' },
  rest: { icon: 'camp', label: 'Fogueira', color: '#4ade80', desc: 'Cure HP, aprimore (+) ou imbua edição Laminada/Holo!' },
  boss: { icon: 'crown', label: 'Chefe do Ato', color: '#f43f5e', desc: 'Batalha épica de 2 fases para ascender ao próximo Ato!' },
};

const savedSettings = loadSettings();
sound.setMuted(savedSettings.muted);
sound.setMusic(savedSettings.musicEnabled);

const state = {
  selectedHeroId: 'swordsman',
  run: null,
  combat: null,
  customStages: loadCustomStages(),
  busy: false,
  enemyPhase: false, // animando o turno inimigo: nenhuma jogada é aceita
  actionQueue: [], // jogadas feitas durante uma animação
  difficulty: DIFFICULTY_MAP[savedSettings.difficulty] ? savedSettings.difficulty : 'normal',
  fastMode: Boolean(savedSettings.fastMode),
  mapInspectOnly: false,
  directStageMode: false,
  introTimer: null,
  eqHideTimer: null,
  combatStartBreaks: 0,
  combatStartKills: 0,
  lastHandUids: new Set(),
  dragging: null,
  hoveredCard: null,
};

const $ = (id) => document.getElementById(id);

function speedMs(ms) {
  return state.fastMode ? Math.max(30, Math.round(ms * 0.48)) : ms;
}

function sleep(ms) {
  return new Promise((res) => setTimeout(res, speedMs(ms)));
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  $(id)?.classList.add('active');
  balatroShader.resizeAll();
  if (id === 'battle-screen') {
    canvasFx.resize();
  }
}

function openModal(id) {
  $(id)?.classList.remove('hidden');
  hideTooltip();
}

function closeModal(id) {
  $(id)?.classList.add('hidden');
  hideTooltip();
}

// ========== TOOLTIP CUSTOMIZADO ==========
function showTooltip(e, title, body, keywords = []) {
  const tip = $('rich-tooltip');
  if (!tip) return;
  const kwHtml = keywords
    .map((kw) => (KEYWORD_GLOSSARY[kw] ? `<div class="tip-kw"><b>${kw}:</b> ${KEYWORD_GLOSSARY[kw]}</div>` : ''))
    .join('');
  tip.innerHTML = `${title ? `<strong>${title}</strong>` : ''}<div>${body}</div>${kwHtml}`;
  tip.classList.remove('hidden');
  positionTooltip(e.clientX, e.clientY);
}

function positionTooltip(x, y) {
  const tip = $('rich-tooltip');
  if (!tip || tip.classList.contains('hidden')) return;
  const pad = 14;
  const rect = tip.getBoundingClientRect();
  let left = x + 16;
  let top = y + 16;
  if (left + rect.width > window.innerWidth - pad) left = x - rect.width - 14;
  if (top + rect.height > window.innerHeight - pad) top = y - rect.height - 14;
  tip.style.left = `${Math.max(pad, left)}px`;
  tip.style.top = `${Math.max(pad, top)}px`;
}

function hideTooltip() {
  $('rich-tooltip')?.classList.add('hidden');
}

function extractKeywords(text, edition = 'base') {
  const found = [];
  if (edition === 'foil') found.push('Laminada');
  else if (edition === 'holo') found.push('Holográfica');
  else if (edition === 'polychrome') found.push('Prismática');
  else if (edition === 'runic') found.push('Rúnica');
  for (const kw of Object.keys(KEYWORD_GLOSSARY)) {
    if (text && text.includes(kw) && !found.includes(kw)) found.push(kw);
  }
  return found.slice(0, 3);
}

// ========== FORMATAÇÃO & RENDER DE CARTAS 3D ==========
function formatCardDesc(card, combat = null, targetEnemy = null) {
  let desc = card.desc || '';
  const comboEff = (card.effects || []).find((e) => e.comboScale);
  const comboScale = comboEff ? comboEff.comboScale : 0;
  const ed = EDITION_META[card.edition || 'base'] || EDITION_META.base;

  desc = desc.replace(/\{dmg:(\d+)(?::([a-z]+))?(?::(\d+))?\}/g, (_, n, elOverride, brkBonus) => {
    const base = Number(n);
    if (!combat) {
      const staticVal = Math.floor((base + (ed.flatBonus || 0)) * (ed.mult || 1));
      const cls = staticVal > base ? 'val-up' : '';
      return `<strong class="${cls}">${staticVal}</strong>`;
    }
    const el = elOverride || card.element;
    const val = estimateCardDamage(base, el, combat, targetEnemy, {
      breakBonus: Number(brkBonus || 0),
      comboScale,
      includeFirstAttack: card.type === 'attack',
      edition: card.edition || 'base',
    });
    const cls = val > base ? 'val-up' : val < base ? 'val-down' : '';
    return `<strong class="${cls}">${val}</strong>`;
  });

  desc = desc.replace(/\{blkDmg:([\d.]+)(?::(\d+))?\}/g, (_, multStr, preBlkStr) => {
    const mult = Number(multStr);
    const preBlk = Number(preBlkStr || 0);
    if (!combat) return `<strong>Escudo</strong>`;
    const raw = Math.round((combat.player.block + preBlk) * mult);
    const val = estimateCardDamage(raw, card.element || 'slash', combat, targetEnemy, {
      includeFirstAttack: card.type === 'attack',
      edition: card.edition || 'base',
    });
    const cls = val > 0 ? 'val-up' : '';
    return `<strong class="${cls}">${val}</strong>`;
  });

  desc = desc.replace(/\{blk:(\d+)\}/g, (_, n) => {
    const base = Number(n);
    const total = blockWithEdition(base, card.type, card.edition);
    const cls = total > base ? 'val-up' : '';
    return `<strong class="${cls}">${total}</strong>`;
  });
  return desc;
}

function renderCardEl(card, opts = {}) {
  const {
    playable = false,
    combat = null,
    targetEnemy = null,
    onClick = null,
    fanStyle = null,
    compact = false,
    hotkey = null,
    dealAnim = false,
    inHand = false,
  } = opts;

  const elMeta = ELEMENT_META[card.element] || ELEMENT_META.none;
  const rarMeta = RARITY_META[card.rarity] || RARITY_META.common;
  const ed = EDITION_META[card.edition || 'base'] || EDITION_META.base;

  const div = document.createElement('div');
  div.className = `card rarity-${card.rarity} type-${card.type} el-${card.element} edition-${ed.id} ${playable ? 'playable' : ''} ${compact ? 'compact' : ''} ${dealAnim ? 'deal-in' : ''}`;
  div.style.setProperty('--el-color', elMeta.color);
  div.style.setProperty('--rar-color', rarMeta.color);
  div.dataset.uid = card.uid || card.id;
  if (fanStyle) {
    div.style.setProperty('--fan-rot', `${fanStyle.rot}deg`);
    div.style.setProperty('--fan-y', `${fanStyle.y}px`);
  }

  const targetBadge = card.target === 'all' ? 'TODOS' : card.target === 'self' ? 'SI MESMO' : 'ALVO';
  const typeLabel = card.type === 'attack' ? 'ATAQUE' : card.type === 'skill' ? 'HABILIDADE' : card.type === 'status' ? 'MALDIÇÃO' : 'PODER';
  const tags = [rarMeta.label];
  if (card.exhaust) tags.push('Esgota');
  else if (card.type === 'power') tags.push('Poder');

  const artUrl = getCardArtUrl(card.art || 'slash_basic', card.element || 'none');

  div.innerHTML = `
    <div class="card-holo-layer"></div>
    <div class="card-glare"></div>
    <div class="card-cost ${card.cost === 0 ? 'zero' : ''}">${card.cost}</div>
    ${ed.id !== 'base' ? `<div class="card-edition-tag" style="--ed-col:${ed.color}">${ed.label}</div>` : ''}
    <div class="card-element-badge" data-tip-title="Elemento: ${elMeta.label}" data-tip="Acertar fraquezas de ${elMeta.label} aplica ×1.25 de dano e quebra Postura!">${uiIcon(elMeta.icon)}</div>
    <div class="card-art"><img class="card-art-img" src="${artUrl}" alt="" draggable="false" /></div>
    <div class="card-title-ribbon"><div class="card-title ${card.upgraded ? 'upgraded' : ''}">${card.name}</div></div>
    <div class="card-type-line">${typeLabel} • ${targetBadge}</div>
    <div class="card-desc"><span class="card-desc-text">${formatCardDesc(card, combat, targetEnemy)}</span></div>
    <div class="card-rar-dot">${tags.join(' • ')}</div>
    ${hotkey !== null ? `<span class="card-hotkey">${hotkey}</span>` : ''}
  `;

  // Física 3D com molas + reflexo especular/holográfico estilo Balatro!
  attachCardPhysics(div, { inHand });

  const kws = extractKeywords(
    `${card.desc} ${card.exhaust ? 'Esgota' : ''} ${card.type === 'power' ? 'Poder' : ''}`,
    ed.id
  );
  if (kws.length > 0 && !inHand) {
    div.dataset.tipTitle = `${card.name}${ed.label ? ` [${ed.label}]` : ''}`;
    div.dataset.tip = formatCardDesc(card, combat, targetEnemy).replace(/<[^>]+>/g, '');
    div.dataset.tipKws = kws.join('|');
  }

  if (inHand && combat) {
    div.addEventListener('mouseenter', () => {
      if (state.dragging) return;
      sound.play('hover');
      state.hoveredCard = card;
      applyHoverPreview(card, null, div);
      if (kws.length > 0) {
        const rect = div.getBoundingClientRect();
        showTooltip(
          { clientX: rect.left + rect.width + 10, clientY: rect.top },
          `${card.name}${ed.label ? ` [${ed.label}]` : ''}`,
          '',
          kws
        );
      }
    });
    div.addEventListener('mouseleave', () => {
      if (state.dragging) return;
      if (state.hoveredCard?.uid === card.uid) {
        state.hoveredCard = null;
        clearHoverPreview();
      }
      hideTooltip();
    });

    // Pointer Drag-to-Target + Click-to-Play
    div.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !canAct()) return;
      if (card.cost > combat.player.energy) {
        sound.play('error');
        spawnFloatingText($('energy-orb'), 'SEM MANA!', 'warn');
        return;
      }
      e.preventDefault();
      hideTooltip();
      const startX = e.clientX;
      const startY = e.clientY;
      let dragged = false;

      const onMove = (me) => {
        const dist = Math.hypot(me.clientX - startX, me.clientY - startY);
        if (!dragged && dist > 12) {
          dragged = true;
          state.dragging = { card, el: div };
          div.classList.add('dragging');
        }
        if (dragged) {
          const cardRect = div.getBoundingClientRect();
          const x0 = cardRect.left + cardRect.width / 2;
          const y0 = cardRect.top + 16;
          const under = document.elementFromPoint(me.clientX, me.clientY)?.closest('.enemy-unit:not(.is-dead)');
          const hoveredUid = under?.dataset.uid || null;

          document.querySelectorAll('.enemy-unit.drop-target').forEach((n) => n.classList.remove('drop-target'));
          if (under && card.target === 'enemy') under.classList.add('drop-target');

          const targetEnemyObj = hoveredUid
            ? combat.enemies.find((en) => en.uid === hoveredUid && en.hp > 0)
            : combat.enemies[combat.selectedEnemyIndex];

          const impact = previewCardImpact(combat, card, targetEnemyObj);
          const firstTarget = impact.targets[0];
          const arrowMode = firstTarget?.willKill ? 'kill' : firstTarget?.willBreak ? 'break' : 'normal';

          let x1 = me.clientX;
          let y1 = me.clientY;
          if (under && card.target === 'enemy') {
            const er = under.querySelector('.enemy-sprite-wrap')?.getBoundingClientRect();
            if (er) {
              x1 = er.left + er.width / 2;
              y1 = er.top + er.height * 0.45;
            }
          }

          canvasFx.setAimArrow({ x0, y0, x1, y1, mode: arrowMode });
          applyHoverPreview(card, hoveredUid, null);
        }
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        div.classList.remove('dragging');
        document.querySelectorAll('.enemy-unit.drop-target').forEach((n) => n.classList.remove('drop-target'));
        state.dragging = null;
        canvasFx.setAimArrow(null);
        clearHoverPreview();
      };

      const onCancel = () => cleanup();

      const onUp = (ue) => {
        const wasDragged = dragged;
        const under = document.elementFromPoint(ue.clientX, ue.clientY)?.closest('.enemy-unit:not(.is-dead)');
        const footerRect = document.querySelector('.battle-footer')?.getBoundingClientRect();
        const releasedInArena = footerRect ? ue.clientY < footerRect.top + 18 : true;
        const originRect = div.getBoundingClientRect();
        cleanup();

        if (!wasDragged) {
          handlePlayCard(card, null, originRect);
          return;
        }
        if (card.target === 'enemy') {
          if (under?.dataset.uid) {
            const idx = combat.enemies.findIndex((en) => en.uid === under.dataset.uid);
            if (idx !== -1) combat.selectedEnemyIndex = idx;
            handlePlayCard(card, under.dataset.uid, originRect);
          } else if (releasedInArena) {
            handlePlayCard(card, null, originRect);
          }
        } else if (releasedInArena) {
          handlePlayCard(card, null, originRect);
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    });
  } else if (onClick) {
    div.addEventListener('mouseenter', () => sound.play('hover'));
    div.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick(card, div);
    });
  }
  return div;
}

// ========== BALATRO EQUAÇÃO DE DANO AO VIVO ==========
function showEquationPreview(breakdown) {
  const eq = $('score-equation');
  if (!eq || !breakdown) return;
  clearTimeout(state.eqHideTimer);
  eq.classList.remove('hidden');
  $('eq-base-val').textContent = breakdown.base;
  $('eq-mult-val').textContent = `${breakdown.mult.toFixed(2).replace(/\.00$/, '')}`;
  $('eq-total-val').textContent = breakdown.total;
  $('eq-mult-box').classList.toggle('on-fire', breakdown.mult >= 1.5 || breakdown.total >= 24);
  $('eq-steps').innerHTML = breakdown.steps
    .map((s) => {
      const txt = s.kind === 'base' ? `${s.label} ${s.value}` : s.kind === 'add' ? `+${s.value} ${s.label}` : `×${s.value} ${s.label}`;
      return `<span class="eq-step-pill" style="--st-col:${s.color || '#7dd3fc'}">${txt}</span>`;
    })
    .join('');
}

function hideEquationSoon(delayMs = 950) {
  clearTimeout(state.eqHideTimer);
  state.eqHideTimer = setTimeout(() => {
    if (!state.hoveredCard && !state.busy) {
      $('score-equation')?.classList.add('hidden');
    }
  }, delayMs);
}

function bounceRelic(relicId, tagText) {
  const el = document.querySelector(`#hud-relics .relic-medallion[data-relic-id="${relicId}"]`);
  if (!el) return;
  el.classList.remove('proc');
  void el.offsetWidth;
  el.classList.add('proc');
  if (tagText) {
    const tag = document.createElement('div');
    tag.className = 'relic-proc-tag';
    tag.textContent = tagText;
    el.appendChild(tag);
    setTimeout(() => tag.remove(), 960);
  }
}

async function animateBalatroBreakdown(breakdown) {
  if (!breakdown || !breakdown.steps?.length) return;
  const eq = $('score-equation');
  clearTimeout(state.eqHideTimer);
  eq.classList.remove('hidden');

  const stepsWrap = $('eq-steps');
  stepsWrap.innerHTML = '';
  let runningBase = 0;
  let runningMult = 1;
  let chipStep = 0;
  let multStep = 0;

  const bump = (id) => {
    const box = $(id);
    if (!box) return;
    box.classList.remove('bump');
    void box.offsetWidth;
    box.classList.add('bump');
    setTimeout(() => box.classList.remove('bump'), 150);
  };

  // Mostra etapas ritmadas estilo Balatro apenas quando há modificadores relevantes (>1 etapa)
  const animateSteps = breakdown.steps.length > 1;
  for (const s of breakdown.steps) {
    if (s.kind === 'base') {
      runningBase = s.value;
      if (animateSteps) sound.playChipTick(chipStep++);
      bump('eq-base-box');
    } else if (s.kind === 'add') {
      runningBase += s.value;
      sound.playChipTick(chipStep++);
      bump('eq-base-box');
      if (s.relicId) bounceRelic(s.relicId, `+${s.value}`);
    } else if (s.kind === 'mult') {
      runningMult = Number((runningMult * s.value).toFixed(2));
      sound.playMultHit(multStep++);
      bump('eq-mult-box');
      if (s.relicId) bounceRelic(s.relicId, `×${s.value}`);
    }

    const curTotal = Math.floor(runningBase * runningMult);
    $('eq-base-val').textContent = runningBase;
    $('eq-mult-val').textContent = `${runningMult.toFixed(2).replace(/\.00$/, '')}`;
    $('eq-total-val').textContent = curTotal;
    $('eq-mult-box').classList.toggle('on-fire', runningMult >= 1.5 || curTotal >= 24);

    const pill = document.createElement('span');
    pill.className = 'eq-step-pill';
    pill.style.setProperty('--st-col', s.color || '#7dd3fc');
    pill.textContent = s.kind === 'base' ? `${s.label} ${s.value}` : s.kind === 'add' ? `+${s.value} ${s.label}` : `×${s.value} ${s.label}`;
    stepsWrap.appendChild(pill);

    if (animateSteps) await sleep(88);
  }

  bump('eq-total-box');
  if (breakdown.total >= 24 || breakdown.mult >= 1.5) {
    balatroShader.pulseHeat(breakdown.total >= 45 ? 0.9 : 0.45);
  }
}

function spawnFlyingCardGhost(card, originRect) {
  if (!originRect) return;
  const ghost = renderCardEl(card, { compact: true, playable: true });
  ghost.classList.add('flying-card-ghost');
  ghost.style.left = `${originRect.left}px`;
  ghost.style.top = `${originRect.top}px`;
  document.body.appendChild(ghost);
  void ghost.offsetWidth;
  const tx = window.innerWidth * 0.5 - originRect.left - originRect.width / 2;
  const ty = window.innerHeight * 0.36 - originRect.top - originRect.height / 2;
  ghost.style.transform = `translate(${tx}px, ${ty}px) scale(0.75) rotate(${(Math.random() - 0.5) * 28}deg)`;
  ghost.style.opacity = '0';
  setTimeout(() => ghost.remove(), 300);
}

// ========== HOVER TACTICAL PREVIEW ==========
function clearHoverPreview() {
  canvasFx.setAimArrow(null);
  if (!state.busy) $('score-equation')?.classList.add('hidden');
  document.querySelectorAll('.enemy-preview-tag').forEach((el) => el.classList.add('hidden'));
  document.querySelectorAll('.hp-preview-slice').forEach((el) => {
    el.style.width = '0%';
    el.style.left = '0%';
  });
  document.querySelectorAll('.weak-badge.match-glow').forEach((el) => el.classList.remove('match-glow'));
  document.querySelectorAll('.posture-pip.will-drop').forEach((el) => el.classList.remove('will-drop'));
}

function applyHoverPreview(card, overrideTargetUid = null, cardElForArrow = null) {
  clearHoverPreview();
  const c = state.combat;
  if (!c || !card || c.phase !== 'player' || card.cost > c.player.energy) return;

  const targetObj = overrideTargetUid
    ? c.enemies.find((e) => e.uid === overrideTargetUid && e.hp > 0)
    : c.enemies[c.selectedEnemyIndex]?.hp > 0
      ? c.enemies[c.selectedEnemyIndex]
      : c.enemies.find((e) => e.hp > 0);

  const impact = previewCardImpact(c, card, targetObj);

  // Preview da equação Balatro para cartas de ataque!
  const dmgEff = (card.effects || []).find((ef) => ef.kind === 'damage' || ef.kind === 'damageFromBlock');
  if (dmgEff && targetObj) {
    const raw =
      dmgEff.kind === 'damageFromBlock'
        ? Math.round((c.player.block + ((card.effects.find((x) => x.kind === 'block')?.amount) || 0)) * (dmgEff.multiplier || 1))
        : dmgEff.amount;
    const brk = computeDamageBreakdown(raw, dmgEff.element || card.element, c, targetObj, {
      breakBonus: dmgEff.breakBonus || 0,
      comboScale: dmgEff.comboScale || 0,
      includeFirstAttack: card.type === 'attack',
      edition: card.edition || 'base',
    });
    showEquationPreview(brk);
  }

  // Seta Bézier suave no hover para cartas de alvo único
  if (cardElForArrow && card.target === 'enemy' && targetObj) {
    const cr = cardElForArrow.getBoundingClientRect();
    const er = document.getElementById(`enemy-anchor-${targetObj.uid}`)?.getBoundingClientRect();
    if (er) {
      const tInfo = impact.targets.find((t) => t.uid === targetObj.uid);
      canvasFx.setAimArrow({
        x0: cr.left + cr.width / 2,
        y0: cr.top + 8,
        x1: er.left + er.width / 2,
        y1: er.top + er.height * 0.45,
        mode: tInfo?.willKill ? 'kill' : tInfo?.willBreak ? 'break' : 'normal',
      });
    }
  }

  for (const t of impact.targets) {
    const enemy = c.enemies.find((e) => e.uid === t.uid);
    const box = document.querySelector(`.enemy-unit[data-uid="${t.uid}"]`);
    if (!enemy || !box || enemy.hp <= 0) continue;

    if (t.hpDamage > 0) {
      const slice = box.querySelector('.hp-preview-slice');
      if (slice) {
        const curPct = (enemy.hp / enemy.maxHp) * 100;
        const afterPct = (Math.max(0, enemy.hp - t.hpDamage) / enemy.maxHp) * 100;
        slice.style.left = `${afterPct}%`;
        slice.style.width = `${Math.max(0, curPct - afterPct)}%`;
      }
    }

    const tag = box.querySelector('.enemy-preview-tag');
    if (tag && (t.totalDamage > 0 || t.willBreak || t.postureDrop > 0)) {
      tag.classList.remove('hidden', 'will-break', 'will-kill');
      if (t.willKill) {
        tag.classList.add('will-kill');
        tag.textContent = `LETAL (-${t.totalDamage})`;
      } else if (t.willBreak) {
        tag.classList.add('will-break');
        tag.textContent = t.totalDamage > 0 ? `BREAK! (-${t.totalDamage})` : 'BREAK!';
      } else if (t.isWeak) {
        tag.textContent = `-${t.totalDamage} ×1.25`;
      } else if (t.totalDamage > 0) {
        tag.textContent = `-${t.totalDamage}`;
      } else {
        tag.textContent = `-${t.postureDrop} POSTURA`;
      }
    }

    const cardElements = new Set([card.element, ...(card.effects || []).map((ef) => ef.element)].filter(Boolean));
    box.querySelectorAll('.weak-badge').forEach((wb) => {
      if (cardElements.has(wb.dataset.el)) wb.classList.add('match-glow');
    });

    if (t.postureDrop > 0 && !enemy.broken) {
      const pips = Array.from(box.querySelectorAll('.posture-pip.filled'));
      pips.slice(Math.max(0, pips.length - t.postureDrop)).forEach((p) => p.classList.add('will-drop'));
    }
  }
}

// ========== CHROME ESTÁTICO & ÁUDIO ==========
function renderStaticChromeIcons() {
  $('btn-start-run').innerHTML = `${uiIcon('slash')} <span>NOVA JORNADA (MAPA DA TORRE)</span>`;
  $('btn-open-modules-title').innerHTML = `${uiIcon('modules')} <span>MÓDULOS &amp; PULAR FASE</span>`;
  $('btn-home').innerHTML = uiIcon('home');
  $('btn-map-home').innerHTML = uiIcon('home');
  $('btn-open-map').innerHTML = `${uiIcon('map')} <span>MAPA</span>`;
  $('btn-toggle-log').innerHTML = uiIcon('log');
  $('btn-open-modules').innerHTML = uiIcon('modules');
  $('btn-map-modules').innerHTML = uiIcon('modules');
  $('draw-pile-ico').innerHTML = uiIcon('draw');
  $('discard-pile-ico').innerHTML = uiIcon('discard');
  $('exhaust-pile-ico').innerHTML = uiIcon('exhaust');
  $('btn-limit-ico').innerHTML = uiIcon('limit');
  syncAudioButtons();
  syncSpeedButton();
}

function syncAudioButtons() {
  const mIco = sound.muted ? uiIcon('sound_off') : uiIcon('sound_on');
  [$('btn-mute'), $('btn-mute-title'), $('btn-map-mute')].forEach((b) => { if (b) b.innerHTML = mIco; });
  const musIco = sound.musicEnabled ? uiIcon('music_on') : uiIcon('music_off');
  [$('btn-music'), $('btn-music-title'), $('btn-map-music')].forEach((b) => {
    if (!b) return;
    b.innerHTML = musIco;
    b.classList.toggle('active-toggle', sound.musicEnabled && !sound.muted);
  });
}

function syncSpeedButton() {
  const btn = $('btn-speed');
  if (!btn) return;
  btn.innerHTML = `${uiIcon('speed')} ${state.fastMode ? '2×' : '1×'}`;
  btn.classList.toggle('active-toggle', state.fastMode);
}

// ========== TELA TÍTULO ==========
function renderTitle() {
  const grid = $('hero-select-grid');
  grid.innerHTML = '';

  HEROES.forEach((h) => {
    const selected = state.selectedHeroId === h.id;
    const card = document.createElement('div');
    card.className = `hero-card ${selected ? 'selected' : ''}`;
    card.style.setProperty('--hero-accent', h.accent);
    const relic = RELIC_MAP[h.starterRelic];
    card.innerHTML = `
      ${selected ? '<span class="hero-selected-tag">ATIVO</span>' : ''}
      <div class="hero-card-art"><img src="${h.sprite}" alt="${h.name}" /></div>
      <div class="hero-card-info">
        <div class="hero-card-head">
          <span class="hero-card-name">${h.name}</span>
          <span class="hero-archetype">${h.archetype}</span>
        </div>
        <div class="hero-card-title">${h.title}</div>
        <p class="hero-card-tagline">${h.tagline}</p>
        <div class="hero-card-meta">
          <span>${uiIcon('heart')} ${h.maxHp} HP</span>
          <span>${uiIcon('mana')} ${h.maxEnergy} Mana</span>
        </div>
        <div class="hero-card-relic" data-tip-title="${relic?.name || ''}" data-tip="${relic?.desc || ''}">${relic ? `${uiIcon(relic.icon)} ${relic.name}` : ''}</div>
        <div class="hero-card-ult" data-tip-title="${h.limitName}" data-tip="${h.limitDesc}">${uiIcon('limit')} ${h.limitName}</div>
      </div>
    `;
    attachCardPhysics(card);
    card.addEventListener('click', () => {
      sound.play('cardSnap');
      state.selectedHeroId = h.id;
      renderTitle();
    });
    grid.appendChild(card);
  });

  $('difficulty-row').innerHTML = DIFFICULTIES.map(
    (d) => `<button class="diff-btn ${d.id === state.difficulty ? 'on' : ''}" data-diff="${d.id}" aria-pressed="${d.id === state.difficulty}">${d.name}</button>`
  ).join('') + `<span class="diff-desc">${DIFFICULTY_MAP[state.difficulty].desc}</span>`;
  $('difficulty-row').querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => {
      sound.play('click');
      state.difficulty = b.dataset.diff;
      saveSettings({ difficulty: state.difficulty });
      renderTitle();
    })
  );

  const saved = loadSavedRun();
  const btnCont = $('btn-continue-run');
  if (saved) {
    const h = HERO_MAP[saved.heroId] || HERO_MAP.swordsman;
    btnCont.classList.remove('hidden');
    btnCont.innerHTML = `${uiIcon('map')} <span>CONTINUAR (ATO ${saved.act || 1} • ANDAR ${saved.floor} • ${h.name})</span>`;
  } else {
    btnCont.classList.add('hidden');
  }

  const s = loadStats();
  $('title-stats').innerHTML = `
    <span>${uiIcon('trophy')} Recorde: <strong>Andar ${s.bestFloor}</strong></span>
    <span>${uiIcon('crown')} Vitórias: <strong>${s.prototypeClears}×</strong></span>
    <span>${uiIcon('posture')} BREAKs: <strong>${s.totalBreaks}</strong></span>
    <span>${uiIcon('skull')} Abates: <strong>${s.totalKills}</strong></span>
  `;
}

// ========== MAPA RAMIFICADO SLAY THE SPIRE ==========
function ensureActMap() {
  if (!state.run.mapState || state.run.mapState.act !== (state.run.act || 1)) {
    state.run.mapState = generateActMap(state.run.act || 1, state.run.mapSeed || 1337);
  }
  return state.run.mapState;
}

function renderRelicShelf(containerEl) {
  if (!containerEl || !state.run) return;
  containerEl.innerHTML = state.run.relics
    .map((id) => RELIC_MAP[id])
    .filter(Boolean)
    .map(
      (r) =>
        `<div class="relic-medallion" data-relic-id="${r.id}" data-tip-title="${r.name}" data-tip="${r.desc}">${uiIcon(r.icon)}</div>`
    )
    .join('');
}

function renderPotionBelt(containerEl, usableInCombat = false) {
  if (!containerEl || !state.run) return;
  containerEl.innerHTML = '';
  const maxPots = state.run.maxPotions || 3;
  for (let i = 0; i < maxPots; i++) {
    const pid = (state.run.potions || [])[i];
    const pot = pid ? POTION_MAP[pid] : null;
    const btn = document.createElement('button');
    btn.className = `potion-slot ${pot ? 'filled' : ''}`;
    if (pot) {
      btn.style.setProperty('--pot-col', pot.color);
      btn.innerHTML = uiIcon(pot.icon);
      btn.disabled = !usableInCombat || !canAct();
      btn.dataset.tipTitle = pot.name;
      btn.dataset.tip = usableInCombat ? `${pot.desc} (Clique para usar sem gastar Mana)` : pot.desc;
      if (usableInCombat) btn.addEventListener('click', () => handleUsePotion(i));
    } else {
      btn.innerHTML = '·';
      btn.disabled = true;
      btn.dataset.tipTitle = 'Slot de Poção Vazio';
      btn.dataset.tip = 'Consiga poções em batalhas, baús ou no Mercador.';
    }
    containerEl.appendChild(btn);
  }
}

function openMapScreen(inspectOnly = false) {
  if (!state.run) return;
  state.mapInspectOnly = inspectOnly;
  const map = ensureActMap();
  const hero = HERO_MAP[state.run.heroId] || HERO_MAP.swordsman;
  balatroShader.setTheme(map.biome);

  $('map-hero-pill').innerHTML = `${hero.name} <small>${hero.title}</small>`;
  $('map-hp-chip').innerHTML = `${uiIcon('heart')} ${state.run.hp}/${state.run.maxHp}`;
  $('map-gold-chip').innerHTML = `${uiIcon('gold')} ${state.run.gold}`;
  $('map-act-title').textContent = map.name.toUpperCase();
  $('map-floor-badge').textContent = `ANDAR ${state.run.floor}`;
  $('btn-map-deck').innerHTML = `${uiIcon('deck')} ${state.run.deck.length}`;
  $('btn-map-back-battle').classList.toggle('hidden', !inspectOnly);
  renderPotionBelt($('map-potions'), false);
  renderRelicShelf($('map-relic-shelf'));

  // Legenda & Resumo
  $('map-legend').innerHTML = Object.entries(NODE_META)
    .map(
      ([, m]) =>
        `<div class="legend-row"><span class="legend-dot" style="--leg-col:${m.color}">${uiIcon(m.icon)}</span><span>${m.label}</span></div>`
    )
    .join('');
  $('map-run-summary').innerHTML = `
    <div><strong>Ato ${map.act}</strong><span>Região</span></div>
    <div><strong>${state.run.deck.length}</strong><span>Cartas</span></div>
    <div><strong>${state.run.relics.length}</strong><span>Relíquias</span></div>
    <div><strong>${state.run.bestSingleHit || 0}</strong><span>Maior Golpe</span></div>
  `;

  // Renderiza grafo ramificado (y=0 na base -> Boss no topo)
  const svg = $('map-edges-svg');
  const layer = $('map-nodes-layer');
  svg.innerHTML = '';
  layer.innerHTML = '';

  const W = 760;
  const H = 560;
  const nodePos = (node) => {
    if (node.type === 'boss') return { px: W * 0.5, py: 54 };
    const padX = 82;
    const padTop = 128;
    const padBot = 46;
    const colW = (W - padX * 2) / (map.cols - 1);
    const rowH = (H - padTop - padBot) / (map.rows - 1);
    const px = padX + (node.x + (node.jx || 0)) * colW;
    const py = H - padBot - (node.y + (node.jy || 0)) * rowH;
    return { px, py };
  };

  const reachableSet = new Set(inspectOnly ? [] : getReachableNodeIds(map));
  const visitedSet = new Set(map.visitedIds || []);

  // Arestas SVG curvas
  for (let y = 0; y < map.rows; y++) {
    for (let x = 0; x < map.cols; x++) {
      const node = map.grid[y][x];
      if (!node.active) continue;
      const p1 = nodePos(node);
      for (const nx of node.edges) {
        const target = y === map.rows - 1 ? map.bossNode : map.grid[y + 1][nx];
        if (!target) continue;
        const p2 = nodePos(target);
        const mx = (p1.px + p2.px) * 0.5 + (nx - x) * 14;
        const my = (p1.py + p2.py) * 0.5;
        const isVis = visitedSet.has(node.id) && visitedSet.has(target.id);
        const isReach = node.id === map.currentNodeId && reachableSet.has(target.id);
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', `M ${p1.px.toFixed(1)} ${p1.py.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${p2.px.toFixed(1)} ${p2.py.toFixed(1)}`);
        path.setAttribute('class', `map-edge ${isVis ? 'visited' : isReach ? 'reachable' : ''}`);
        svg.appendChild(path);
      }
    }
  }

  // Nós clicáveis
  const allNodes = [];
  for (const row of map.grid) {
    for (const n of row) if (n.active) allNodes.push(n);
  }
  allNodes.push(map.bossNode);

  for (const node of allNodes) {
    const pos = nodePos(node);
    const meta = NODE_META[node.type] || NODE_META.combat;
    const isVis = visitedSet.has(node.id);
    const isCur = map.currentNodeId === node.id;
    const isReach = reachableSet.has(node.id);
    const btn = document.createElement('button');
    btn.className = `map-node type-${node.type} ${isVis ? 'visited' : ''} ${isCur ? 'current-pos' : ''} ${isReach ? 'reachable' : !isVis ? 'dimmed' : ''}`;
    btn.style.left = `${(pos.px / W) * 100}%`;
    btn.style.top = `${(pos.py / H) * 100}%`;
    btn.innerHTML = uiIcon(meta.icon);
    btn.dataset.tipTitle = node.type === 'boss' ? `Chefe: ${node.bossName}` : `${meta.label} (Linha ${node.y + 1})`;
    btn.dataset.tip = isReach ? `${meta.desc} — Clique para entrar!` : meta.desc;

    if (isReach && !inspectOnly) {
      btn.addEventListener('mouseenter', () => sound.play('hover'));
      btn.addEventListener('click', () => enterMapNode(node));
    }
    layer.appendChild(btn);
  }

  showScreen('map-screen');
}

function enterMapNode(node) {
  const map = ensureActMap();
  sound.play('mapStep');
  map.currentNodeId = node.id;
  if (!map.visitedIds.includes(node.id)) map.visitedIds.push(node.id);
  state.run.floor += 1;
  state.run.pendingNodeId = node.id; // sair no meio da sala volta para ela, em vez de pulá-la
  state.directStageMode = false;
  recordFloorReached(state.run.floor);
  saveActiveRun(state.run);
  launchNode(map, node);
}

function completeNode() {
  if (!state.run) return;
  state.run.pendingNodeId = null;
  saveActiveRun(state.run);
}

function backToMap() {
  completeNode();
  openMapScreen(false);
}

function launchNode(map, node) {
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') {
    const stage = buildStageFromMapNode(map, node, state.run.floor);
    startStageBattle(stage);
  } else if (node.type === 'rest') {
    openCampModal(backToMap);
  } else if (node.type === 'shop') {
    openShopModal(backToMap);
  } else if (node.type === 'treasure') {
    openTreasureModal(backToMap);
  } else if (node.type === 'event') {
    openShrineModal(backToMap);
  }
}

// ========== INICIAR / CONTINUAR RUN ==========
function startNewRun(startFloor = 0, directBattle = false) {
  sound.play('cardSnap');
  const s = loadStats();
  saveStats({ runs: s.runs + 1 });
  state.run = createRun(state.selectedHeroId, startFloor, state.difficulty);
  state.run.mapState = generateActMap(1, state.run.mapSeed);
  state.directStageMode = directBattle;
  saveActiveRun(state.run);
  closeModal('modules-modal');
  closeModal('end-modal');
  if (directBattle) {
    enterDirectFloor(startFloor);
  } else {
    openMapScreen(false);
  }
}

function resumeSavedRun() {
  const saved = loadSavedRun();
  if (!saved) return;
  sound.play('mapStep');
  const uidCounter = { n: saved.uidN || 100 };
  const deck = saved.deck
    .filter((d) => CARD_MAP[d.id])
    .map((d) => instantiateCard(d.id, Boolean(d.upgraded), uidCounter, d.edition || 'base'));
  state.selectedHeroId = saved.heroId;
  state.run = {
    ...createRun(saved.heroId, saved.floor),
    ...saved,
    deck,
    uidCounter,
  };
  state.directStageMode = false;
  openMapScreen(false);
  const pending = getNodeById(state.run.mapState, state.run.pendingNodeId);
  if (pending) launchNode(state.run.mapState, pending);
}

function enterDirectFloor(floor) {
  state.run.pendingNodeId = null;
  state.directStageMode = true;
  state.run.floor = floor;
  saveActiveRun(state.run);
  recordFloorReached(floor);
  const stage = resolveStage(floor, state.customStages);
  startStageBattle(stage);
}

function startStageBattle(stage) {
  state.combatStartBreaks = state.run.breaks;
  state.combatStartKills = state.run.kills;
  state.combat = startCombat(state.run, stage, state.customStages);
  state.busy = false;
  state.enemyPhase = false;
  state.actionQueue = [];
  state.hoveredCard = null;
  state.lastHandUids = new Set();
  $('hand-container').innerHTML = '';
  showScreen('battle-screen');
  initBattleUnits();
  renderBattle();
  showIntroBanner(state.combat.stage);
  $('tutorial-panel').classList.toggle('hidden', Boolean(loadSettings().tutorialDone));
  sound.play('cardDraw');

  setTimeout(() => {
    const first = state.combat?.enemies[0];
    if (first && first.quotes?.length) {
      const anchor = document.getElementById(`enemy-anchor-${first.uid}`);
      const q = first.quotes[Math.floor(Math.random() * first.quotes.length)];
      spawnSpeechBubble(anchor, q, first.tier === 'boss' ? 'phase2' : 'normal');
    }
  }, 460);
}

function showIntroBanner(stage) {
  const b = $('stage-intro-banner');
  const badge =
    stage.type === 'boss' ? 'CHEFE' : stage.type === 'elite' ? 'ELITE' : stage.endless ? 'INFINITO' : `ANDAR ${stage.floor}`;
  b.innerHTML = `<span class="intro-badge">${badge}</span> <strong>${stage.name}</strong> — ${stage.intro || ''}`;
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
  clearTimeout(state.introTimer);
  state.introTimer = setTimeout(() => b.classList.remove('show'), 3200);
}

// ========== DOM PERSISTENTE DE COMBATENTES (ZERO FLICKER!) ==========
function initBattleUnits() {
  const c = state.combat;
  if (!c) return;
  const { hero, stage } = c;
  const biome = BIOMES[stage.biome] || BIOMES.forest;

  balatroShader.setTheme(stage.biome);
  $('arena-bg').style.backgroundImage = `url('${biome.bg}')`;
  $('arena-tint').style.background = `radial-gradient(circle at 50% 45%, transparent 25%, rgba(5,7,14,0.74) 100%), linear-gradient(180deg, ${biome.tint}, rgba(4,6,12,0.88))`;
  canvasFx.setBiome(biome.particleStyle || 'fireflies');

  const hSprite = $('hero-sprite');
  hSprite.src = hero.sprite;
  hSprite.alt = hero.name;
  $('hero-aura').style.background = `radial-gradient(circle, ${hero.accent}52 0%, transparent 70%)`;
  $('hero-name').textContent = hero.name;
  const hpPct = Math.max(0, Math.min(100, (c.run.hp / c.run.maxHp) * 100));
  $('hero-hp-trail').style.width = `${hpPct}%`;

  const eZone = $('enemies-zone');
  eZone.innerHTML = '';

  c.enemies.forEach((enemy, idx) => {
    const box = document.createElement('div');
    box.className = `enemy-unit tier-${enemy.tier}`;
    if (enemy.tint) box.style.setProperty('--tint', enemy.tint);
    box.dataset.uid = enemy.uid;

    const weakHtml = enemy.weaknesses
      .map((w) => {
        const m = ELEMENT_META[w];
        return `<span class="weak-badge" data-el="${w}" style="--w-col:${m.color}" data-tip-title="Fraqueza: ${m.label}" data-tip="Ataques de ${m.label} aplicam ×1.25 de dano e reduzem -1 Postura!">${uiIcon(m.icon)}</span>`;
      })
      .join('');

    box.innerHTML = `
      <div class="intent-pill" data-role="intent"></div>
      <div class="unit-floor-sigil"></div>
      <div class="sprite-wrap enemy-sprite-wrap" id="enemy-anchor-${enemy.uid}">
        <img class="unit-sprite enemy-sprite" src="${enemy.sprite}" alt="${enemy.name}" />
        <div class="broken-tag hidden" data-role="broken-tag">BREAK!</div>
        <div class="enemy-preview-tag hidden" data-role="preview-tag"></div>
      </div>
      <div class="unit-hud enemy-hud">
        <div class="unit-hud-head">
          <span class="unit-name">${enemy.tier === 'boss' ? uiIcon('crown') : ''}${enemy.name}</span>
        </div>
        <div class="hp-row-wrap">
          <div class="shield-crest hidden" data-role="block"></div>
          <div class="hp-bar spire-hp">
            <div class="hp-trail" data-role="hp-trail" style="width:100%"></div>
            <div class="hp-fill enemy-hp" data-role="hp-fill" style="width:100%"></div>
            <div class="hp-preview-slice"></div>
            <span data-role="hp-text">${enemy.hp}/${enemy.maxHp}</span>
          </div>
        </div>
        <div class="posture-row">
          <div class="weak-list">${weakHtml}</div>
          <div class="posture-pips" data-role="posture"></div>
        </div>
        <div class="status-row">
          ${enemy.trait ? `<span class="trait-chip" data-tip-title="${enemy.trait.name}" data-tip="${enemy.trait.desc}">${uiIcon(enemy.trait.icon)} ${enemy.trait.name}</span>` : ''}
          <span class="status-row" data-role="statuses"></span>
        </div>
      </div>
    `;

    box.addEventListener('click', () => {
      if (!canAct() || enemy.hp <= 0) return;
      sound.play('click');
      c.selectedEnemyIndex = idx;
      renderBattle();
    });
    eZone.appendChild(box);
  });
}

/** O jogador pode agir? (animação de carta não bloqueia; turno inimigo sim) */
function canAct() {
  return Boolean(state.combat) && state.combat.phase === 'player' && !state.enemyPhase;
}

// ========== RENDER CIRÚRGICO DE BATALHA ==========
function renderBattle() {
  if (!state.combat) return;
  renderHud();
  renderUnits();
  renderHand();
}

function renderHud() {
  const c = state.combat;
  const { run, hero, stage } = c;
  const biome = BIOMES[stage.biome] || BIOMES.forest;

  $('hud-hero-pill').innerHTML = `${hero.name} <small>ATO ${run.act || 1}</small>`;
  $('hud-floor').textContent = stage.endless ? `ANDAR ${stage.floor} (∞)` : `ANDAR ${stage.floor}`;
  $('hud-stage-name').textContent = stage.name;
  $('hud-biome').textContent = biome.name;
  $('hud-gold-chip').innerHTML = `${uiIcon('gold')} <span>${run.gold}</span>`;
  $('hud-turn').textContent = c.turn;
  $('btn-open-deck').innerHTML = `${uiIcon('deck')} <span>${run.deck.length}</span>`;

  $('hud-affixes').innerHTML = (stage.affixes || [])
    .map((id) => AFFIXES[id])
    .filter(Boolean)
    .map((a) => `<span class="affix-badge" data-tip-title="Afixo: ${a.name}" data-tip="${a.desc}">${uiIcon(a.icon)} ${a.name}</span>`)
    .join('');

  renderPotionBelt($('hud-potions'), true);
  renderRelicShelf($('hud-relics'));

  $('combat-log-list').innerHTML = c.log
    .slice(-24)
    .reverse()
    .map((line) => {
      const cls = line.includes('BREAK') ? 'log-break' : line.includes('LIMIT') || line.includes('FASE 2') ? 'log-ult' : '';
      return `<div class="log-line ${cls}">${line}</div>`;
    })
    .join('');

}

/** Desenha os combatentes a partir de `view` (foto de um evento) ou do estado atual. */
function renderUnits(view = snapshotCombat(state.combat)) {
  const c = state.combat;
  const { run } = c;
  // Escudo Spire sobre a ponta da barra de HP do Herói
  const blkEl = $('hero-block');
  blkEl.classList.toggle('hidden', view.block <= 0);
  blkEl.classList.toggle('fortified', (view.status.fortify || 0) > 0);
  blkEl.textContent = `${view.block}`;

  const hpPct = Math.max(0, Math.min(100, (view.hp / run.maxHp) * 100));
  $('hero-hp-fill').style.width = `${hpPct}%`;
  $('hero-hp-trail').style.width = `${hpPct}%`;
  $('hero-hp-text').textContent = `${view.hp}/${run.maxHp}`;
  document.getElementById('battle-screen').classList.toggle('low-hp', view.hp > 0 && view.hp <= run.maxHp * 0.25);

  const inc = previewIncomingDamage(c);
  const incPill = $('hero-incoming-pill');
  const incSlice = $('hero-hp-incoming');
  if (inc.totalDamage > 0 && canAct()) {
    incPill.classList.remove('hidden', 'danger', 'safe');
    if (inc.unblockedDamage > 0) {
      incPill.classList.add('danger');
      incPill.innerHTML = `${uiIcon('warn')} -${inc.unblockedDamage} DANO ENTRANDO`;
      const afterPct = (Math.max(0, run.hp - inc.unblockedDamage) / run.maxHp) * 100;
      incSlice.style.left = `${afterPct}%`;
      incSlice.style.width = `${Math.max(0, hpPct - afterPct)}%`;
    } else {
      incPill.classList.add('safe');
      incPill.innerHTML = `${uiIcon('shield')} ${inc.totalDamage} BLOQUEADO`;
      incSlice.style.width = '0%';
    }
  } else {
    incPill.classList.add('hidden');
    incSlice.style.width = '0%';
  }

  const comboEl = $('combo-counter');
  if (c.cardsPlayedThisTurn >= 2 && canAct()) {
    comboEl.classList.remove('hidden');
    comboEl.textContent = `COMBO ×${c.cardsPlayedThisTurn}`;
  } else {
    comboEl.classList.add('hidden');
  }

  const limPct = Math.max(0, Math.min(100, (view.limit / run.maxLimit) * 100));
  $('hero-limit-fill').style.width = `${limPct}%`;
  $('hero-limit-fill').classList.toggle('ready', limPct >= 100);
  $('hero-limit-text').textContent = limPct >= 100 ? 'LIMIT PRONTO! (Q)' : `LIMIT ${Math.floor(limPct)}%`;
  $('hero-statuses').innerHTML = renderStatusChips(view.status);

  // Inimigos
  view.enemies.forEach((ve, idx) => {
    const enemy = { ...c.enemies[idx], ...ve };
    const box = document.querySelector(`.enemy-unit[data-uid="${enemy.uid}"]`);
    if (!box) return;
    const dead = enemy.hp <= 0;
    const selected = idx === c.selectedEnemyIndex && !dead;
    box.classList.toggle('selected', selected);
    box.classList.toggle('is-broken', Boolean(enemy.broken));
    box.classList.toggle('is-dead', dead);

    const intentEl = box.querySelector('[data-role="intent"]');
    const intent = enemy.currentIntent;
    if (!dead && intent) {
      intentEl.classList.remove('hidden', 'attack', 'heavy', 'block', 'buff', 'stunned');
      if (intent.kind === 'stunned') {
        intentEl.classList.add('stunned');
        intentEl.innerHTML = `${uiIcon('posture')} QUEBRADO!`;
        intentEl.dataset.tipTitle = 'Inimigo em BREAK!';
        intentEl.dataset.tip = intent.desc || 'Atordoado neste turno e recebe ×1.5 de dano.';
      } else if (intent.kind === 'attack' || intent.kind === 'heavy') {
        const dmg = estimateEnemyDamage(enemy, intent, view.status);
        const hitsStr = intent.hits > 1 ? `×${intent.hits}` : '';
        intentEl.classList.add(intent.kind === 'heavy' ? 'heavy' : 'attack');
        intentEl.innerHTML = `${uiIcon(intent.kind === 'heavy' ? 'warn' : 'slash')} ${dmg}${hitsStr} <small>${intent.label}</small>`;
        intentEl.dataset.tipTitle = `${intent.label} (${dmg}${hitsStr} de dano)`;
        intentEl.dataset.tip = intent.desc || 'Ataque inimigo neste turno.';
      } else if (intent.kind === 'block' || intent.kind === 'blockAll') {
        intentEl.classList.add('block');
        intentEl.innerHTML = `${uiIcon('shield')} +${intent.value} <small>${intent.label}</small>`;
        intentEl.dataset.tipTitle = intent.label;
        intentEl.dataset.tip = intent.desc || `Ganha +${intent.value} Escudo.`;
      } else {
        intentEl.classList.add('buff');
        intentEl.innerHTML = `${uiIcon('fury')} <small>${intent.label}</small>`;
        intentEl.dataset.tipTitle = intent.label;
        intentEl.dataset.tip = intent.desc || 'Fortalecimento inimigo.';
      }
    } else {
      intentEl.classList.add('hidden');
    }

    box.querySelector('[data-role="broken-tag"]')?.classList.toggle('hidden', !enemy.broken || dead);

    const eBlk = box.querySelector('[data-role="block"]');
    eBlk.classList.toggle('hidden', enemy.block <= 0);
    eBlk.textContent = `${enemy.block}`;

    const eHpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
    box.querySelector('[data-role="hp-fill"]').style.width = `${eHpPct}%`;
    box.querySelector('[data-role="hp-trail"]').style.width = `${eHpPct}%`;
    box.querySelector('[data-role="hp-text"]').textContent = `${enemy.hp}/${enemy.maxHp}`;

    const pipWrap = box.querySelector('[data-role="posture"]');
    pipWrap.dataset.tipTitle = `Postura: ${enemy.posture}/${enemy.maxPosture}`;
    pipWrap.dataset.tip = 'Acerte as fraquezas elementais ao lado para zerar a Postura e causar BREAK!';
    let pipHtml = '';
    for (let p = 0; p < enemy.maxPosture; p++) {
      pipHtml += `<span class="posture-pip ${p < enemy.posture && !enemy.broken ? 'filled' : ''}"></span>`;
    }
    pipWrap.innerHTML = pipHtml;
    box.querySelector('[data-role="statuses"]').innerHTML = renderStatusChips(enemy.status);
  });

}

function renderHand() {
  const c = state.combat;
  const { run, hero } = c;
  const active = canAct();
  // Energia & Pilhas
  $('energy-val').textContent = `${c.player.energy}/${c.player.maxEnergy}`;
  $('energy-orb').classList.toggle('empty', c.player.energy === 0);
  $('draw-count').textContent = c.drawPile.length;
  $('discard-count').textContent = c.discardPile.length;
  $('exhaust-count').textContent = c.exhaustPile.length;
  $('exhaust-pile-btn').classList.toggle('hidden', c.exhaustPile.length === 0);

  const limBtn = $('btn-limit');
  limBtn.disabled = !active || run.limit < run.maxLimit;
  limBtn.classList.toggle('ready', !limBtn.disabled);
  limBtn.dataset.tipTitle = `LIMIT BREAK: ${hero.limitName}`;
  limBtn.dataset.tip = hero.limitDesc;

  const hasPlayableCard = c.hand.some((card) => card.cost <= c.player.energy);
  const endBtn = $('btn-end-turn');
  endBtn.disabled = !active;
  endBtn.classList.toggle('suggest-end', !endBtn.disabled && !hasPlayableCard && limBtn.disabled);

  // Mão em arco sobreposto com física 3D!
  // Cada carta mantém o mesmo elemento enquanto está na mão: sem piscar, sem perder hover.
  const handEl = $('hand-container');
  const hand = state.enemyPhase ? [] : c.hand;
  const byUid = new Map(Array.from(handEl.children).map((el) => [el.dataset.uid, el]));
  const keep = new Set(hand.map((card) => card.uid));
  for (const [uid, el] of byUid) if (!keep.has(uid)) el.remove();
  const selectedEnemy =
    c.enemies[c.selectedEnemyIndex]?.hp > 0 ? c.enemies[c.selectedEnemyIndex] : c.enemies.find((e) => e.hp > 0);
  const n = hand.length;
  handEl.classList.toggle('crowded', n >= 7);
  const nextHandUids = new Set();

  hand.forEach((card, i) => {
    nextHandUids.add(card.uid);
    const isNew = !state.lastHandUids.has(card.uid);
    const mid = (n - 1) / 2;
    const offset = i - mid;
    const rot = offset * (n >= 7 ? 2.4 : 3.1);
    const y = offset * offset * 1.5;
    const playable = active && card.cost <= c.player.energy;
    const targetEnemy = card.target === 'enemy' ? selectedEnemy : null;
    let el = byUid.get(card.uid);
    if (el) {
      el.classList.toggle('playable', playable);
      el.style.setProperty('--fan-rot', `${rot}deg`);
      el.style.setProperty('--fan-y', `${y}px`);
      el.querySelector('.card-desc-text').innerHTML = formatCardDesc(card, c, targetEnemy);
      el.querySelector('.card-hotkey').textContent = i + 1;
      if (handEl.children[i] !== el) handEl.insertBefore(el, handEl.children[i] || null);
      return;
    }
    el = renderCardEl(card, {
      playable,
      combat: c,
      targetEnemy,
      fanStyle: { rot, y },
      hotkey: i < 9 ? i + 1 : null,
      dealAnim: isNew,
      inHand: true,
    });
    if (isNew) el.style.animationDelay = `${i * 35}ms`;
    el.addEventListener('animationend', () => el.classList.remove('deal-in'), { once: true });
    handEl.insertBefore(el, handEl.children[i] || null);
  });
  state.lastHandUids = nextHandUids;
}

function renderStatusChips(status) {
  return Object.entries(status || {})
    .filter(([, v]) => v > 0)
    .map(([k, v]) => {
      const m = STATUS_META[k] || { icon: 'support', label: k, desc: '', pos: false };
      return `<span class="status-chip ${m.pos ? 'pos' : 'neg'}" data-tip-title="${m.label} (${v})" data-tip="${m.desc}">${uiIcon(m.icon)}${v}</span>`;
    })
    .join('');
}

// ========== AÇÕES DE COMBATE COM JUICE BALATRO ==========
/** Executa uma ação de combate; se outra ainda anima, entra na fila em vez de ser perdida. */
async function runAction(action) {
  if (!canAct()) return;
  if (state.busy) {
    if (state.actionQueue.length < 5) state.actionQueue.push(action);
    return;
  }
  const c = state.combat;
  state.busy = true;
  clearHoverPreview();
  hideTooltip();
  try {
    await action(c);
  } finally {
    state.busy = false;
    state.enemyPhase = false;
  }
  if (state.combat !== c) return;
  renderBattle();
  hideEquationSoon(850);

  if (c.phase === 'won' || c.phase === 'lost') {
    state.actionQueue = [];
    await sleep(440);
    if (state.combat !== c) return;
    if (c.phase === 'won') handleVictory();
    else handleDefeat();
    return;
  }
  const next = state.actionQueue.shift();
  if (next) runAction(next);
}

function handlePlayCard(card, explicitEnemyUid = null, originRect = null) {
  if (!canAct()) return;
  runAction(async (c) => {
    if (!c.hand.includes(card)) return;
    if (card.cost > c.player.energy) {
      sound.play('error');
      spawnFloatingText($('energy-orb'), 'SEM MANA!', 'warn');
      return;
    }
    const cardDom = document.querySelector(`#hand-container .card[data-uid="${card.uid}"]`);
    const flyRect = originRect || cardDom?.getBoundingClientRect();
    state.hoveredCard = null;
    const targetEnemy = c.enemies.find((e) => e.uid === explicitEnemyUid && e.hp > 0) || c.enemies[c.selectedEnemyIndex];
    const res = playCard(c, card.uid, targetEnemy?.uid);
    if (!res.ok) return;

    sound.play('cardSnap');
    spawnFlyingCardGhost(card, flyRect);
    renderHand();

    const hAnchor = $('hero-anchor');
    if (card.type === 'attack') {
      hAnchor.classList.remove('lunge');
      void hAnchor.offsetWidth;
      hAnchor.classList.add('lunge');
    } else {
      sound.play(card.fx || 'buff');
      spawnElementFx(hAnchor, card.fx || 'shield');
    }
    await animateEvents(res.events, card.fx || 'slash', false);
  });
}

function handleUsePotion(index) {
  const potionId = state.run?.potions?.[index];
  runAction(async (c) => {
    if (state.run.potions[index] !== potionId) return;
    const res = usePotion(c, index, c.enemies[c.selectedEnemyIndex]?.uid);
    if (!res.ok) return;
    sound.play('potion');
    spawnElementFx($('hero-anchor'), res.potion.fx || 'heal');
    renderHand();
    await animateEvents(res.events, res.potion.fx || 'arcane', false);
  });
}

function handleLimitBreak() {
  if (!state.run || state.run.limit < state.run.maxLimit) return;
  runAction(async (c) => {
    if (state.run.limit < state.run.maxLimit) return;
    balatroShader.pulseHeat(1.0);
    sound.play('ult');
    triggerLimitCutIn(c.hero);
    await sleep(740);
    const res = activateLimitBreak(c);
    if (!res.ok) return;
    triggerShake(true);
    triggerScreenFlash('rgba(255, 255, 255, 0.36)');
    $('arena-stage').classList.add('zoom-punch');
    setTimeout(() => $('arena-stage').classList.remove('zoom-punch'), 360);
    renderHand();
    await animateEvents(res.events, 'ult', false);
  });
}

function handleEndTurn() {
  runAction(async (c) => {
    sound.play('click');
    state.enemyPhase = true;
    renderBattle();
    await sleep(140);
    const res = endPlayerTurn(c);
    await animateEvents(res.events, 'slash', true);
    if (c.phase === 'player') {
      sound.play('cardDraw');
      showTurnBanner();
    }
  });
}

function showTurnBanner() {
  const b = $('turn-banner');
  b.textContent = 'SEU TURNO';
  b.classList.remove('show');
  void b.offsetWidth;
  b.classList.add('show');
}

async function animateEvents(events, defaultFx = 'slash', isEnemyPhase = false) {
  let hitCombo = 0;
  let breakdownShown = false;

  const c = state.combat;
  for (const ev of events) {
    if (state.combat !== c) return; // saiu da batalha no meio da animação
    if (ev.kind === 'enemyAttackStart') {
      const anchor = document.getElementById(`enemy-anchor-${ev.enemyUid}`);
      if (anchor) {
        anchor.classList.remove('enemy-lunge');
        void anchor.offsetWidth;
        anchor.classList.add('enemy-lunge');
      }
      await sleep(ev.heavy ? 240 : 145);
    } else if (ev.kind === 'enemyDamage') {
      if (!isEnemyPhase && !breakdownShown && ev.breakdown) {
        breakdownShown = true;
        await animateBalatroBreakdown(ev.breakdown);
      }
      const anchor = document.getElementById(`enemy-anchor-${ev.enemyUid}`);
      const fxName = ev.dot ? 'fire' : (ev.fx || defaultFx);
      sound.play(fxName, hitCombo++);
      if (anchor) {
        anchor.classList.remove('hit-flash');
        void anchor.offsetWidth;
        anchor.classList.add('hit-flash');
        spawnElementFx(anchor, fxName);
        const label = ev.amount > 0 ? `-${ev.amount}${ev.weak ? '!' : ''}` : 'BLOQ';
        spawnFloatingText(anchor, label, ev.broken || ev.amount >= 25 ? 'crit' : ev.weak ? 'weak' : 'dmg');
        const heavy = ev.broken || ev.amount >= 22 || fxName === 'ult';
        triggerShake(heavy);
        if (heavy) {
          $('arena-stage').classList.remove('zoom-punch');
          void $('arena-stage').offsetWidth;
          $('arena-stage').classList.add('zoom-punch');
        }
      }
      renderUnits(ev.snap);
      await sleep(isEnemyPhase ? 155 : 95);
    } else if (ev.kind === 'postureHit') {
      const anchor = document.getElementById(`enemy-anchor-${ev.enemyUid}`);
      sound.play('lightning', hitCombo++);
      spawnElementFx(anchor, 'lightning');
      spawnFloatingText(anchor, `-${ev.amount} POSTURA`, 'weak', -14);
      await sleep(110);
    } else if (ev.kind === 'break') {
      const anchor = document.getElementById(`enemy-anchor-${ev.enemyUid}`);
      balatroShader.pulseHeat(0.85);
      sound.play('break');
      spawnElementFx(anchor, 'break');
      triggerShake(true);
      triggerBreakBanner(ev.name);
      if (ev.quote) spawnSpeechBubble(anchor, ev.quote, 'break');
      renderUnits(ev.snap);
      await sleep(340);
    } else if (ev.kind === 'bossPhase2') {
      const anchor = document.getElementById(`enemy-anchor-${ev.enemyUid}`);
      balatroShader.pulseHeat(1.0);
      sound.play('bossPhase2');
      spawnElementFx(anchor, 'ult');
      triggerShake(true);
      triggerBossPhaseBanner(ev.name, ev.title);
      if (ev.quote) spawnSpeechBubble(anchor, ev.quote, 'phase2');
      renderUnits(ev.snap);
      await sleep(520);
    } else if (ev.kind === 'relicProc') {
      sound.playMultHit(hitCombo + 2);
      const relicObj = RELICS.find((r) => r.name === ev.name);
      if (relicObj) bounceRelic(relicObj.id, ev.text);
      spawnFloatingText($('hero-anchor'), ev.text, 'warn', -24);
      await sleep(140);
    } else if (ev.kind === 'playerDamage') {
      const anchor = $('hero-anchor');
      sound.play(ev.amount > 0 ? 'enemyHit' : 'shield');
      anchor.classList.remove('hit-flash');
      void anchor.offsetWidth;
      anchor.classList.add('hit-flash');
      if (ev.amount > 0) {
        spawnElementFx(anchor, ev.dot ? 'fire' : 'slash');
        spawnFloatingText(anchor, `-${ev.amount}`, 'player-dmg');
        triggerShake(ev.heavy || ev.amount >= 14);
      } else {
        spawnElementFx(anchor, 'shield');
        spawnFloatingText(anchor, `BLOQUEADO`, 'blk');
      }
      renderUnits(ev.snap);
      await sleep(220);
    } else if (ev.kind === 'playerBlock') {
      renderUnits(ev.snap);
      spawnFloatingText($('hero-anchor'), `+${ev.amount} ESCUDO`, 'blk');
    } else if (ev.kind === 'playerHeal') {
      sound.play('heal');
      spawnElementFx($('hero-anchor'), 'heal');
      renderUnits(ev.snap);
      spawnFloatingText($('hero-anchor'), `+${ev.amount} HP`, 'heal');
    } else if (ev.kind === 'playerEnergy') {
      spawnFloatingText($('energy-orb'), `+${ev.amount} MANA`, 'energy');
    } else if (ev.kind === 'playerCleanse') {
      spawnFloatingText($('hero-anchor'), 'PURIFICADO!', 'heal', -18);
    } else if (ev.kind === 'enemyBlock') {
      const anchor = document.getElementById(`enemy-anchor-${ev.enemyUid}`);
      sound.play('shield');
      renderUnits(ev.snap);
      spawnFloatingText(anchor, `+${ev.amount} ESC`, 'blk');
      if (isEnemyPhase) await sleep(150);
    } else if (ev.kind === 'enemyHeal') {
      const anchor = document.getElementById(`enemy-anchor-${ev.enemyUid}`);
      spawnFloatingText(anchor, `+${ev.amount}`, 'heal');
    } else if (ev.kind === 'enemyStatus' && ev.amount > 0) {
      const anchor = document.getElementById(`enemy-anchor-${ev.enemyUid}`);
      const m = STATUS_META[ev.status];
      renderUnits(ev.snap);
      if (m) spawnFloatingText(anchor, `${m.label} +${ev.amount}`, 'status', -18);
      if (isEnemyPhase) await sleep(110);
    } else if (ev.kind === 'playerStatus') {
      const m = STATUS_META[ev.status];
      renderUnits(ev.snap);
      if (m) spawnFloatingText($('hero-anchor'), `${m.label} +${ev.amount}`, m.pos ? 'status' : 'player-dmg small', -18);
      if (isEnemyPhase) await sleep(160);
    } else if (ev.kind === 'enemyRecover') {
      renderUnits(ev.snap);
      spawnFloatingText(document.getElementById(`enemy-anchor-${ev.enemyUid}`), 'SE RECOMPÔS', 'status', -14);
      await sleep(260);
    } else if (ev.kind === 'limitDrain') {
      renderUnits(ev.snap);
      spawnFloatingText($('hero-anchor'), `-${ev.amount} LIMIT`, 'player-dmg small', -30);
      await sleep(160);
    } else if (ev.kind === 'cardCurse') {
      sound.play('error');
      spawnFloatingText($('discard-pile-btn'), `+${ev.amount} CINZAS`, 'player-dmg small', -30);
      await sleep(240);
    }
  }
}

// ========== VITÓRIA / RECOMPENSAS / BAÚ / FOGUEIRA / MERCADOR / SANTUÁRIO ==========
function commitRunCombatStats() {
  const stats = loadStats();
  const breaksGain = Math.max(0, state.run.breaks - (state.combatStartBreaks || 0));
  const killsGain = Math.max(0, state.run.kills - (state.combatStartKills || 0));
  state.combatStartBreaks = state.run.breaks;
  state.combatStartKills = state.run.kills;
  saveStats({
    totalBreaks: stats.totalBreaks + breaksGain,
    totalKills: stats.totalKills + killsGain,
  });
}

function handleVictory() {
  sound.play('victory');
  commitRunCombatStats();
  const stage = state.combat.stage;

  // Se venceu um Chefe do Ato no modo Mapa -> recompensa + ascensão para o próximo Ato!
  if (stage.fromMap && stage.type === 'boss') {
    const completedAct = state.run.act || 1;
    const r = state.run;
    r.act = completedAct + 1;
    r.hp = completedAct === 3 ? r.maxHp : Math.min(r.maxHp, r.hp + Math.round(r.maxHp * 0.5));
    r.mapState = generateActMap(r.act, r.mapSeed);
    completeNode();
    if (completedAct === 3 && !state.run.clearedPrototype) {
      state.run.clearedPrototype = true;
      const stats = loadStats();
      saveStats({ prototypeClears: stats.prototypeClears + 1 });
      openActClearModal(completedAct, true);
      return;
    }
    openRewardModal(stage, backToMap);
    return;
  }

  // Modo Mapa normal
  if (stage.fromMap) {
    completeNode();
    openRewardModal(stage, backToMap);
    return;
  }

  // Modo direto (Painel Modular / Pular Fase)
  if (stage.floor === 9 && !state.run.clearedPrototype) {
    state.run.clearedPrototype = true;
    const stats = loadStats();
    saveStats({ prototypeClears: stats.prototypeClears + 1 });
    openActClearModal(3, true);
    return;
  }
  openRewardModal(stage, () => enterDirectFloor(stage.floor + 1));
}

function openActClearModal(actNum, isFinalWin) {
  const r = state.run;
  $('end-content').innerHTML = `
    <div class="end-banner win">
      <div class="end-kicker">${isFinalWin ? 'TORRE DO ABISMO CONQUISTADA!' : `ATO ${actNum} CONCLUÍDO!`}</div>
      <h2>CAMPEÃO DO ABISMO</h2>
      <p>Você venceu <strong>Kael'Vorth, o Arquidemônio</strong>! Agora pode continuar escalando nos <strong>Atos Infinitos (∞)</strong> com inimigos ainda mais brutais.</p>
      <div class="end-stats">
        <div><strong>${r.hp}/${r.maxHp}</strong><span>HP Restante</span></div>
        <div><strong>${r.deck.length}</strong><span>Cartas</span></div>
        <div><strong>${r.bestSingleHit || 0}</strong><span>Maior Golpe</span></div>
        <div><strong>${r.breaks}</strong><span>BREAKs</span></div>
      </div>
      <div class="end-actions">
        <button id="btn-go-endless" class="btn-primary btn-glow">ESCALAR ATO ${actNum + 1} (∞)</button>
        <button id="btn-back-menu-win" class="btn-ghost">Voltar ao Menu</button>
      </div>
    </div>
  `;
  openModal('end-modal');
  $('btn-go-endless').addEventListener('click', () => {
    closeModal('end-modal');
    openRewardModal(state.combat.stage, () => {
      if (!state.combat.stage.fromMap) {
        state.run.act = actNum + 1;
        state.run.hp = state.run.maxHp;
        state.run.mapState = generateActMap(state.run.act, state.run.mapSeed);
      }
      backToMap();
    });
  });
  $('btn-back-menu-win').addEventListener('click', () => {
    closeModal('end-modal');
    renderTitle();
    showScreen('title-screen');
  });
}

function openRewardModal(stage, onDone) {
  const reward = generateRewards(state.run, stage);
  state.run.gold += reward.gold;
  saveActiveRun(state.run);
  let pickedCard = false;
  let pickedRelic = !reward.relic;
  let pickedPotion = !reward.potion;

  const content = $('reward-content');
  content.innerHTML = `
    <div class="modal-head">
      <h2>${uiIcon('trophy')} Vitória — ${stage.name}</h2>
      <span class="gold-pill">${uiIcon('gold')} +${reward.gold} Ouro (Total: ${state.run.gold})</span>
    </div>
    <p class="muted">Colete seus espólios e escolha <strong>1 carta</strong> (fique de olho nas edições Laminada, Holo e Prismática!).</p>
    <div class="loot-row">
      ${reward.relic ? `
        <div class="relic-drop" id="relic-drop-btn">
          <span class="relic-drop-icon">${uiIcon(reward.relic.icon)}</span>
          <div>
            <strong>RELÍQUIA: ${reward.relic.name}</strong>
            <div class="muted">${reward.relic.desc}</div>
          </div>
          <button class="btn-primary sm">PEGAR</button>
        </div>` : ''}
      ${reward.potion ? `
        <div class="relic-drop potion-drop" id="potion-drop-btn">
          <span class="relic-drop-icon" style="color:${reward.potion.color}">${uiIcon(reward.potion.icon)}</span>
          <div>
            <strong>POÇÃO: ${reward.potion.name}</strong>
            <div class="muted">${reward.potion.desc}</div>
          </div>
          <button class="btn-primary sm">GUARDAR</button>
        </div>` : ''}
    </div>
    <div class="reward-cards-row" id="reward-cards-row"></div>
    <div class="reward-footer">
      <button id="btn-advance-reward" class="btn-ghost">Continuar no Mapa →</button>
    </div>
  `;

  const syncAdvance = () => {
    const btn = $('btn-advance-reward');
    if (pickedCard && pickedRelic && pickedPotion) {
      btn.className = 'btn-primary btn-glow';
    }
  };

  if (reward.relic) {
    $('relic-drop-btn').addEventListener('click', () => {
      if (pickedRelic) return;
      pickedRelic = true;
      sound.play('buff');
      state.run.relics.push(reward.relic.id);
      saveActiveRun(state.run);
      $('relic-drop-btn').classList.add('claimed');
      $('relic-drop-btn').querySelector('button').textContent = 'COLETADA ✓';
      syncAdvance();
    });
  }

  if (reward.potion) {
    $('potion-drop-btn').addEventListener('click', () => {
      if (pickedPotion) return;
      if (state.run.potions.length >= (state.run.maxPotions || 3)) {
        sound.play('error');
        $('potion-drop-btn').querySelector('button').textContent = 'CINTO CHEIO';
        return;
      }
      pickedPotion = true;
      sound.play('potion');
      state.run.potions.push(reward.potion.id);
      saveActiveRun(state.run);
      $('potion-drop-btn').classList.add('claimed');
      $('potion-drop-btn').querySelector('button').textContent = 'NO CINTO ✓';
      syncAdvance();
    });
  }

  const row = $('reward-cards-row');
  reward.cards.forEach((c) => {
    const el = renderCardEl(c, {
      playable: true,
      onClick: () => {
        if (pickedCard) return;
        pickedCard = true;
        sound.play('cardSnap');
        state.run.deck.push(c);
        saveActiveRun(state.run);
        row.querySelectorAll('.card').forEach((n) => n.classList.add('picked-done'));
        el.classList.remove('picked-done');
        el.classList.add('picked-card');
        syncAdvance();
        if (pickedRelic && pickedPotion) {
          setTimeout(() => {
            closeModal('reward-modal');
            onDone();
          }, 260);
        }
      },
    });
    row.appendChild(el);
  });

  $('btn-advance-reward').addEventListener('click', () => {
    sound.play('click');
    closeModal('reward-modal');
    onDone();
  });

  openModal('reward-modal');
}

// ========== BAÚ DE TESOURO ==========
function openTreasureModal(onDone) {
  sound.play('victory');
  const gold = 38 + Math.floor(Math.random() * 22);
  state.run.gold += gold;
  const availRelics = RELICS.filter((r) => r.rarity !== 'starter' && !state.run.relics.includes(r.id));
  const relic = availRelics.length ? availRelics[Math.floor(Math.random() * availRelics.length)] : null;
  const potion = POTIONS[Math.floor(Math.random() * POTIONS.length)];
  let gotRelic = !relic;
  let gotPot = false;

  const content = $('reward-content');
  content.innerHTML = `
    <div class="modal-head">
      <h2>${uiIcon('treasure')} Baú do Tesouro Rúnico</h2>
      <span class="gold-pill">${uiIcon('gold')} +${gold} Ouro</span>
    </div>
    <p class="muted">Você encontrou um cofre antigo intacto no coração do Ato!</p>
    <div class="loot-row">
      ${relic ? `
        <div class="relic-drop" id="chest-relic-btn">
          <span class="relic-drop-icon">${uiIcon(relic.icon)}</span>
          <div>
            <strong>RELÍQUIA: ${relic.name}</strong>
            <div class="muted">${relic.desc}</div>
          </div>
          <button class="btn-primary sm">PEGAR</button>
        </div>` : ''}
      <div class="relic-drop potion-drop" id="chest-pot-btn">
        <span class="relic-drop-icon" style="color:${potion.color}">${uiIcon(potion.icon)}</span>
        <div>
          <strong>POÇÃO: ${potion.name}</strong>
          <div class="muted">${potion.desc}</div>
        </div>
        <button class="btn-primary sm">GUARDAR</button>
      </div>
    </div>
    <div class="reward-footer">
      <button id="btn-chest-done" class="btn-primary">Voltar ao Mapa →</button>
    </div>
  `;

  if (relic) {
    $('chest-relic-btn').addEventListener('click', () => {
      if (gotRelic) return;
      gotRelic = true;
      state.run.pendingNodeId = null;
      sound.play('buff');
      state.run.relics.push(relic.id);
      saveActiveRun(state.run);
      $('chest-relic-btn').classList.add('claimed');
      $('chest-relic-btn').querySelector('button').textContent = 'COLETADA ✓';
    });
  }
  $('chest-pot-btn').addEventListener('click', () => {
    if (gotPot) return;
    if (state.run.potions.length >= (state.run.maxPotions || 3)) {
      sound.play('error');
      $('chest-pot-btn').querySelector('button').textContent = 'CINTO CHEIO';
      return;
    }
    gotPot = true;
    completeNode();
    sound.play('potion');
    state.run.potions.push(potion.id);
    saveActiveRun(state.run);
    $('chest-pot-btn').classList.add('claimed');
    $('chest-pot-btn').querySelector('button').textContent = 'NO CINTO ✓';
  });
  $('btn-chest-done').addEventListener('click', () => {
    sound.play('click');
    closeModal('reward-modal');
    onDone();
  });
  openModal('reward-modal');
}

// ========== FOGUEIRA (CURAR / FORJAR + / IMBUIR EDIÇÃO BALATRO!) ==========
function openCampModal(onDone) {
  const healAmt = Math.round(state.run.maxHp * 0.35);
  const upgradeable = state.run.deck.filter((c) => !c.upgraded && c.upgrade);
  const imbueable = state.run.deck.filter((c) => !c.edition || c.edition === 'base');

  const content = $('reward-content');
  content.innerHTML = `
    <div class="modal-head">
      <h2>${uiIcon('camp')} Fogueira &amp; Bigorna Arcana</h2>
      <span class="gold-pill">${uiIcon('heart')} ${state.run.hp}/${state.run.maxHp} • ${uiIcon('gold')} ${state.run.gold}</span>
    </div>
    <p class="muted">Escolha <strong>1 ação</strong> para se preparar antes de subir na Torre:</p>
    <div class="camp-options">
      <button id="camp-heal" class="camp-card">
        <span class="camp-icon" style="color:#4ade80">${uiIcon('heart')}</span>
        <strong>Descansar (+${healAmt} HP)</strong>
        <span class="muted">Recupera 35% da sua vida máxima.</span>
      </button>
      <button id="camp-upgrade" class="camp-card" ${upgradeable.length === 0 ? 'disabled' : ''}>
        <span class="camp-icon">${uiIcon('anvil')}</span>
        <strong>Forjar Carta (+)</strong>
        <span class="muted">Aprimore permanentemente 1 carta (com prévia Antes → Depois).</span>
      </button>
      <button id="camp-imbue" class="camp-card" ${imbueable.length === 0 ? 'disabled' : ''}>
        <span class="camp-icon" style="color:#e879f9">${uiIcon('arcane')}</span>
        <strong>Imbuir Edição HOLO / FOIL</strong>
        <span class="muted">Encante 1 carta com Laminada (+4) ou Holográfica (×1.35)!</span>
      </button>
    </div>
    <div id="camp-upgrade-preview" class="upgrade-preview-bar hidden"></div>
    <div id="camp-upgrade-grid" class="deck-grid hidden"></div>
    <div class="reward-footer">
      <button id="btn-camp-skip" class="btn-ghost">Sair da Fogueira →</button>
    </div>
  `;

  $('camp-heal').addEventListener('click', () => {
    sound.play('heal');
    state.run.hp = Math.min(state.run.maxHp, state.run.hp + healAmt);
    saveActiveRun(state.run);
    closeModal('reward-modal');
    onDone();
  });

  $('camp-upgrade').addEventListener('click', () => {
    sound.play('click');
    const g = $('camp-upgrade-grid');
    const prevBar = $('camp-upgrade-preview');
    g.classList.remove('hidden');
    prevBar.classList.add('hidden');
    g.innerHTML = '';

    upgradeable.forEach((c) => {
      g.appendChild(
        renderCardEl(c, {
          compact: true,
          playable: true,
          onClick: () => {
            sound.play('click');
            const after = instantiateCard(c.id, true, { n: 9999 }, c.edition || 'base');
            prevBar.classList.remove('hidden');
            prevBar.innerHTML = '';
            prevBar.appendChild(renderCardEl(c, { compact: true }));
            const arrow = document.createElement('div');
            arrow.className = 'upgrade-arrow';
            arrow.textContent = '→';
            prevBar.appendChild(arrow);
            prevBar.appendChild(renderCardEl(after, { compact: true }));
            const btn = document.createElement('button');
            btn.className = 'btn-primary';
            btn.textContent = `FORJAR ${after.name}`;
            btn.addEventListener('click', () => {
              sound.play('buff');
              const idx = state.run.deck.findIndex((dc) => dc.uid === c.uid);
              if (idx !== -1) state.run.deck[idx] = instantiateCard(c.id, true, state.run.uidCounter, c.edition || 'base');
              saveActiveRun(state.run);
              closeModal('reward-modal');
              onDone();
            });
            prevBar.appendChild(btn);
          },
        })
      );
    });
  });

  $('camp-imbue').addEventListener('click', () => {
    sound.play('click');
    const g = $('camp-upgrade-grid');
    const prevBar = $('camp-upgrade-preview');
    g.classList.remove('hidden');
    prevBar.classList.add('hidden');
    g.innerHTML = '';

    imbueable.forEach((c) => {
      g.appendChild(
        renderCardEl(c, {
          compact: true,
          playable: true,
          onClick: () => {
            sound.play('click');
            const foilPrev = instantiateCard(c.id, c.upgraded, { n: 9991 }, 'foil');
            const holoPrev = instantiateCard(c.id, c.upgraded, { n: 9992 }, 'holo');
            prevBar.classList.remove('hidden');
            prevBar.innerHTML = '';

            const mkPick = (previewCard, edId, label) => {
              const wrap = document.createElement('div');
              wrap.className = 'shop-card-wrap';
              wrap.appendChild(renderCardEl(previewCard, { compact: true, playable: true }));
              const b = document.createElement('button');
              b.className = 'btn-primary sm';
              b.textContent = label;
              b.addEventListener('click', () => {
                sound.playMultHit(4);
                const idx = state.run.deck.findIndex((dc) => dc.uid === c.uid);
                if (idx !== -1) state.run.deck[idx] = instantiateCard(c.id, c.upgraded, state.run.uidCounter, edId);
                saveActiveRun(state.run);
                closeModal('reward-modal');
                onDone();
              });
              wrap.appendChild(b);
              return wrap;
            };

            prevBar.appendChild(mkPick(foilPrev, 'foil', 'IMBUIR LAMINADA (+4)'));
            prevBar.appendChild(mkPick(holoPrev, 'holo', 'IMBUIR HOLO (×1.35)'));
          },
        })
      );
    });
  });

  $('btn-camp-skip').addEventListener('click', () => {
    sound.play('click');
    closeModal('reward-modal');
    onDone();
  });

  openModal('reward-modal');
}

// ========== MERCADOR DO ABISMO ==========
function openShopModal(onDone) {
  const inv = generateShopInventory(state.run, state.run.floor);
  let showingPurge = false;

  const renderShop = () => {
    const content = $('reward-content');
    const beltFull = (state.run.potions || []).length >= (state.run.maxPotions || 3);

    content.innerHTML = `
      <div class="modal-head">
        <h2>${uiIcon('shop')} Mercador do Abismo</h2>
        <span class="gold-pill">${uiIcon('gold')} ${state.run.gold} Ouro</span>
      </div>
      <p class="muted">Cartas com edições especiais, relíquias raras, poções e purga de baralho.</p>

      <div class="shop-section-title">Cartas à Venda</div>
      <div class="shop-cards-grid" id="shop-cards-grid"></div>

      <div class="shop-section-title">Relíquias &amp; Poções</div>
      <div class="shop-items-grid" id="shop-items-grid"></div>

      <div class="shop-section-title">Serviço de Purificação</div>
      <div class="shop-items-grid">
        <div class="shop-item-row">
          <span class="item-ico" style="color:#fb7185">${uiIcon('purge')}</span>
          <div class="item-meta">
            <strong>Purgar 1 Carta do Baralho</strong>
            <small>Remove 1 carta fraca permanentemente (${state.run.deck.length} cartas atuais).</small>
          </div>
          <button id="btn-shop-purge" class="btn-primary sm" ${inv.removedThisVisit || state.run.gold < inv.removePrice || state.run.deck.length <= 5 ? 'disabled' : ''}>
            ${inv.removedThisVisit ? 'FEITO ✓' : `${inv.removePrice} Ouro`}
          </button>
        </div>
      </div>

      <div id="shop-purge-grid" class="deck-grid ${showingPurge ? '' : 'hidden'}"></div>

      <div class="reward-footer">
        <button id="btn-shop-leave" class="btn-primary">Voltar ao Mapa →</button>
      </div>
    `;

    const cGrid = $('shop-cards-grid');
    inv.cards.forEach((entry) => {
      const wrap = document.createElement('div');
      wrap.className = 'shop-card-wrap';
      wrap.appendChild(renderCardEl(entry.card, { compact: true, playable: !entry.sold && state.run.gold >= entry.price }));
      const btn = document.createElement('button');
      btn.className = `shop-price-btn ${entry.sale ? 'sale' : ''}`;
      btn.disabled = entry.sold || state.run.gold < entry.price;
      btn.textContent = entry.sold ? 'VENDIDA ✓' : `${entry.sale ? 'OFERTA ' : ''}${entry.price} Ouro`;
      btn.addEventListener('click', () => {
        if (entry.sold || state.run.gold < entry.price) return;
        sound.play('gold');
        state.run.gold -= entry.price;
        state.run.pendingNodeId = null; // evita reabrir a loja com estoque novo
        state.run.deck.push(entry.card);
        entry.sold = true;
        saveActiveRun(state.run);
        renderShop();
      });
      wrap.appendChild(btn);
      cGrid.appendChild(wrap);
    });

    const iGrid = $('shop-items-grid');
    inv.relics.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'shop-item-row';
      row.innerHTML = `
        <span class="item-ico">${uiIcon(entry.relic.icon)}</span>
        <div class="item-meta"><strong>${entry.relic.name}</strong><small>${entry.relic.desc}</small></div>
        <button class="btn-primary sm" ${entry.sold || state.run.gold < entry.price ? 'disabled' : ''}>
          ${entry.sold ? 'COMPRADA ✓' : `${entry.price} Ouro`}
        </button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        if (entry.sold || state.run.gold < entry.price) return;
        sound.play('gold');
        state.run.gold -= entry.price;
        state.run.pendingNodeId = null; // evita reabrir a loja com estoque novo
        state.run.relics.push(entry.relic.id);
        entry.sold = true;
        saveActiveRun(state.run);
        renderShop();
      });
      iGrid.appendChild(row);
    });

    inv.potions.forEach((entry) => {
      const row = document.createElement('div');
      row.className = 'shop-item-row';
      row.innerHTML = `
        <span class="item-ico" style="color:${entry.potion.color}">${uiIcon(entry.potion.icon)}</span>
        <div class="item-meta"><strong>${entry.potion.name}</strong><small>${entry.potion.desc}${beltFull && !entry.sold ? ' (Cinto cheio)' : ''}</small></div>
        <button class="btn-primary sm" ${entry.sold || beltFull || state.run.gold < entry.price ? 'disabled' : ''}>
          ${entry.sold ? 'COMPRADA ✓' : `${entry.price} Ouro`}
        </button>
      `;
      row.querySelector('button').addEventListener('click', () => {
        if (entry.sold || beltFull || state.run.gold < entry.price) return;
        sound.play('potion');
        state.run.gold -= entry.price;
        state.run.pendingNodeId = null; // evita reabrir a loja com estoque novo
        state.run.potions.push(entry.potion.id);
        entry.sold = true;
        saveActiveRun(state.run);
        renderShop();
      });
      iGrid.appendChild(row);
    });

    $('btn-shop-purge').addEventListener('click', () => {
      sound.play('click');
      showingPurge = !showingPurge;
      renderShop();
    });

    if (showingPurge && !inv.removedThisVisit) {
      const pGrid = $('shop-purge-grid');
      state.run.deck.forEach((c) => {
        pGrid.appendChild(
          renderCardEl(c, {
            compact: true,
            playable: true,
            onClick: () => {
              sound.play('slash');
              state.run.gold -= inv.removePrice;
              state.run.pendingNodeId = null;
              state.run.deck = state.run.deck.filter((dc) => dc.uid !== c.uid);
              state.run.cardRemovals = (state.run.cardRemovals || 0) + 1;
              inv.removedThisVisit = true;
              showingPurge = false;
              saveActiveRun(state.run);
              renderShop();
            },
          })
        );
      });
    }

    $('btn-shop-leave').addEventListener('click', () => {
      sound.play('click');
      closeModal('reward-modal');
      onDone();
    });
  };

  renderShop();
  openModal('reward-modal');
}

// ========== SANTUÁRIO / EVENTO ==========
function openShrineModal(onDone) {
  // Sorteia sem repetir até esgotar todos os eventos
  const r = state.run;
  let pool = SHRINE_EVENTS.filter((x) => !(r.seenEvents || []).includes(x.id));
  if (!pool.length) {
    r.seenEvents = [];
    pool = SHRINE_EVENTS;
  }
  const ev = pool[Math.floor(Math.random() * pool.length)];
  const randomRelic = () => {
    const avail = RELICS.filter((x) => x.rarity !== 'starter' && !r.relics.includes(x.id));
    if (!avail.length) return null;
    const relic = avail[Math.floor(Math.random() * avail.length)];
    r.relics.push(relic.id);
    return relic;
  };
  const randomCard = (edition, upgraded) => {
    const own = CARDS.filter((x) => x.hero === r.heroId && x.rarity !== 'starter');
    return instantiateCard(own[Math.floor(Math.random() * own.length)].id, upgraded, r.uidCounter, edition);
  };
  const content = $('reward-content');

  const finishEvent = (resultTitle, resultDesc) => {
    r.seenEvents = [...(r.seenEvents || []), ev.id];
    completeNode();
    content.innerHTML = `
      <div class="modal-head">
        <h2>${uiIcon(ev.icon)} ${resultTitle}</h2>
        <span class="gold-pill">${uiIcon('heart')} ${state.run.hp}/${state.run.maxHp} • ${uiIcon('gold')} ${state.run.gold}</span>
      </div>
      <div class="shrine-banner">${resultDesc}</div>
      <div class="reward-footer">
        <button id="btn-shrine-continue" class="btn-primary">Voltar ao Mapa →</button>
      </div>
    `;
    $('btn-shrine-continue').addEventListener('click', () => {
      sound.play('click');
      closeModal('reward-modal');
      onDone();
    });
  };

  content.innerHTML = `
    <div class="modal-head">
      <h2>${uiIcon(ev.icon)} ${ev.title}</h2>
      <span class="gold-pill">${uiIcon('heart')} ${state.run.hp}/${state.run.maxHp} • ${uiIcon('gold')} ${state.run.gold}</span>
    </div>
    <div class="shrine-banner">${ev.text}</div>
    <div class="camp-options" id="shrine-choices"></div>
    <div id="shrine-extra" class="deck-grid hidden"></div>
  `;

  const pickCard = (cards, onPick) => {
    sound.play('click');
    const extra = $('shrine-extra');
    extra.classList.remove('hidden');
    extra.innerHTML = '';
    cards.forEach((c) => extra.appendChild(renderCardEl(c, { compact: true, playable: true, onClick: () => onPick(c) })));
    extra.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  const newActions = {
    gamble() {
      const won = Math.random() < 0.5;
      sound.play(won ? 'gold' : 'error');
      r.gold += won ? 110 : -40;
      finishEvent(won ? 'Sorte Grande!' : 'A Casa Vence', won ? 'Os ossos caem a seu favor: <strong>+110 Ouro</strong>.' : 'O esqueleto recolhe seus <strong>40 Ouro</strong>, rindo sem pulmões.');
    },
    gambleBlood() {
      const relic = Math.random() < 0.5 ? randomRelic() : null;
      if (!relic) r.hp = Math.max(1, r.hp - 16);
      sound.play(relic ? 'buff' : 'enemyHit');
      finishEvent(relic ? 'Aposta Paga' : 'Sangue Cobrado', relic ? `Recebeu <strong>${relic.name}</strong>: ${relic.desc}` : 'Você perdeu <strong>16 HP</strong>.');
    },
    duplicateCard() {
      pickCard(r.deck, (c) => {
        r.hp = Math.max(1, r.hp - 7);
        r.deck.push(instantiateCard(c.id, c.upgraded, r.uidCounter, c.edition));
        sound.play('ult');
        finishEvent('Duas de Você', `Perdeu 7 HP. Agora há mais uma <strong>${c.name}</strong> no seu baralho.`);
      });
    },
    transformCard() {
      pickCard(r.deck, (c) => {
        const got = randomCard('base', true);
        r.deck = r.deck.map((x) => (x.uid === c.uid ? got : x));
        sound.play('ult');
        finishEvent('Troca Selada', `<strong>${c.name}</strong> virou <strong>${got.name}</strong>.`);
      });
    },
    demonPact() {
      r.maxHp -= 10;
      r.hp = Math.min(r.hp, r.maxHp);
      r.gold += 60;
      const relic = randomRelic();
      sound.play('ult');
      finishEvent('Pacto Selado', `-10 de HP máximo, +60 Ouro${relic ? ` e <strong>${relic.name}</strong>: ${relic.desc}` : ''}`);
    },
    limit60() {
      r.nextCombatLimitBonus = (r.nextCombatLimitBonus || 0) + 60;
      sound.play('buff');
      finishEvent('Energia Roubada', 'Seu próximo combate começa com <strong>+60 LIMIT</strong>.');
    },
    heal20() {
      r.hp = Math.min(r.maxHp, r.hp + 20);
      sound.play('heal');
      finishEvent('Correntes Firmes', 'Uma luz fraca agradece: <strong>+20 HP</strong>.');
    },
    upgradeChosen() {
      const list = r.deck.filter((c) => !c.upgraded && c.upgrade);
      if (!list.length) {
        finishEvent('Nada a Aprender', 'Todas as suas cartas já estão aprimoradas.');
        return;
      }
      pickCard(list, (c) => {
        const up = instantiateCard(c.id, true, r.uidCounter, c.edition);
        r.deck = r.deck.map((x) => (x.uid === c.uid ? up : x));
        sound.play('buff');
        finishEvent('Lição Aprendida', `<strong>${up.name}</strong> foi aprimorada.`);
      });
    },
    gainHoloCard() {
      const got = randomCard('holo', false);
      r.deck.push(got);
      sound.play('cardSnap');
      finishEvent('Página Roubada', `Você aprendeu <strong>${got.name} [HOLO]</strong>.`);
    },
  };

  const row = $('shrine-choices');
  ev.choices.forEach((ch) => {
    const btn = document.createElement('button');
    btn.className = `camp-card ${ch.risk ? 'risk' : ''}`;
    btn.disabled = Boolean((ch.costGold && state.run.gold < ch.costGold) || (ch.costHp && r.hp <= ch.costHp) || (ch.action === 'sacrificeForRelic' && r.hp <= 13) || (ch.action === 'sacrificeForRareCard' && r.hp <= 9) || (ch.action === 'demonPact' && r.maxHp <= 30));
    btn.innerHTML = `<strong>${ch.label}</strong><span class="muted">${ch.desc}</span>`;
    btn.addEventListener('click', () => {
      if (newActions[ch.action]) {
        newActions[ch.action]();
      } else if (ch.action === 'sacrificeForRelic') {
        sound.play('ult');
        state.run.hp = Math.max(1, state.run.hp - 12);
        const avail = RELICS.filter((r) => r.rarity !== 'starter' && !state.run.relics.includes(r.id));
        if (avail.length > 0) {
          const r = avail[Math.floor(Math.random() * avail.length)];
          state.run.relics.push(r.id);
          finishEvent('Relíquia Concedida!', `Sacrificou 12 HP e recebeu <strong>${r.name}</strong>: ${r.desc}`);
        } else {
          state.run.gold += 60;
          finishEvent('Bênção Dourada', 'Você já possui todas as relíquias! Recebeu +60 Ouro.');
        }
      } else if (ch.action === 'freeRemoveCard') {
        sound.play('click');
        const extra = $('shrine-extra');
        extra.classList.remove('hidden');
        extra.innerHTML = '';
        state.run.deck.forEach((c) => {
          extra.appendChild(
            renderCardEl(c, {
              compact: true,
              playable: true,
              onClick: () => {
                sound.play('slash');
                state.run.deck = state.run.deck.filter((dc) => dc.uid !== c.uid);
                finishEvent('Memória Queimada', `<strong>${c.name}</strong> foi removida permanentemente do seu baralho.`);
              },
            })
          );
        });
      } else if (/^gainGold\d+$/.test(ch.action)) {
        const g = Number(ch.action.slice(8));
        sound.play('gold');
        state.run.gold += g;
        finishEvent('Oferenda Recolhida', `Você coletou <strong>+${g} Ouro</strong>.`);
      } else if (ch.action === 'upgradeTwoRandom') {
        sound.play('buff');
        state.run.gold -= 30;
        const upg = state.run.deck.filter((c) => !c.upgraded && c.upgrade);
        const names = [];
        for (let i = 0; i < 2 && upg.length > 0; i++) {
          const pick = upg.splice(Math.floor(Math.random() * upg.length), 1)[0];
          const idx = state.run.deck.findIndex((dc) => dc.uid === pick.uid);
          if (idx !== -1) {
            state.run.deck[idx] = instantiateCard(pick.id, true, state.run.uidCounter, pick.edition || 'base');
            names.push(state.run.deck[idx].name);
          }
        }
        finishEvent('Aço Temperado!', names.length ? `Cartas aprimoradas: <strong>${names.join(', ')}</strong>!` : 'Todas as cartas já estavam aprimoradas!');
      } else if (ch.action === 'potionAndHeal') {
        sound.play('potion');
        const p = POTIONS[Math.floor(Math.random() * POTIONS.length)];
        if ((state.run.potions || []).length < (state.run.maxPotions || 3)) state.run.potions.push(p.id);
        state.run.hp = Math.min(state.run.maxHp, state.run.hp + 10);
        finishEvent('Presente da Forja', `Recebeu <strong>${p.name}</strong> e recuperou +10 HP!`);
      } else if (ch.action === 'gainMaxHp8') {
        sound.play('heal');
        state.run.maxHp += 8;
        state.run.hp += 8;
        finishEvent('Vigor Reforjado', '+8 HP Máximo permanente e +8 HP restaurados!');
      } else if (ch.action === 'heal50AndLimit') {
        sound.play('heal');
        const h = Math.round(state.run.maxHp * 0.5);
        state.run.hp = Math.min(state.run.maxHp, state.run.hp + h);
        state.run.nextCombatLimitBonus = (state.run.nextCombatLimitBonus || 0) + 35;
        finishEvent('Águas Prateadas', `Recuperou +${h} HP e iniciará o próximo combate com +35 LIMIT!`);
      } else if (ch.action === 'sacrificeForRareCard') {
        sound.play('ult');
        state.run.hp = Math.max(1, state.run.hp - 8);
        const rares = CARDS.filter((c) => (c.rarity === 'rare' || c.rarity === 'legendary') && (c.hero === 'any' || c.hero === state.run.heroId));
        const pick = rares[Math.floor(Math.random() * rares.length)];
        const inst = instantiateCard(pick.id, true, state.run.uidCounter, 'polychrome');
        state.run.deck.push(inst);
        finishEvent('Visão Prismática!', `Perdeu 8 HP e recebeu <strong>${inst.name} [PRISMÁTICA]</strong>!`);
      }
    });
    row.appendChild(btn);
  });

  openModal('reward-modal');
}

// ========== DERROTA ==========
function handleDefeat() {
  sound.play('defeat');
  commitRunCombatStats();
  clearSavedRun();
  const r = state.run;
  $('end-content').innerHTML = `
    <div class="end-banner lose">
      <div class="end-kicker">FIM DA JORNADA</div>
      <h2>DERROTADO NO ANDAR ${r.floor}</h2>
      <p>Caiu diante de <strong>${state.combat.enemies.filter((e) => e.hp > 0).map((e) => e.name).join(' e ') || 'seus ferimentos'}</strong> na dificuldade ${DIFFICULTY_MAP[r.difficulty]?.name || 'Aventureiro'}.</p>
      <div class="end-stats">
        <div><strong>Ato ${r.act || 1}</strong><span>Alcance</span></div>
        <div><strong>${r.kills}</strong><span>Abates</span></div>
        <div><strong>${r.bestSingleHit || 0}</strong><span>Maior Golpe</span></div>
        <div><strong>${r.breaks}</strong><span>BREAKs</span></div>
      </div>
      <div class="end-actions">
        <button id="btn-retry" class="btn-primary">Nova Escalada</button>
        <button id="btn-back-menu-lose" class="btn-ghost">Menu Principal</button>
      </div>
    </div>
  `;
  openModal('end-modal');
  $('btn-retry').addEventListener('click', () => startNewRun(0, false));
  $('btn-back-menu-lose').addEventListener('click', () => {
    closeModal('end-modal');
    renderTitle();
    showScreen('title-screen');
  });
}

// ========== INSPEÇÃO DE BARALHO / PILHAS ==========
function openCardPileModal(mode = 'deck') {
  if (!state.run) return;
  let cards = [];
  let title = 'Seu Baralho Completo';
  let sub = `${state.run.deck.length} cartas na run atual.`;

  if (mode === 'deck') {
    cards = [...state.run.deck];
  } else if (mode === 'draw' && state.combat) {
    cards = [...state.combat.drawPile].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
    title = `Pilha de Compra (${cards.length})`;
    sub = 'Ordenada por custo para manter o embaralhamento oculto.';
  } else if (mode === 'discard' && state.combat) {
    cards = [...state.combat.discardPile].reverse();
    title = `Pilha de Descarte (${cards.length})`;
    sub = 'Cartas já jogadas ou descartadas neste ciclo.';
  } else if (mode === 'exhaust' && state.combat) {
    cards = [...state.combat.exhaustPile];
    title = `Esgotadas & Poderes Ativos (${cards.length})`;
    sub = 'Cartas consumidas ou poderes permanentes ativados nesta batalha.';
  }

  $('deck-modal-title').textContent = title;
  $('deck-modal-sub').textContent = sub;
  const grid = $('deck-grid');
  grid.innerHTML = '';
  if (cards.length === 0) {
    grid.innerHTML = '<p class="muted" style="padding:20px">Nenhuma carta nesta pilha no momento.</p>';
  } else {
    cards.forEach((c) => grid.appendChild(renderCardEl(c, { compact: true })));
  }
  openModal('deck-modal');
}

// ========== MODAL MÓDULOS ==========
function openModulesModal() {
  const quick = $('quick-floors');
  quick.innerHTML = '';
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 25, 50, 100].forEach((f) => {
    const st = resolveStage(f, state.customStages);
    const btn = document.createElement('button');
    btn.className = `quick-floor-btn ${st.type === 'boss' ? 'boss' : ''} ${st.endless ? 'inf' : ''}`;
    btn.innerHTML = `<strong>${f}</strong>${st.type === 'boss' ? uiIcon('crown') : st.endless ? '<small>∞</small>' : ''}`;
    btn.dataset.tipTitle = `Fase ${f}: ${st.name}`;
    btn.dataset.tip = st.intro || '';
    btn.addEventListener('click', () => {
      $('input-jump-floor').value = f;
      jumpToFloor(f);
    });
    quick.appendChild(btn);
  });

  $('mod-json-input').value = Object.keys(state.customStages).length ? JSON.stringify(state.customStages, null, 2) : '';
  $('mod-status').textContent = '';
  $('module-ids-ref').innerHTML = `
    <strong>IDs de inimigos:</strong> ${ENEMIES.map((e) => `<code>${e.id}</code>`).join(', ')}
    <br/>
    <strong>Biomas:</strong> ${Object.keys(BIOMES).map((b) => `<code>${b}</code>`).join(', ')}
    &nbsp;|&nbsp;
    <strong>Afixos:</strong> ${Object.keys(AFFIXES).map((a) => `<code>${a}</code>`).join(', ')}
  `;
  openModal('modules-modal');
}

function jumpToFloor(floor) {
  const f = Math.max(0, Math.floor(Number(floor) || 0));
  if (!state.run) {
    startNewRun(f, true);
    return;
  }
  closeModal('modules-modal');
  enterDirectFloor(f);
}

// ========== LISTENERS GLOBAIS ==========
function bindEvents() {
  $('btn-start-run').addEventListener('click', () => startNewRun(0, false));
  $('btn-continue-run').addEventListener('click', resumeSavedRun);
  $('btn-open-modules-title').addEventListener('click', () => { sound.play('click'); openModulesModal(); });
  $('btn-open-modules').addEventListener('click', () => { sound.play('click'); openModulesModal(); });
  $('btn-map-modules').addEventListener('click', () => { sound.play('click'); openModulesModal(); });

  $('btn-open-deck').addEventListener('click', () => { sound.play('click'); openCardPileModal('deck'); });
  $('btn-map-deck').addEventListener('click', () => { sound.play('click'); openCardPileModal('deck'); });
  $('draw-pile-btn').addEventListener('click', () => { sound.play('click'); openCardPileModal('draw'); });
  $('discard-pile-btn').addEventListener('click', () => { sound.play('click'); openCardPileModal('discard'); });
  $('exhaust-pile-btn').addEventListener('click', () => { sound.play('click'); openCardPileModal('exhaust'); });

  $('btn-open-map').addEventListener('click', () => {
    sound.play('mapStep');
    openMapScreen(true);
  });
  $('btn-map-back-battle').addEventListener('click', () => {
    sound.play('click');
    showScreen('battle-screen');
  });

  const goHome = () => {
    sound.play('click');
    // Sala em andamento já foi salva na entrada; salvar aqui gravaria HP e poções do meio da luta
    if (state.run && !state.run.pendingNodeId && !state.directStageMode) saveActiveRun(state.run);
    state.combat = null;
    state.actionQueue = [];
    renderTitle();
    showScreen('title-screen');
  };
  $('btn-home').addEventListener('click', goHome);
  $('btn-map-home').addEventListener('click', goHome);

  $('btn-toggle-log').addEventListener('click', () => {
    sound.play('click');
    const panel = $('combat-log-panel');
    panel.classList.toggle('hidden');
    $('btn-toggle-log').classList.toggle('active-toggle', !panel.classList.contains('hidden'));
  });
  $('btn-close-log').addEventListener('click', () => {
    $('combat-log-panel').classList.add('hidden');
    $('btn-toggle-log').classList.remove('active-toggle');
  });

  $('btn-speed').addEventListener('click', () => {
    sound.play('click');
    state.fastMode = !state.fastMode;
    saveSettings({ fastMode: state.fastMode });
    syncSpeedButton();
  });

  $('btn-end-turn').addEventListener('click', handleEndTurn);
  $('btn-limit').addEventListener('click', handleLimitBreak);

  const onToggleMute = () => {
    saveSettings({ muted: sound.toggleMute() });
    syncAudioButtons();
  };
  [$('btn-mute'), $('btn-mute-title'), $('btn-map-mute')].forEach((b) => b?.addEventListener('click', onToggleMute));

  const onToggleMusic = () => {
    saveSettings({ musicEnabled: sound.toggleMusic() });
    syncAudioButtons();
  };
  [$('btn-music'), $('btn-music-title'), $('btn-map-music')].forEach((b) => b?.addEventListener('click', onToggleMusic));

  $('btn-tutorial-ok').addEventListener('click', () => {
    sound.play('click');
    saveSettings({ tutorialDone: true });
    $('tutorial-panel').classList.add('hidden');
  });

  // Tooltips delegados
  document.addEventListener('mouseover', (e) => {
    if (state.dragging) return;
    const el = e.target.closest('[data-tip], [data-tip-title]');
    if (!el) return;
    const kws = el.dataset.tipKws ? el.dataset.tipKws.split('|') : [];
    showTooltip(e, el.dataset.tipTitle || '', el.dataset.tip || '', kws);
  });
  document.addEventListener('mousemove', (e) => {
    if (!$('rich-tooltip').classList.contains('hidden')) positionTooltip(e.clientX, e.clientY);
  });
  document.addEventListener('mouseout', (e) => {
    const el = e.target.closest('[data-tip], [data-tip-title]');
    if (el && !el.contains(e.relatedTarget)) hideTooltip();
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.close));
  });
  document.querySelectorAll('.modal').forEach((m) => {
    m.addEventListener('click', (e) => {
      if (e.target === m && m.id !== 'reward-modal' && m.id !== 'end-modal') m.classList.add('hidden');
    });
  });

  $('btn-jump-floor').addEventListener('click', () => jumpToFloor($('input-jump-floor').value));
  $('btn-load-sample-mod').addEventListener('click', () => {
    $('mod-json-input').value = JSON.stringify(
      {
        0: {
          name: 'Arena Customizada: Trio Caótico',
          biome: 'abyss',
          type: 'elite',
          enemies: ['goblin_scout', 'dwarf_berserker', 'fire_imp'],
          affixes: ['enraged'],
          intro: 'Fase customizada carregada pelo sistema modular JSON!',
        },
      },
      null,
      2
    );
  });
  $('btn-save-mod').addEventListener('click', () => {
    try {
      const raw = $('mod-json-input').value.trim();
      const parsed = raw ? JSON.parse(raw) : {};
      state.customStages = parsed;
      saveCustomStages(parsed);
      $('mod-status').textContent = 'Módulo JSON aplicado! Use "IR PARA FASE" para testar.';
      $('mod-status').style.color = '#4ade80';
      sound.play('buff');
    } catch (err) {
      $('mod-status').textContent = `JSON inválido: ${err.message}`;
      $('mod-status').style.color = '#fb7185';
    }
  });
  $('btn-clear-mod').addEventListener('click', () => {
    state.customStages = {};
    saveCustomStages({});
    $('mod-json-input').value = '';
    $('mod-status').textContent = 'Overrides removidos — fases voltaram ao padrão.';
    $('mod-status').style.color = '#94a3b8';
  });

  // Atalhos de teclado
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const openInspect = document.querySelector('#deck-modal:not(.hidden), #modules-modal:not(.hidden)');
      if (openInspect) openInspect.classList.add('hidden');
      else if ($('map-screen').classList.contains('active') && state.mapInspectOnly) showScreen('battle-screen');
      return;
    }
    if (e.key.toLowerCase() === 'm' && state.run && !document.querySelector('.modal:not(.hidden)')) {
      if ($('battle-screen').classList.contains('active')) {
        sound.play('mapStep');
        openMapScreen(true);
      } else if ($('map-screen').classList.contains('active') && state.mapInspectOnly) {
        sound.play('click');
        showScreen('battle-screen');
      }
      return;
    }
    if (e.key.toLowerCase() === 'd' && state.run && !document.querySelector('.modal:not(.hidden)')) {
      sound.play('click');
      openCardPileModal('deck');
      return;
    }
    if (!$('battle-screen').classList.contains('active')) return;
    if (document.querySelector('.modal:not(.hidden)')) return;
    if (e.key >= '1' && e.key <= '9' && state.combat) {
      const card = state.combat.hand[Number(e.key) - 1];
      if (card) handlePlayCard(card);
    } else if (e.key === 'Tab' && canAct()) {
      e.preventDefault();
      const livingIndices = state.combat.enemies.map((en, i) => (en.hp > 0 ? i : -1)).filter((i) => i !== -1);
      if (livingIndices.length > 1) {
        const curPos = livingIndices.indexOf(state.combat.selectedEnemyIndex);
        state.combat.selectedEnemyIndex = livingIndices[(curPos + 1) % livingIndices.length];
        sound.play('click');
        renderBattle();
      }
    } else if (e.key.toLowerCase() === 'e' || e.key === ' ') {
      e.preventDefault();
      handleEndTurn();
    } else if (e.key.toLowerCase() === 'q') {
      handleLimitBreak();
    }
  });
}

// Boot
balatroShader.attach($('title-shader-canvas'), 'title');
balatroShader.attach($('map-shader-canvas'), 'forest');
balatroShader.attach($('battle-shader-canvas'), 'forest');
canvasFx.init();
renderStaticChromeIcons();
bindEvents();
renderTitle();

const params = new URLSearchParams(window.location.search);
if (params.get('autostart') === 'map') {
  const h = params.get('hero');
  if (h && HERO_MAP[h]) state.selectedHeroId = h;
  startNewRun(0, false);
} else if (params.get('autostart') === '1') {
  const f = Number(params.get('floor') || 0);
  const h = params.get('hero');
  if (h && HERO_MAP[h]) state.selectedHeroId = h;
  startNewRun(f, true);
}
