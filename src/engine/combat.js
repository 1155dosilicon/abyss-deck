// Motor puro e determinístico de combate por turnos — Abyss Deck.
// Independente de DOM; todas as ações são reproduzíveis via seed + actionLog.

import { EDITION_META, instantiateCard } from '../data/cards.js';
import { DIFFICULTY_MAP } from '../data/difficulty.js';
import { NIVEL_INICIAL, escalaDaRun } from './adapt.js';
import { HERO_MAP } from '../data/heroes.js';
import { POTION_MAP } from '../data/potions.js';
import { buildStage } from '../data/stages.js';
import {
  applyDamageToEnemy,
  blockWithEdition,
  checkBossPhase2,
  computeDamageBreakdown,
  drawCards,
  estimateCardDamage,
  getDrawCount,
  getRelicObjs,
  handleEnemyKilled,
  resolveEffects,
  usefulEdition,
} from './effects.js';
import { advanceIntent, computeEnemyIntent, createEnemyInstance, estimateEnemyDamage } from './enemy.js';
import { generateRewards, generateShopInventory, sortearReliquia } from './rewards.js';
import { combatRng, seedFrom, shuffle } from './rng.js';
import { DOT_STATUSES, emptyStatus } from './status.js';

export {
  blockWithEdition,
  computeDamageBreakdown,
  computeEnemyIntent,
  createEnemyInstance,
  drawCards,
  estimateCardDamage,
  estimateEnemyDamage,
  generateRewards,
  generateShopInventory,
  getRelicObjs,
  shuffle,
  sortearReliquia,
  usefulEdition,
};

/** Fração do HP máximo recuperada ao vencer um chefe e ao descansar. */
export const CURA_CHEFE = 0.5;
export const CURA_FOGUEIRA = 0.35;

/**
 * Lista de eventos que fotografa o estado visível a cada push. A UI anima com a
 * foto do evento, e não com o estado final (que o motor já resolveu por inteiro).
 */
function newEvents(combat) {
  const list = [];
  Object.defineProperty(list, 'push', {
    value(ev) {
      ev.snap = snapshotCombat(combat);
      return Array.prototype.push.call(this, ev);
    },
  });
  return list;
}

export function snapshotCombat(combat) {
  return {
    hp: combat.run.hp,
    limit: combat.run.limit,
    block: combat.player.block,
    status: { ...combat.player.status },
    enemies: combat.enemies.map((e) => ({
      uid: e.uid,
      hp: e.hp,
      block: e.block,
      posture: e.posture,
      maxPosture: e.maxPosture,
      broken: e.broken,
      currentIntent: e.currentIntent,
      status: { ...e.status },
    })),
  };
}

export function createRun(heroId = 'swordsman', startFloor = 0, difficulty = 'normal', seed = null) {
  const hero = HERO_MAP[heroId] || HERO_MAP.swordsman;
  const uidCounter = { n: 1 };
  const deck = hero.starterDeck.map((id, i) => instantiateCard(id, false, uidCounter, i === 7 ? 'foil' : 'base'));
  return {
    heroId: hero.id,
    difficulty: DIFFICULTY_MAP[difficulty] ? difficulty : 'normal',
    nivel: NIVEL_INICIAL, // só usado na dificuldade Sob medida (engine/adapt.js)
    pendingNodeId: null,
    seenEvents: [],
    floor: Math.max(0, Math.floor(startFloor)),
    mapSeed: seed != null ? (seed >>> 0) || 1337 : Math.floor(Math.random() * 999999) + 1,
    mapState: null,
    hp: hero.maxHp,
    maxHp: hero.maxHp,
    gold: 50,
    limit: 0,
    maxLimit: 100,
    deck,
    relics: hero.starterRelic ? [hero.starterRelic] : [],
    potions: hero.starterPotion ? [hero.starterPotion] : ['ruby_potion'],
    maxPotions: 3,
    cardRemovals: 0,
    nextCombatLimitBonus: 0,
    uidCounter,
    breaks: 0,
    kills: 0,
    cardsPlayed: 0,
    totalDamageDealt: 0,
    bestSingleHit: 0,
  };
}

/** Cópia rápida da luta para prévia/simulação sem mexer na de verdade. */
function clonarLuta(c) {
  return {
    ...c,
    log: [],
    actionLog: [],
    activePowers: [...c.activePowers],
    stats: { ...c.stats },
    run: { ...c.run, deck: [], mapState: null, potions: [...(c.run.potions || [])], uidCounter: { n: c.run.uidCounter?.n || 100 } },
    player: { ...c.player, status: { ...c.player.status } },
    drawPile: [...c.drawPile],
    hand: [...c.hand],
    discardPile: [...c.discardPile],
    exhaustPile: [...c.exhaustPile],
    enemies: c.enemies.map((e) => ({ ...e, status: { ...e.status } })),
  };
}

/** O que a carta faria agora: joga de verdade numa cópia da luta e compara o antes com o depois. */
export function previewCardImpact(combat, card, targetEnemy = null) {
  const vazio = { targets: [], totalPlayerBlock: 0, totalPlayerHeal: 0 };
  if (!combat || !card || combat.phase !== 'player') return vazio;
  const copia = clonarLuta(combat);
  if (!copia.hand.some((c) => c.uid === card.uid)) copia.hand.push(structuredClone(card));
  copia.player.energy = Math.max(copia.player.energy, card.cost);
  const { ok, events } = playCard(copia, card.uid, targetEnemy?.hp > 0 ? targetEnemy.uid : null, () => 0.5);
  if (!ok) return vazio;
  const soma = (kind) => events.filter((e) => e.kind === kind).reduce((a, e) => a + e.amount, 0);
  const targets = combat.enemies.flatMap((antes, i) => {
    const depois = copia.enemies[i];
    const golpes = events.filter((e) => e.kind === 'enemyDamage' && e.enemyUid === antes.uid);
    const willBreak = !antes.broken && depois.broken;
    const postureDrop = antes.broken ? 0 : antes.posture - (willBreak ? 0 : depois.posture);
    if (antes.hp <= 0 || (!golpes.length && !postureDrop)) return [];
    return [{
      uid: antes.uid,
      hp: depois.hp,
      totalDamage: golpes.reduce((a, e) => a + (e.gross ?? e.amount), 0),
      hpDamage: antes.hp - depois.hp,
      blockAbsorbed: golpes.reduce((a, e) => a + (e.blocked || 0), 0),
      hits: golpes.length,
      isWeak: golpes.some((e) => e.weak),
      postureDrop,
      willBreak,
      willKill: depois.hp <= 0,
    }];
  });
  return { targets, totalPlayerBlock: soma('playerBlock'), totalPlayerHeal: soma('playerHeal') };
}

/** Quanto o jogador vai apanhar se encerrar o turno agora: encerra numa cópia da luta e soma. */
export function previewIncomingDamage(combat) {
  if (!combat || combat.phase !== 'player') return { totalDamage: 0, unblockedDamage: 0 };
  const golpes = endPlayerTurn(clonarLuta(combat), () => 0.5).events.filter((e) => e.kind === 'playerDamage');
  const unblockedDamage = golpes.reduce((a, e) => a + e.amount, 0);
  return { totalDamage: unblockedDamage + golpes.reduce((a, e) => a + (e.blocked || 0), 0), unblockedDamage };
}

/**
 * Inicia um combate.
 * `stageOrFase`: objeto de buildStage ou número da fase (1 a 10).
 * `rngOrOpts`: função RNG, `{ seed, rng }`, ou omitido (determinístico pela seed da run).
 */
export function startCombat(run, stageOrFase, rngOrOpts = null) {
  const stage = typeof stageOrFase === 'object' && stageOrFase !== null ? stageOrFase : buildStage(stageOrFase);
  const diff = escalaDaRun(run);
  const enemyStage = { ...stage, hpScale: (stage.hpScale || 1) * diff.hp, dmgScale: (stage.dmgScale || 1) * diff.dmg };
  const hero = HERO_MAP[run.heroId] || HERO_MAP.swordsman;
  const relics = getRelicObjs(run);
  const extraMaxEnergy = relics.reduce((a, r) => a + (r.hook?.extraMaxEnergy || 0), 0);
  const maxEnergy = hero.maxEnergy + extraMaxEnergy;

  const opts = typeof rngOrOpts === 'function' ? { rng: rngOrOpts } : (rngOrOpts || {});
  const seed = opts.seed != null
    ? (opts.seed >>> 0) || 1337
    : seedFrom(run.mapSeed || 1337, stage.floor, stage.type, run.cardsPlayed || 0);

  if (run.nextCombatLimitBonus > 0) {
    run.limit = Math.min(run.maxLimit, run.limit + run.nextCombatLimitBonus);
    run.nextCombatLimitBonus = 0;
  }

  const combat = {
    run,
    hero,
    stage,
    seed,
    rngState: seed,
    turn: 1,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    cardsPlayedThisTurn: 0,
    attacksPlayedThisTurn: 0,
    activePowers: [],
    actionLog: [],
    stats: { damageDealt: 0, damageTaken: 0, breaks: 0, cardsPlayed: 0 },
    player: {
      block: 0,
      energy: maxEnergy,
      maxEnergy,
      status: emptyStatus(),
    },
    drawPile: [],
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies: stage.enemies.map((id, i) => createEnemyInstance(id, enemyStage, i)),
    selectedEnemyIndex: 0,
    log: [],
    events: [],
  };

  const rng = opts.rng || combatRng(combat);
  combat.drawPile = shuffle(run.deck.map((c) => ({ ...c, effects: c.effects.map((e) => ({ ...e })) })), rng);

  let extraOpeningDraw = 0;
  for (const r of relics) {
    for (const h of r.hook?.onCombatStart || []) {
      if (h.kind === 'status') combat.player.status[h.status] = (combat.player.status[h.status] || 0) + h.amount;
      else if (h.kind === 'block') combat.player.block += h.amount;
      else if (h.kind === 'limit') run.limit = Math.min(run.maxLimit, run.limit + h.amount);
      else if (h.kind === 'energy') combat.player.energy += h.amount;
      else if (h.kind === 'draw') extraOpeningDraw += h.amount;
      else if (h.kind === 'enemyStatus') {
        for (const e of combat.enemies) e.status[h.status] = (e.status[h.status] || 0) + h.amount;
      }
    }
  }

  combat.log.push(`Fase ${stage.floor}: ${stage.name}`);
  drawCards(combat, getDrawCount(combat) + extraOpeningDraw, rng);
  return combat;
}

function resolveTarget(combat, enemyUid) {
  if (enemyUid) return combat.enemies.find((e) => e.uid === enemyUid && e.hp > 0);
  if (combat.enemies[combat.selectedEnemyIndex]?.hp > 0) return combat.enemies[combat.selectedEnemyIndex];
  return combat.enemies.find((e) => e.hp > 0);
}

function checkVictory(combat, events) {
  if (combat.phase === 'won') return true;
  if (combat.enemies.every((e) => e.hp <= 0)) {
    combat.phase = 'won';
    combat.stats.hpFinal = combat.run.hp; // antes da cura de vitória
    const postHeal = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.postCombatHeal || 0), 0);
    if (postHeal > 0) combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + postHeal);
    events.push({ kind: 'combatWon', floor: combat.stage.floor });
    combat.log.push(`Vitória na Fase ${combat.stage.floor}!`);
    return true;
  }
  if (!combat.enemies[combat.selectedEnemyIndex] || combat.enemies[combat.selectedEnemyIndex].hp <= 0) {
    combat.selectedEnemyIndex = combat.enemies.findIndex((e) => e.hp > 0);
  }
  return false;
}

/** Reações dos inimigos à carta jogada: Espinhos (por carta de ataque) e Fúria (por Habilidade). */
function applyEnemyTraits(combat, card, events) {
  const hit = new Set(events.filter((e) => e.kind === 'enemyDamage').map((e) => e.enemyUid));
  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0 || enemy.broken) continue;
    if (card.type === 'attack' && enemy.status.thorns > 0 && hit.has(enemy.uid)) {
      const blocked = Math.min(combat.player.block, enemy.status.thorns);
      const dmg = enemy.status.thorns - blocked;
      combat.player.block -= blocked;
      combat.run.hp = Math.max(0, combat.run.hp - dmg);
      combat.stats.damageTaken += dmg;
      events.push({ kind: 'playerDamage', amount: dmg, blocked, enemyUid: enemy.uid, label: 'Espinhos' });
      if (combat.run.hp <= 0) {
        combat.phase = 'lost';
        events.push({ kind: 'combatLost' });
        return;
      }
    }
    if (card.type === 'skill' && enemy.trait?.skillFury) {
      enemy.status.strength += enemy.trait.skillFury;
      events.push({ kind: 'enemyStatus', enemyUid: enemy.uid, status: 'strength', amount: enemy.trait.skillFury });
    }
  }
}

export function playCard(combat, cardUid, enemyUid = null, rng = null) {
  if (combat.phase !== 'player') return { ok: false, reason: 'Não é seu turno.' };
  const idx = combat.hand.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return { ok: false, reason: 'Carta não está na mão.' };
  const card = combat.hand[idx];
  if (card.cost > combat.player.energy) return { ok: false, reason: 'Mana insuficiente.' };

  const targetObj = resolveTarget(combat, enemyUid);
  if (card.target === 'enemy' && !targetObj) return { ok: false, reason: 'Nenhum inimigo vivo.' };

  const roll = rng || combatRng(combat);
  const wasFirstAttack = card.type === 'attack' && combat.attacksPlayedThisTurn === 0;
  combat.actionLog?.push({ type: 'playCard', cardUid, enemyUid: targetObj?.uid || null });

  combat.player.energy -= card.cost;
  combat.hand.splice(idx, 1);
  combat.run.cardsPlayed += 1;
  combat.stats.cardsPlayed += 1;
  combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + 4);

  const events = newEvents(combat);
  events.push({ kind: 'cardPlayed', cardId: card.id, cardName: card.name, fx: card.fx, element: card.element, targetUid: targetObj?.uid || null });
  combat.log.push(`Jogou ${card.name}`);

  resolveEffects(combat, card.effects, card.element, card.target, targetObj?.uid || null, events, roll, {
    wasFirstAttack,
    cardFx: card.fx,
    edition: card.edition || 'base',
    cardType: card.type,
  });

  const edMeta = EDITION_META[card.edition || 'base'];
  if (edMeta?.bonusLimit) {
    combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + edMeta.bonusLimit);
    events.push({ kind: 'limitGain', amount: edMeta.bonusLimit });
  }

  combat.cardsPlayedThisTurn += 1;
  if (card.type === 'attack') combat.attacksPlayedThisTurn += 1;

  if (card.exhaust || card.type === 'power') {
    combat.exhaustPile.push(card);
    if (card.type === 'power') combat.activePowers.push({ id: card.id, name: card.name });
  } else {
    combat.discardPile.push(card);
  }

  if (!checkVictory(combat, events)) {
    const relics = getRelicObjs(combat.run);
    if (card.type === 'attack' && combat.attacksPlayedThisTurn % 3 === 0) {
      const aoeAmt = relics.reduce((a, r) => a + (r.hook?.every3AttacksAoE || 0), 0);
      if (aoeAmt > 0) {
        events.push({ kind: 'relicProc', name: 'Insígnia Carmesim', text: 'Combo!' });
        for (const e of combat.enemies.filter((x) => x.hp > 0)) {
          applyDamageToEnemy(combat, e, aoeAmt, 'slash', events, { ignoreRelics: true, fx: 'slash' });
        }
      }
      if (combat.player.status.comboMaster > 0) {
        const stacks = combat.player.status.comboMaster;
        combat.player.energy += stacks;
        combat.player.status.strength += stacks;
        events.push({ kind: 'playerEnergy', amount: stacks });
        events.push({ kind: 'playerStatus', status: 'strength', amount: stacks });
      }
    }

    if (combat.cardsPlayedThisTurn % 4 === 0) {
      const capEnergy = relics.reduce((a, r) => a + (r.hook?.every4CardsEnergy || 0), 0);
      if (capEnergy > 0) {
        combat.player.energy += capEnergy;
        events.push({ kind: 'relicProc', name: 'Capacitor Voltaico', text: `+${capEnergy} Mana` });
        events.push({ kind: 'playerEnergy', amount: capEnergy });
      }
    }
    if (!checkVictory(combat, events)) applyEnemyTraits(combat, card, events);
  }

  return { ok: true, card, events };
}

export function usePotion(combat, potionIndex, enemyUid = null, rng = null) {
  if (combat.phase !== 'player') return { ok: false, reason: 'Não é seu turno.' };
  const potions = combat.run.potions || [];
  if (potionIndex < 0 || potionIndex >= potions.length) return { ok: false, reason: 'Poção inválida.' };
  const potion = POTION_MAP[potions[potionIndex]];
  if (!potion) return { ok: false, reason: 'Poção desconhecida.' };

  const roll = rng || combatRng(combat);
  const targetObj = resolveTarget(combat, enemyUid);
  combat.actionLog?.push({ type: 'usePotion', potionIndex, enemyUid: targetObj?.uid || null });

  potions.splice(potionIndex, 1);
  const events = newEvents(combat);
  events.push({ kind: 'potionUsed', potionId: potion.id, name: potion.name, fx: potion.fx });
  combat.log.push(`Usou ${potion.name}`);
  resolveEffects(combat, potion.effects, 'arcane', potion.target, targetObj?.uid || null, events, roll, {
    ignoreRelics: true,
    cardFx: potion.fx,
  });
  checkVictory(combat, events);
  return { ok: true, potion, events };
}

export function activateLimitBreak(combat, rng = null) {
  if (combat.phase !== 'player') return { ok: false, reason: 'Não é seu turno.' };
  if (combat.run.limit < combat.run.maxLimit) return { ok: false, reason: 'O Limite ainda não carregou.' };

  const roll = rng || combatRng(combat);
  combat.actionLog?.push({ type: 'limitBreak' });
  combat.run.limit = 0;

  const events = newEvents(combat);
  events.push({ kind: 'limitBreak', name: combat.hero.limitName, heroId: combat.hero.id });
  combat.log.push(`Limite: ${combat.hero.limitName}!`);
  resolveEffects(combat, combat.hero.limitEffects, 'arcane', 'all', null, events, roll, {
    ignoreRelics: true,
    cardFx: 'ult',
  });
  checkVictory(combat, events);
  return { ok: true, events };
}

export function endPlayerTurn(combat, rng = null) {
  if (combat.phase !== 'player') return { ok: false, events: [] };
  const roll = rng || combatRng(combat);
  combat.actionLog?.push({ type: 'endTurn' });
  const events = newEvents(combat);

  const zeroBlockBonus = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.endTurnZeroBlock || 0), 0);
  if (combat.player.block === 0 && zeroBlockBonus > 0) {
    combat.player.block += zeroBlockBonus;
    events.push({ kind: 'playerBlock', amount: zeroBlockBonus });
  }
  if (combat.player.status.plated > 0) {
    combat.player.block += combat.player.status.plated;
    events.push({ kind: 'playerBlock', amount: combat.player.status.plated });
  }

  while (combat.hand.length > 0) combat.discardPile.push(combat.hand.pop());

  for (const dot of DOT_STATUSES) {
    if (combat.player.status[dot] > 0) {
      const dmg = combat.player.status[dot];
      combat.run.hp = Math.max(0, combat.run.hp - dmg);
      combat.stats.damageTaken += dmg;
      combat.player.status[dot] = Math.max(0, dmg - 1);
      events.push({ kind: 'playerDamage', amount: dmg, blocked: 0, dot });
    }
  }
  if (combat.run.hp <= 0) {
    combat.phase = 'lost';
    events.push({ kind: 'combatLost' });
    return { ok: true, events };
  }

  combat.phase = 'enemy';
  const oldDebuffs = ['vulnerable', 'weak'].filter((k) => combat.player.status[k] > 0);
  for (const enemy of combat.enemies) enemy.block = 0;

  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0) continue;

    if (enemy.regen > 0 && enemy.hp < enemy.maxHp) {
      const heal = Math.min(enemy.regen, enemy.maxHp - enemy.hp);
      enemy.hp += heal;
      events.push({ kind: 'enemyHeal', enemyUid: enemy.uid, amount: heal });
    }

    for (const dot of DOT_STATUSES) {
      if (enemy.status[dot] > 0 && enemy.hp > 0) {
        const d = enemy.status[dot];
        enemy.hp = Math.max(0, enemy.hp - d);
        enemy.status[dot] = Math.max(0, d - 1);
        events.push({ kind: 'enemyDamage', enemyUid: enemy.uid, amount: d, blocked: 0, dot, fx: dot === 'burn' ? 'fire' : 'slash' });
        if (enemy.hp <= 0) handleEnemyKilled(combat, enemy, events);
        else checkBossPhase2(combat, enemy, events);
      }
    }
    if (enemy.hp <= 0) continue;

    if (enemy.broken) {
      enemy.broken = false;
      enemy.brokenTurns = 0;
      enemy.breakCount += 1;
      enemy.maxPosture += enemy.breakCount;
      enemy.posture = enemy.maxPosture;
      if (enemy.status.vulnerable > 0) enemy.status.vulnerable--;
      if (enemy.status.weak > 0) enemy.status.weak--;
      if (enemy.trait?.scripted) enemy.intentIndex = -1;
      advanceIntent(enemy, roll);
      events.push({ kind: 'enemyRecover', enemyUid: enemy.uid, name: enemy.name });
      combat.log.push(`${enemy.name} se recompõe do BREAK (Postura ${enemy.maxPosture}).`);
      continue;
    }

    const intent = enemy.currentIntent;
    if (intent.kind === 'attack' || intent.kind === 'heavy') {
      events.push({ kind: 'enemyAttackStart', enemyUid: enemy.uid, heavy: intent.kind === 'heavy', label: intent.label });
      const hits = intent.hits || 1;
      for (let h = 0; h < hits; h++) {
        let dmg = estimateEnemyDamage(enemy, intent, combat.player.status);
        let blocked = 0;
        if (combat.player.block > 0) {
          blocked = Math.min(combat.player.block, dmg);
          combat.player.block -= blocked;
          dmg -= blocked;
        }
        combat.run.hp = Math.max(0, combat.run.hp - dmg);
        combat.stats.damageTaken += dmg;
        if (dmg > 0) combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + 8);
        events.push({ kind: 'playerDamage', amount: dmg, blocked, enemyUid: enemy.uid, label: intent.label, heavy: intent.kind === 'heavy', hitIndex: h });

        if (combat.player.status.thorns > 0 && enemy.hp > 0) {
          applyDamageToEnemy(combat, enemy, combat.player.status.thorns, 'slash', events, { rawDirectDamage: true, fx: 'shield' });
        }
        if (combat.run.hp <= 0 || enemy.hp <= 0) break;
      }

      if (combat.run.hp > 0 && enemy.hp > 0 && intent.debuff) {
        combat.player.status[intent.debuff.status] = (combat.player.status[intent.debuff.status] || 0) + intent.debuff.value;
        events.push({ kind: 'playerStatus', status: intent.debuff.status, amount: intent.debuff.value });
      }
      if (combat.run.hp > 0 && enemy.hp > 0 && intent.drainLimit) {
        combat.run.limit = Math.max(0, combat.run.limit - intent.drainLimit);
        events.push({ kind: 'limitDrain', amount: intent.drainLimit });
      }
      if (combat.run.hp > 0 && enemy.hp > 0 && intent.addCard) {
        for (let i = 0; i < (intent.addCard.count || 1); i++) {
          combat.discardPile.push(instantiateCard(intent.addCard.id, false, combat.run.uidCounter));
        }
        events.push({ kind: 'cardCurse', amount: intent.addCard.count || 1 });
      }
    } else if (intent.kind === 'block') {
      enemy.block += intent.value;
      events.push({ kind: 'enemyBlock', enemyUid: enemy.uid, amount: intent.value });
      if (intent.buff) {
        enemy.status[intent.buff.status] = (enemy.status[intent.buff.status] || 0) + intent.buff.value;
        events.push({ kind: 'enemyStatus', enemyUid: enemy.uid, status: intent.buff.status, amount: intent.buff.value });
      }
    } else if (intent.kind === 'blockAll') {
      for (const ally of combat.enemies) {
        if (ally.hp > 0) {
          ally.block += intent.value;
          events.push({ kind: 'enemyBlock', enemyUid: ally.uid, amount: intent.value });
        }
      }
    } else if (intent.kind === 'buff') {
      enemy.status[intent.status] = (enemy.status[intent.status] || 0) + intent.value;
      events.push({ kind: 'enemyStatus', enemyUid: enemy.uid, status: intent.status, amount: intent.value });
      if (intent.block) {
        enemy.block += intent.block;
        events.push({ kind: 'enemyBlock', enemyUid: enemy.uid, amount: intent.block });
      }
    } else if (intent.kind === 'buffAll') {
      for (const ally of combat.enemies) {
        if (ally.hp > 0) {
          ally.status[intent.status] = (ally.status[intent.status] || 0) + intent.value;
          events.push({ kind: 'enemyStatus', enemyUid: ally.uid, status: intent.status, amount: intent.value });
        }
      }
    }

    if (enemy.status.vulnerable > 0) enemy.status.vulnerable--;
    if (enemy.status.weak > 0) enemy.status.weak--;
    if (enemy.hp > 0) advanceIntent(enemy, roll);

    if (combat.run.hp <= 0) {
      combat.phase = 'lost';
      events.push({ kind: 'combatLost' });
      combat.log.push('Você caiu em batalha...');
      return { ok: true, events };
    }
  }

  if (checkVictory(combat, events)) return { ok: true, events };

  combat.turn += 1;
  combat.phase = 'player';
  combat.cardsPlayedThisTurn = 0;
  combat.attacksPlayedThisTurn = 0;

  if (combat.player.status.fortify > 0) combat.player.status.fortify -= 1;
  else combat.player.block = 0;

  combat.player.energy = combat.player.maxEnergy;
  for (const k of oldDebuffs) {
    if (combat.player.status[k] > 0) combat.player.status[k]--;
  }

  if (combat.player.status.arcaneFlow > 0) {
    const bonusLim = combat.player.status.arcaneFlow * 10;
    combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + bonusLim);
    events.push({ kind: 'limitGain', amount: bonusLim });
  }

  drawCards(combat, getDrawCount(combat), roll);
  events.push({ kind: 'newTurn', turn: combat.turn });
  return { ok: true, events };
}

/** Despacha uma ação estruturada (útil para replay, agentes e automação). */
export function dispatchAction(combat, action) {
  switch (action?.type) {
    case 'playCard': return playCard(combat, action.cardUid, action.enemyUid || null);
    case 'usePotion': return usePotion(combat, action.potionIndex, action.enemyUid || null);
    case 'limitBreak': return activateLimitBreak(combat);
    case 'endTurn': return endPlayerTurn(combat);
    default: return { ok: false, reason: `Ação desconhecida: ${action?.type}` };
  }
}

/** Reproduz um combate de forma 100% determinística a partir de seed + lista de ações. */
export function replayCombat(run, stageOrFase, actions = [], seed = null) {
  const combat = startCombat(run, stageOrFase, seed != null ? { seed } : null);
  const results = [];
  for (const action of actions) {
    const res = dispatchAction(combat, action);
    results.push({ action, ok: res.ok, reason: res.reason || null, eventCount: res.events?.length || 0 });
    if (!res.ok || combat.phase === 'won' || combat.phase === 'lost') break;
  }
  return { combat, results };
}
