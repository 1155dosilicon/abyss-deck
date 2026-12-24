// Resolução declarativa de efeitos, cálculo de dano, postura e hooks de relíquias.

import { EDITION_META } from '../data/cards.js';
import { RELIC_MAP } from '../data/relics.js';
import { computeEnemyIntent } from './enemy.js';
import { shuffle } from './rng.js';
import { DEBUFF_STATUSES } from './status.js';

export const VALID_RELIC_HOOKS = [
  'onCombatStart',
  'onBreak',
  'bonusGold',
  'firstAttackBonus',
  'endTurnZeroBlock',
  'postCombatHeal',
  'breakBonusPct',
  'every3AttacksAoE',
  'every4CardsEnergy',
  'weakHitLimit',
  'onKillHeal',
  'extraDraw',
  'extraMaxEnergy',
];

export const VALID_START_HOOKS = ['status', 'block', 'limit', 'energy', 'draw', 'enemyStatus'];

export function getRelicObjs(run) {
  return (run.relics || []).map((id) => RELIC_MAP[id]).filter(Boolean);
}

/** Escudo final de uma carta: edições só melhoram o Escudo de cartas que não são de ataque. */
export function blockWithEdition(amount, cardType, edition = 'base') {
  if (cardType === 'attack') return amount;
  const ed = EDITION_META[edition] || EDITION_META.base;
  return Math.floor((amount + (ed.flatBonus || 0)) * (ed.mult || 1));
}

/**
 * Evita sortear edições que não fariam nada na carta (ex.: Holo em carta sem dano nem Escudo).
 * Rúnica também não sai em carta que chega a custo 0 sozinha, nem em carta que compra sem Esgotar: custo 0 com compra gira o baralho sem fim.
 */
export function usefulEdition(card, edition) {
  if (edition === 'runic') return (card.upgrade?.cost ?? card.cost) > 0 && (card.exhaust || !card.effects.some((e) => e.kind === 'draw')) ? edition : 'base';
  if (edition !== 'foil' && edition !== 'holo') return edition;
  return card.effects.some((e) => ['damage', 'damageFromBlock', 'block'].includes(e.kind)) ? edition : 'base';
}

export function getDrawCount(combat) {
  const extra = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.extraDraw || 0), 0);
  const flow = combat.player.status.arcaneFlow || 0;
  return 5 + extra + flow;
}

export function drawCards(combat, count, rng = Math.random) {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (combat.hand.length >= 9) break;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) break;
      combat.drawPile = shuffle(combat.discardPile, rng);
      combat.discardPile = [];
    }
    const card = combat.drawPile.pop();
    if (card) {
      combat.hand.push(card);
      drawn++;
    }
  }
  return drawn;
}

/** Multiplicador contra inimigo em BREAK, já com a Manopla da Ruína. */
function passoDoBreak(combat) {
  const extra = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.breakBonusPct || 0), 0);
  return {
    kind: 'mult',
    label: extra > 0 ? 'BREAK + Manopla' : 'BREAK!',
    value: Number((1.5 + extra).toFixed(2)),
    relicId: extra > 0 ? 'shatter_gauntlet' : null,
    color: '#f5cf6a',
  };
}

export function computeDamageBreakdown(rawAmount, element, combat, targetEnemy = null, opts = 0) {
  const options = typeof opts === 'number' ? { breakBonus: opts } : (opts || {});
  const breakBonus = options.breakBonus || 0;
  const comboScale = options.comboScale || 0;
  const includeFirstAttack = options.includeFirstAttack !== false;
  const ed = EDITION_META[options.edition || 'base'] || EDITION_META.base;

  let base = rawAmount;
  let mult = 1.0;
  const steps = [{ kind: 'base', label: 'Base', value: rawAmount }];

  if (ed.flatBonus) {
    base += ed.flatBonus;
    steps.push({ kind: 'add', label: ed.label, value: ed.flatBonus, color: ed.color });
  }
  const str = combat.player.status.strength || 0;
  if (str > 0) {
    base += str;
    steps.push({ kind: 'add', label: 'Força', value: str, color: '#c0cc74' });
  }
  if (comboScale > 0 && (combat.cardsPlayedThisTurn || 0) > 0) {
    const cAdd = combat.cardsPlayedThisTurn * comboScale;
    base += cAdd;
    steps.push({ kind: 'add', label: `Combo ×${combat.cardsPlayedThisTurn}`, value: cAdd, color: '#ec7f5a' });
  }
  if (includeFirstAttack && (combat.attacksPlayedThisTurn || 0) === 0 && !options.ignoreRelics) {
    const firstBonus = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.firstAttackBonus || 0), 0);
    if (firstBonus > 0) {
      base += firstBonus;
      steps.push({ kind: 'add', label: 'Pedra de Amolar', value: firstBonus, relicId: 'whetstone_shard', color: '#d8cdb8' });
    }
  }
  if (targetEnemy && breakBonus > 0 && targetEnemy.broken) {
    base += breakBonus;
    steps.push({ kind: 'add', label: 'Execução', value: breakBonus, color: '#f5cf6a' });
  }

  if (combat.player.status.weak > 0) {
    mult *= 0.75;
    steps.push({ kind: 'mult', label: 'Enfraquecido', value: 0.75, color: '#d0463a' });
  }
  if (ed.mult && ed.mult > 1) {
    mult *= ed.mult;
    steps.push({ kind: 'mult', label: ed.label, value: ed.mult, color: ed.color });
  }
  if (targetEnemy) {
    if (targetEnemy.status.vulnerable > 0) {
      mult *= 1.5;
      steps.push({ kind: 'mult', label: 'Vulnerável', value: 1.5, color: '#d0463a' });
    }
    if (targetEnemy.broken) {
      const passo = passoDoBreak(combat);
      mult *= passo.value;
      steps.push(passo);
    } else if (element && element !== 'none' && targetEnemy.weaknesses.includes(element)) {
      mult *= 1.25;
      steps.push({ kind: 'mult', label: 'Fraqueza', value: 1.25, color: '#f5cf6a' });
    }
  }

  const total = Math.max(0, Math.floor(base * mult + 1e-6)); // 1e-6: 1.5 × 1.9 dá 2.8499…;
  return { base, mult: Number(mult.toFixed(2)), total, steps };
}

export function estimateCardDamage(rawAmount, element, combat, targetEnemy = null, opts = 0) {
  return computeDamageBreakdown(rawAmount, element, combat, targetEnemy, opts).total;
}

export function applyPostureDamage(combat, enemy, amount, events) {
  if (enemy.broken || enemy.hp <= 0 || amount <= 0) return false;
  enemy.posture = Math.max(0, enemy.posture - amount);
  if (enemy.posture === 0) {
    enemy.broken = true;
    enemy.brokenTurns = 1;
    enemy.block = 0;
    enemy.currentIntent = computeEnemyIntent(enemy);
    combat.run.breaks += 1;
    combat.stats.breaks += 1;
    combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + 10);

    for (const r of getRelicObjs(combat.run)) {
      const hook = r.hook?.onBreak;
      if (!hook) continue;
      if (hook.limit) {
        combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + hook.limit);
      }
      if (hook.heal && combat.run.hp < combat.run.maxHp) {
        const healAmt = Math.min(hook.heal, combat.run.maxHp - combat.run.hp);
        combat.run.hp += healAmt;
        events.push({ kind: 'playerHeal', amount: healAmt });
      }
      if (hook.strength) {
        combat.player.status.strength += hook.strength;
        events.push({ kind: 'playerStatus', status: 'strength', amount: hook.strength });
      }
    }
    events.push({ kind: 'break', enemyUid: enemy.uid, name: enemy.name, quote: enemy.breakQuote });
    combat.log.push(`BREAK em ${enemy.name}! Perdeu o turno e recebe +50% de dano!`);
    return true;
  }
  return false;
}

export function handleEnemyKilled(combat, enemy, events) {
  combat.run.kills += 1;
  events.push({ kind: 'enemyKilled', enemyUid: enemy.uid, name: enemy.name });
  combat.log.push(`${enemy.name} foi derrotado!`);

  const killHeal = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.onKillHeal || 0), 0);
  if (killHeal > 0) {
    const before = combat.run.hp;
    combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + killHeal);
    if (combat.run.hp > before) {
      events.push({ kind: 'playerHeal', amount: combat.run.hp - before });
    }
  }
}

export function checkBossPhase2(combat, enemy, events) {
  if (!enemy.phase2 || enemy.phase2Triggered || enemy.hp <= 0) return;
  if (enemy.hp <= enemy.maxHp * (enemy.phase2.threshold || 0.5)) {
    enemy.phase2Triggered = true;
    if (enemy.phase2.block) enemy.block += enemy.phase2.block;
    if (enemy.phase2.strength) enemy.status.strength += enemy.phase2.strength;
    if (enemy.phase2.intents) {
      // O golpe já anunciado continua valendo; o novo repertório começa no próximo turno
      enemy.intents = enemy.phase2.intents.map((i) => ({ ...i }));
      enemy.intentIndex = -1;
    }
    events.push({
      kind: 'bossPhase2',
      enemyUid: enemy.uid,
      name: enemy.name,
      title: enemy.phase2.title,
      quote: enemy.phase2.quote,
      block: enemy.phase2.block || 0,
      strength: enemy.phase2.strength || 0,
    });
    combat.log.push(`${enemy.name}: ${enemy.phase2.title}.`);
  }
}

export function applyDamageToEnemy(combat, enemy, amount, element, events, opts = {}) {
  if (enemy.hp <= 0) return 0;

  let breakdown = null;
  let dmg;
  if (opts.rawDirectDamage) {
    let m = 1;
    const steps = [{ kind: 'base', label: 'Detonação', value: amount }];
    if (enemy.status.vulnerable > 0) { m *= 1.5; steps.push({ kind: 'mult', label: 'Vulnerável', value: 1.5, color: '#d0463a' }); }
    if (enemy.broken) { const passo = passoDoBreak(combat); m *= passo.value; steps.push(passo); }
    dmg = Math.max(0, Math.floor(amount * m + 1e-6));
    breakdown = { base: amount, mult: Number(m.toFixed(2)), total: dmg, steps };
  } else {
    breakdown = computeDamageBreakdown(amount, element, combat, enemy, opts);
    dmg = breakdown.total;
  }

  const wasWeakHit = Boolean(!opts.rawDirectDamage && element && element !== 'none' && enemy.weaknesses.includes(element));

  let blocked = 0;
  if (enemy.block > 0) {
    blocked = Math.min(enemy.block, dmg);
    enemy.block -= blocked;
    dmg -= blocked;
  }
  enemy.hp = Math.max(0, enemy.hp - dmg);
  const gross = dmg + blocked;
  combat.run.totalDamageDealt = (combat.run.totalDamageDealt || 0) + gross;
  combat.run.bestSingleHit = Math.max(combat.run.bestSingleHit || 0, gross);
  combat.stats.damageDealt += gross;

  if (wasWeakHit && !opts.ignoreRelics) {
    const weakLimit = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.weakHitLimit || 0), 0);
    if (weakLimit > 0) {
      combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + weakLimit);
    }
  }

  const hitEvent = {
    kind: 'enemyDamage',
    enemyUid: enemy.uid,
    amount: dmg,
    blocked,
    gross,
    breakdown,
    element: element || 'slash',
    fx: opts.fx || element || 'slash',
    weak: wasWeakHit,
    broken: enemy.broken,
    triggeredBreak: false,
    hitIndex: opts.hitIndex || 0,
  };
  events.push(hitEvent);
  if (wasWeakHit && !enemy.broken && enemy.hp > 0) {
    hitEvent.triggeredBreak = applyPostureDamage(combat, enemy, 1, events);
  }

  if (enemy.hp <= 0) {
    handleEnemyKilled(combat, enemy, events);
  } else {
    checkBossPhase2(combat, enemy, events);
  }

  return dmg;
}

/**
 * Registro único de efeitos de cartas, poções e limites.
 * Para criar um novo efeito, adicione 1 entrada aqui — o validador reconhece automaticamente.
 */
export const EFFECT_HANDLERS = {
  damage({ combat, defaultElement, pickTarget, events, ctx }, eff) {
    const hits = eff.hits || 1;
    const el = eff.element || defaultElement || 'slash';
    for (let h = 0; h < hits; h++) {
      for (const target of pickTarget(eff.target)) {
        if (target.hp > 0) {
          applyDamageToEnemy(combat, target, eff.amount, el, events, {
            breakBonus: eff.breakBonus || 0,
            comboScale: eff.comboScale || 0,
            includeFirstAttack: Boolean(ctx.wasFirstAttack),
            ignoreRelics: Boolean(ctx.ignoreRelics),
            edition: ctx.edition || 'base',
            fx: eff.element || ctx.cardFx || el,
            hitIndex: h,
          });
        }
      }
    }
  },
  damageFromBlock({ combat, defaultElement, pickTarget, events, ctx }, eff) {
    const amt = Math.round(combat.player.block * (eff.multiplier || 1));
    const el = eff.element || defaultElement || 'slash';
    for (const target of pickTarget(eff.target)) {
      applyDamageToEnemy(combat, target, amt, el, events, {
        includeFirstAttack: Boolean(ctx.wasFirstAttack),
        edition: ctx.edition || 'base',
        fx: ctx.cardFx || 'shield',
      });
    }
  },
  postureDamage({ combat, pickTarget, events }, eff) {
    for (const target of pickTarget(eff.target)) {
      if (target.hp > 0) {
        const broke = applyPostureDamage(combat, target, eff.amount || 1, events);
        if (!broke) events.push({ kind: 'postureHit', enemyUid: target.uid, amount: eff.amount || 1 });
      }
    }
  },
  detonateStatus({ combat, defaultElement, pickTarget, events }, eff) {
    for (const target of pickTarget(eff.target)) {
      if (target.hp > 0) {
        const stacks = target.status[eff.status] || 0;
        if (stacks > 0) {
          const raw = Math.round(stacks * (eff.multiplier || 2));
          target.status[eff.status] = 0;
          applyDamageToEnemy(combat, target, raw, defaultElement || 'slash', events, {
            rawDirectDamage: true,
            fx: eff.status === 'burn' ? 'fire' : 'ult',
          });
          combat.log.push(`Detonou ${stacks} de ${eff.status === 'burn' ? 'Queimadura' : 'Sangramento'} em ${target.name}.`);
        }
      }
    }
  },
  doubleStatus({ pickTarget, events }, eff) {
    for (const target of pickTarget(eff.target)) {
      if (target.hp > 0) {
        const cur = target.status[eff.status] || 0;
        if (cur > 0) {
          target.status[eff.status] = cur * 2;
          events.push({ kind: 'enemyStatus', enemyUid: target.uid, status: eff.status, amount: cur });
        }
      }
    }
  },
  lifestealIfStatus({ combat, selectedEnemyUid, pickTarget, events }, eff) {
    const alvo = combat.enemies.find((e) => e.uid === selectedEnemyUid); // vale mesmo que o golpe o tenha matado
    const matched = (alvo ? [alvo] : pickTarget(eff.target)).some((t) => (t.status[eff.status] || 0) > 0);
    if (matched) {
      const before = combat.run.hp;
      combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + (eff.heal || 8));
      if (combat.run.hp > before) events.push({ kind: 'playerHeal', amount: combat.run.hp - before });
    }
  },
  cleanse({ combat, events }) {
    const cleared = [];
    for (const neg of DEBUFF_STATUSES) {
      if (combat.player.status[neg] > 0) {
        combat.player.status[neg] = 0;
        cleared.push(neg);
      }
    }
    if (cleared.length > 0) events.push({ kind: 'playerCleanse', cleared });
  },
  selfDamage({ combat, events }, eff) {
    const amt = Math.min(Math.max(0, combat.run.hp - 1), eff.amount || 0);
    if (amt > 0) {
      combat.run.hp -= amt;
      events.push({ kind: 'playerDamage', amount: amt, blocked: 0, self: true });
    }
  },
  block({ combat, events, ctx }, eff) {
    const amt = blockWithEdition(eff.amount, ctx.cardType, ctx.edition);
    combat.player.block += amt;
    events.push({ kind: 'playerBlock', amount: amt });
  },
  heal({ combat, events }, eff) {
    const before = combat.run.hp;
    combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + eff.amount);
    events.push({ kind: 'playerHeal', amount: combat.run.hp - before });
  },
  energy({ combat, events }, eff) {
    combat.player.energy += eff.amount;
    events.push({ kind: 'playerEnergy', amount: eff.amount });
  },
  draw({ combat, events, rng }, eff) {
    const drawn = drawCards(combat, eff.amount, rng);
    events.push({ kind: 'draw', amount: drawn });
  },
  limit({ combat, events }, eff) {
    combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + eff.amount);
    events.push({ kind: 'limitGain', amount: eff.amount });
  },
  status({ combat, pickTarget, events }, eff) {
    if (eff.target === 'self') {
      combat.player.status[eff.status] = (combat.player.status[eff.status] || 0) + eff.amount;
      events.push({ kind: 'playerStatus', status: eff.status, amount: eff.amount });
    } else {
      for (const target of pickTarget(eff.target)) {
        if (target.hp > 0) {
          target.status[eff.status] = (target.status[eff.status] || 0) + eff.amount;
          events.push({ kind: 'enemyStatus', enemyUid: target.uid, status: eff.status, amount: eff.amount });
        }
      }
    }
  },
};

export const VALID_EFFECT_KINDS = Object.keys(EFFECT_HANDLERS);

export function resolveEffects(combat, effects, defaultElement, defaultTarget, selectedEnemyUid, events, rng, ctx = {}) {
  const living = () => combat.enemies.filter((e) => e.hp > 0);
  const pickTarget = (effTarget) => {
    const t = effTarget || defaultTarget;
    if (t === 'all') return living();
    if (t === 'self') return [];
    // Se o alvo cair no meio da carta, o resto dela se perde: nunca pula para outro inimigo
    if (selectedEnemyUid) return living().filter((e) => e.uid === selectedEnemyUid);
    return living().slice(0, 1);
  };
  const env = { combat, defaultElement, defaultTarget, selectedEnemyUid, pickTarget, events, rng, ctx };
  for (const eff of effects) {
    const handler = EFFECT_HANDLERS[eff.kind];
    if (!handler) throw new Error(`Efeito desconhecido: ${eff.kind}`);
    handler(env, eff);
  }
}
