// Validador de integridade do catálogo e dos contratos entre data/, engine/ e ui/.
// Roda em Node.js sem DOM para dar feedback imediato a humanos e agentes.

import { CONQUISTAS, GRUPOS_CONQUISTA } from '../data/achievements.js';
import { CARDS, CARD_MAP, ELEMENT_META, RARITY_META, instantiateCard } from '../data/cards.js';
import { DIFFICULTY_MAP } from '../data/difficulty.js';
import { ENEMIES, ENEMY_MAP } from '../data/enemies.js';
import { SHRINE_EVENTS } from '../data/events.js';
import { HEROES, HERO_MAP } from '../data/heroes.js';
import { POTIONS, POTION_MAP } from '../data/potions.js';
import { RELICS, RELIC_MAP } from '../data/relics.js';
import { AFFIXES, BIOMES, FASES } from '../data/stages.js';
import { TEM_ARTE } from '../ui/card-art.js';
import { TEM_ICONE } from '../ui/icons.js';
import { REGRAS } from './achievements.js';
import { VALID_EFFECT_KINDS, VALID_RELIC_HOOKS, VALID_START_HOOKS } from './effects.js';
import { VALID_INTENT_KINDS } from './enemy.js';
import { isValidEventAction } from './events.js';
import { VALID_STATUSES } from './status.js';

const VALID_CARD_TYPES = new Set(['attack', 'skill', 'power', 'status']);
const VALID_TARGETS = new Set(['enemy', 'all', 'self']);
const VALID_ELEMENTS = new Set(Object.keys(ELEMENT_META));
const VALID_RARITIES = new Set(Object.keys(RARITY_META));
const VALID_STATUS_SET = new Set(VALID_STATUSES);
const VALID_EFFECT_SET = new Set(VALID_EFFECT_KINDS);
const VALID_RELIC_HOOK_SET = new Set(VALID_RELIC_HOOKS);
const VALID_START_HOOK_SET = new Set(VALID_START_HOOKS);
const VALID_INTENT_SET = new Set(VALID_INTENT_KINDS);

function checkUniqueIds(list, label, errors) {
  const seen = new Set();
  for (const item of list) {
    if (!item?.id) errors.push(`${label}: item sem id`);
    else if (seen.has(item.id)) errors.push(`${label}: id duplicado '${item.id}'`);
    seen.add(item.id);
  }
}

function checkEffects(effects, ctx, errors) {
  if (!Array.isArray(effects)) {
    errors.push(`${ctx}: effects precisa ser array`);
    return;
  }
  for (const eff of effects) {
    if (!VALID_EFFECT_SET.has(eff.kind)) {
      errors.push(`${ctx}: efeito inválido '${eff.kind}'`);
      continue;
    }
    if (eff.element && !VALID_ELEMENTS.has(eff.element)) errors.push(`${ctx}: elemento inválido '${eff.element}'`);
    if (eff.target && !VALID_TARGETS.has(eff.target)) errors.push(`${ctx}: alvo inválido '${eff.target}'`);
    if (['status', 'detonateStatus', 'doubleStatus', 'lifestealIfStatus'].includes(eff.kind) && !VALID_STATUS_SET.has(eff.status)) {
      errors.push(`${ctx}: status inválido '${eff.status}'`);
    }
  }
}

function checkIntents(intents, ctx, errors) {
  if (!Array.isArray(intents) || !intents.length) {
    errors.push(`${ctx}: intents vazio`);
    return;
  }
  for (const it of intents) {
    if (!VALID_INTENT_SET.has(it.kind)) errors.push(`${ctx}: intent inválida '${it.kind}'`);
    if ((it.kind === 'buff' || it.kind === 'buffAll') && !VALID_STATUS_SET.has(it.status)) {
      errors.push(`${ctx}: intent buff com status inválido '${it.status}'`);
    }
    if (it.debuff && !VALID_STATUS_SET.has(it.debuff.status)) errors.push(`${ctx}: debuff inválido '${it.debuff.status}'`);
    if (it.buff && !VALID_STATUS_SET.has(it.buff.status)) errors.push(`${ctx}: buff inválido '${it.buff.status}'`);
    if (it.addCard && !CARD_MAP[it.addCard.id]) errors.push(`${ctx}: addCard aponta para carta inexistente '${it.addCard.id}'`);
  }
}

/**
 * Valida todo o catálogo do jogo.
 * `fileExists`: função opcional `(relPath) => boolean` para conferir sprites/cenários no disco.
 */
export function validateCatalog({ fileExists = null } = {}) {
  const errors = [];
  const checkFile = (relPath, ctx) => {
    if (!relPath) errors.push(`${ctx}: caminho de arquivo vazio`);
    else if (fileExists && !fileExists(relPath)) errors.push(`${ctx}: arquivo ausente '${relPath}'`);
  };
  const checkIcon = (icon, ctx) => {
    if (!icon || !TEM_ICONE(icon)) errors.push(`${ctx}: ícone inexistente '${icon}'`);
  };

  // Cartas
  checkUniqueIds(CARDS, 'CARDS', errors);
  for (const c of CARDS) {
    const ctx = `Carta '${c.id}'`;
    if (!VALID_CARD_TYPES.has(c.type)) errors.push(`${ctx}: type inválido '${c.type}'`);
    if (!VALID_ELEMENTS.has(c.element)) errors.push(`${ctx}: element inválido '${c.element}'`);
    if (!VALID_TARGETS.has(c.target)) errors.push(`${ctx}: target inválido '${c.target}'`);
    if (!VALID_RARITIES.has(c.rarity)) errors.push(`${ctx}: rarity inválida '${c.rarity}'`);
    if (c.hero !== 'any' && c.hero !== 'curse' && !HERO_MAP[c.hero]) errors.push(`${ctx}: hero inválido '${c.hero}'`);
    if (!c.art || !TEM_ARTE(c.art)) errors.push(`${ctx}: arte inexistente '${c.art}'`);
    checkEffects(c.effects, ctx, errors);
    if (c.upgrade) checkEffects(c.upgrade.effects || c.effects, `${ctx}+`, errors);
    for (const v of [instantiateCard(c.id, false), instantiateCard(c.id, true)]) {
      if (v.effects.some((e) => e.kind === 'energy') && !v.exhaust) {
        errors.push(`${ctx}: gera Mana mas não tem exhaust: true`);
      }
      if (v.cost === 0 && v.effects.some((e) => e.kind === 'draw') && !v.exhaust) {
        errors.push(`${ctx}: custa 0 e compra carta mas não tem exhaust: true`);
      }
    }
  }

  // Relíquias
  checkUniqueIds(RELICS, 'RELICS', errors);
  for (const r of RELICS) {
    const ctx = `Relíquia '${r.id}'`;
    checkIcon(r.icon, ctx);
    for (const key of Object.keys(r.hook || {})) {
      if (!VALID_RELIC_HOOK_SET.has(key)) errors.push(`${ctx}: hook desconhecido '${key}'`);
    }
    for (const h of r.hook?.onCombatStart || []) {
      if (!VALID_START_HOOK_SET.has(h.kind)) errors.push(`${ctx}: onCombatStart inválido '${h.kind}'`);
      if ((h.kind === 'status' || h.kind === 'enemyStatus') && !VALID_STATUS_SET.has(h.status)) {
        errors.push(`${ctx}: onCombatStart status inválido '${h.status}'`);
      }
    }
  }

  // Poções
  checkUniqueIds(POTIONS, 'POTIONS', errors);
  for (const p of POTIONS) {
    const ctx = `Poção '${p.id}'`;
    checkIcon(p.icon, ctx);
    if (!VALID_TARGETS.has(p.target)) errors.push(`${ctx}: target inválido '${p.target}'`);
    checkEffects(p.effects, ctx, errors);
  }

  // Heróis
  checkUniqueIds(HEROES, 'HEROES', errors);
  for (const h of HEROES) {
    const ctx = `Herói '${h.id}'`;
    checkFile(h.sprite, ctx);
    if (!RELIC_MAP[h.starterRelic]) errors.push(`${ctx}: starterRelic inválida '${h.starterRelic}'`);
    if (!POTION_MAP[h.starterPotion]) errors.push(`${ctx}: starterPotion inválida '${h.starterPotion}'`);
    if (h.starterDeck.length !== 10) errors.push(`${ctx}: starterDeck deve ter 10 cartas (tem ${h.starterDeck.length})`);
    for (const cid of h.starterDeck) {
      if (!CARD_MAP[cid]) errors.push(`${ctx}: carta inicial inexistente '${cid}'`);
    }
    checkEffects(h.limitEffects, `${ctx} (Limite)`, errors);
  }

  // Inimigos
  checkUniqueIds(ENEMIES, 'ENEMIES', errors);
  for (const e of ENEMIES) {
    const ctx = `Inimigo '${e.id}'`;
    checkFile(e.sprite, ctx);
    for (const w of e.weaknesses || []) {
      if (!VALID_ELEMENTS.has(w) || w === 'none') errors.push(`${ctx}: fraqueza inválida '${w}'`);
    }
    if (e.trait?.icon) checkIcon(e.trait.icon, `${ctx} (trait)`);
    checkIntents(e.intents, ctx, errors);
    if (e.phase2?.intents) checkIntents(e.phase2.intents, `${ctx} (phase2)`, errors);
  }

  // Biomas, afixos e fases
  for (const b of Object.values(BIOMES)) checkFile(b.bg, `Bioma '${b.id}'`);
  for (const a of Object.values(AFFIXES)) checkIcon(a.icon, `Afixo '${a.id}'`);
  const usedEnemies = new Set();
  for (const f of FASES) {
    const ctx = `Fase ${f.n}`;
    if (!BIOMES[f.biome]) errors.push(`${ctx}: bioma inválido '${f.biome}'`);
    for (const grp of [...f.encontros, ...(f.elite?.encontros || [])]) {
      for (const id of grp) {
        if (!ENEMY_MAP[id]) errors.push(`${ctx}: inimigo inválido '${id}'`);
        usedEnemies.add(id);
      }
    }
  }
  for (const e of ENEMIES) {
    if (!usedEnemies.has(e.id)) errors.push(`Inimigo '${e.id}' nunca aparece em nenhuma fase`);
  }

  // Eventos
  checkUniqueIds(SHRINE_EVENTS, 'SHRINE_EVENTS', errors);
  for (const ev of SHRINE_EVENTS) {
    const ctx = `Evento '${ev.id}'`;
    checkIcon(ev.icon, ctx);
    for (const ch of ev.choices || []) {
      if (!isValidEventAction(ch.action)) errors.push(`${ctx}: ação desconhecida '${ch.action}'`);
    }
  }

  // Conquistas
  checkUniqueIds(CONQUISTAS, 'CONQUISTAS', errors);
  for (const c of CONQUISTAS) {
    const ctx = `Conquista '${c.id}'`;
    checkIcon(c.icon, ctx);
    if (!REGRAS[c.regra]) errors.push(`${ctx}: regra desconhecida '${c.regra}'`);
    if (!GRUPOS_CONQUISTA.some((g) => g.id === c.grupo)) errors.push(`${ctx}: grupo inválido '${c.grupo}'`);
    if (!(c.meta >= 1)) errors.push(`${ctx}: meta inválida '${c.meta}'`);
    if (c.heroi && !HERO_MAP[c.heroi]) errors.push(`${ctx}: herói inválido '${c.heroi}'`);
    if (c.dificuldade && !DIFFICULTY_MAP[c.dificuldade]) errors.push(`${ctx}: dificuldade inválida '${c.dificuldade}'`);
    if (c.secreta && !c.dica) errors.push(`${ctx}: secreta sem dica`);
  }

  return {
    ok: errors.length === 0,
    errors,
    counts: {
      heroes: HEROES.length,
      cards: CARDS.length,
      enemies: ENEMIES.length,
      relics: RELICS.length,
      potions: POTIONS.length,
      events: SHRINE_EVENTS.length,
      stages: FASES.length,
      achievements: CONQUISTAS.length,
      effects: VALID_EFFECT_KINDS.length,
      statuses: VALID_STATUSES.length,
    },
  };
}
