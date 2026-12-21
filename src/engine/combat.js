// Motor puro de combate por turnos — Abyss Deck
// Independente de DOM para poder ser testado diretamente via Node.js.

import { CARDS, EDITION_META, instantiateCard } from '../data/cards.js';
import { DIFFICULTY_MAP } from '../data/difficulty.js';
import { ENEMY_MAP } from '../data/enemies.js';
import { HERO_MAP } from '../data/heroes.js';
import { POTIONS, POTION_MAP } from '../data/potions.js';
import { RELICS, RELIC_MAP } from '../data/relics.js';
import { AFFIXES, resolveStage } from '../data/stages.js';

export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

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

/** Escudo final de uma carta: edições só melhoram o Escudo de cartas que não são de ataque. */
export function blockWithEdition(amount, cardType, edition = 'base') {
  if (cardType === 'attack') return amount;
  const ed = EDITION_META[edition] || EDITION_META.base;
  return Math.floor((amount + (ed.flatBonus || 0)) * (ed.mult || 1));
}

/** Evita sortear edições que não fariam nada na carta (ex.: Holo em carta sem dano nem Escudo). */
function usefulEdition(card, edition) {
  if (edition !== 'foil' && edition !== 'holo') return edition;
  return card.effects.some((e) => ['damage', 'damageFromBlock', 'block'].includes(e.kind)) ? edition : 'base';
}

export function createRun(heroId = 'swordsman', startFloor = 0, difficulty = 'normal') {
  const hero = HERO_MAP[heroId] || HERO_MAP.swordsman;
  const uidCounter = { n: 1 };
  const deck = hero.starterDeck.map((id, i) => instantiateCard(id, false, uidCounter, i === 7 ? 'foil' : 'base'));
  return {
    heroId: hero.id,
    difficulty: DIFFICULTY_MAP[difficulty] ? difficulty : 'normal',
    pendingNodeId: null,
    seenEvents: [],
    act: 1,
    floor: Math.max(0, Math.floor(startFloor)),
    mapSeed: Math.floor(Math.random() * 999999) + 1,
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
    clearedPrototype: false,
  };
}

export function getRelicObjs(run) {
  return (run.relics || []).map((id) => RELIC_MAP[id]).filter(Boolean);
}

export function createEnemyInstance(enemyId, stage, index) {
  const base = ENEMY_MAP[enemyId];
  if (!base) throw new Error(`Inimigo desconhecido: ${enemyId}`);

  const affixes = (stage.affixes || []).map((id) => AFFIXES[id]).filter(Boolean);
  const dmgAffixMult = affixes.reduce((acc, a) => acc * (a.dmgMult || 1), 1);
  const startBlock = affixes.reduce((acc, a) => acc + (a.startBlock || 0), 0);
  const extraPosture = affixes.reduce((acc, a) => acc + (a.extraPosture || 0), 0);
  const startStrength = affixes.reduce((acc, a) => acc + (a.startStrength || 0), 0);
  const regen = affixes.reduce((acc, a) => acc + (a.regen || 0), 0);

  const hpScale = stage.hpScale || 1;
  const dmgScale = (stage.dmgScale || 1) * dmgAffixMult;
  const maxHp = Math.max(10, Math.round(base.maxHp * hpScale));
  const maxPosture = base.maxPosture + extraPosture;

  const enemy = {
    uid: `${enemyId}_${stage.floor}_${index}`,
    id: base.id,
    name: base.name,
    faction: base.faction,
    tier: base.tier,
    sprite: base.sprite,
    fallbackEmoji: base.fallbackEmoji,
    tint: base.tint || '',
    trait: base.trait ? { ...base.trait } : null,
    breakCount: 0,
    hp: maxHp,
    maxHp,
    block: startBlock,
    posture: maxPosture,
    maxPosture,
    broken: false,
    brokenTurns: 0,
    weaknesses: [...base.weaknesses],
    dmgScale,
    regen,
    intentIndex: index % base.intents.length,
    intents: base.intents.map((i) => ({ ...i })),
    currentIntent: null,
    quotes: base.quotes || [],
    breakQuote: base.breakQuote || '',
    phase2: base.phase2 ? { ...base.phase2 } : null,
    phase2Triggered: false,
    status: {
      strength: startStrength,
      vulnerable: 0,
      weak: 0,
      burn: 0,
      bleed: 0,
      plated: 0,
      thorns: base.trait?.thorns || 0,
    },
  };
  enemy.currentIntent = computeEnemyIntent(enemy);
  return enemy;
}

/** Chefes seguem o roteiro; inimigos comuns variam, sem repetir o mesmo golpe em seguida. */
function advanceIntent(enemy, rng) {
  const n = enemy.intents.length;
  if (enemy.tier === 'boss' || enemy.trait?.scripted || n < 3) {
    enemy.intentIndex = (enemy.intentIndex + 1) % n;
  } else {
    enemy.intentIndex = (enemy.intentIndex + 1 + Math.floor(rng() * (n - 1))) % n;
  }
  enemy.currentIntent = computeEnemyIntent(enemy);
}

export function computeEnemyIntent(enemy) {
  if (enemy.broken) {
    return { kind: 'stunned', label: 'QUEBRADO', desc: 'Atordoado neste turno. Recebe +50% de dano!', value: 0, hits: 0 };
  }
  const raw = enemy.intents[enemy.intentIndex % enemy.intents.length];
  const intent = { ...raw };
  if (intent.kind === 'attack' || intent.kind === 'heavy') {
    const base = Math.round(raw.value * (enemy.dmgScale || 1));
    intent.value = Math.max(1, base);
  }
  return intent;
}

export function estimateEnemyDamage(enemy, intent, playerStatus) {
  if (!intent || (intent.kind !== 'attack' && intent.kind !== 'heavy')) return 0;
  let dmg = intent.value + (enemy.status.strength || 0);
  if (enemy.status.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (playerStatus?.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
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
    steps.push({ kind: 'add', label: 'Força', value: str, color: '#4ade80' });
  }
  if (comboScale > 0 && (combat.cardsPlayedThisTurn || 0) > 0) {
    const cAdd = combat.cardsPlayedThisTurn * comboScale;
    base += cAdd;
    steps.push({ kind: 'add', label: `Combo ×${combat.cardsPlayedThisTurn}`, value: cAdd, color: '#fb923c' });
  }
  if (includeFirstAttack && (combat.attacksPlayedThisTurn || 0) === 0 && !options.ignoreRelics) {
    const firstBonus = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.firstAttackBonus || 0), 0);
    if (firstBonus > 0) {
      base += firstBonus;
      steps.push({ kind: 'add', label: 'Pedra de Amolar', value: firstBonus, relicId: 'whetstone_shard', color: '#e2e8f0' });
    }
  }
  if (targetEnemy && breakBonus > 0 && targetEnemy.broken) {
    base += breakBonus;
    steps.push({ kind: 'add', label: 'Execução', value: breakBonus, color: '#facc15' });
  }

  if (combat.player.status.weak > 0) {
    mult *= 0.75;
    steps.push({ kind: 'mult', label: 'Fraqueza', value: 0.75, color: '#fb7185' });
  }
  if (ed.mult && ed.mult > 1) {
    mult *= ed.mult;
    steps.push({ kind: 'mult', label: ed.label, value: ed.mult, color: ed.color });
  }
  if (targetEnemy) {
    if (targetEnemy.status.vulnerable > 0) {
      mult *= 1.5;
      steps.push({ kind: 'mult', label: 'Vulnerável', value: 1.5, color: '#f43f5e' });
    }
    if (targetEnemy.broken) {
      const bonusRelic = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.breakBonusPct || 0), 0);
      const bMult = Number((1.5 + bonusRelic).toFixed(2));
      mult *= bMult;
      steps.push({
        kind: 'mult',
        label: bonusRelic > 0 ? 'BREAK + Manopla' : 'BREAK!',
        value: bMult,
        relicId: bonusRelic > 0 ? 'shatter_gauntlet' : null,
        color: '#facc15',
      });
    } else if (element && element !== 'none' && targetEnemy.weaknesses.includes(element)) {
      mult *= 1.25;
      steps.push({ kind: 'mult', label: 'Fraqueza Elem.', value: 1.25, color: '#fde047' });
    }
  }

  const total = Math.max(0, Math.floor(base * mult));
  return { base, mult: Number(mult.toFixed(2)), total, steps };
}

export function estimateCardDamage(rawAmount, element, combat, targetEnemy = null, opts = 0) {
  return computeDamageBreakdown(rawAmount, element, combat, targetEnemy, opts).total;
}

export function previewCardImpact(combat, card, targetEnemy = null) {
  if (!combat || !card) return { targets: [], totalPlayerBlock: 0, totalPlayerHeal: 0 };
  const living = combat.enemies.filter((e) => e.hp > 0);
  const pickTargets = (effTarget) => {
    const t = effTarget || card.target;
    if (t === 'all') return living;
    if (t === 'self') return [];
    if (targetEnemy && targetEnemy.hp > 0) return [targetEnemy];
    const sel = combat.enemies[combat.selectedEnemyIndex];
    return sel && sel.hp > 0 ? [sel] : living.slice(0, 1);
  };

  let simBlock = combat.player.block;
  let totalPlayerBlock = 0;
  let totalPlayerHeal = 0;
  const perEnemy = new Map();

  const ensureSim = (enemy) => {
    if (!perEnemy.has(enemy.uid)) {
      perEnemy.set(enemy.uid, {
        uid: enemy.uid,
        hp: enemy.hp,
        block: enemy.block,
        posture: enemy.posture,
        broken: enemy.broken,
        bleed: enemy.status.bleed || 0,
        vulnerable: enemy.status.vulnerable || 0,
        totalDamage: 0,
        hpDamage: 0,
        blockAbsorbed: 0,
        hits: 0,
        isWeak: false,
        willBreak: false,
        willKill: false,
        postureDrop: 0,
      });
    }
    return perEnemy.get(enemy.uid);
  };

  const isFirstAttack = card.type === 'attack' && (combat.attacksPlayedThisTurn || 0) === 0;

  for (const eff of card.effects) {
    if (eff.kind === 'block') {
      const blkAmt = blockWithEdition(eff.amount, card.type, card.edition);
      simBlock += blkAmt;
      totalPlayerBlock += blkAmt;
    } else if (eff.kind === 'heal') {
      totalPlayerHeal += Math.min(combat.run.maxHp - combat.run.hp, eff.amount);
    } else if (eff.kind === 'damage' || eff.kind === 'damageFromBlock') {
      const hits = eff.hits || 1;
      const el = eff.element || card.element || 'slash';
      const baseAmt = eff.kind === 'damageFromBlock' ? Math.round(simBlock * (eff.multiplier || 1)) : eff.amount;
      for (let h = 0; h < hits; h++) {
        for (const enemy of pickTargets(eff.target)) {
          const sim = ensureSim(enemy);
          if (sim.hp <= 0) continue;
          const virtualEnemy = {
            ...enemy,
            broken: sim.broken,
            status: { ...enemy.status, vulnerable: sim.vulnerable },
          };
          const dmg = estimateCardDamage(baseAmt, el, combat, virtualEnemy, {
            breakBonus: eff.breakBonus || 0,
            comboScale: eff.comboScale || 0,
            includeFirstAttack: isFirstAttack,
            edition: card.edition || 'base',
          });
          const weakHit = Boolean(el && el !== 'none' && enemy.weaknesses.includes(el));
          if (weakHit) sim.isWeak = true;

          let rem = dmg;
          const abs = Math.min(sim.block, rem);
          sim.block -= abs;
          rem -= abs;
          sim.hp = Math.max(0, sim.hp - rem);
          sim.totalDamage += dmg;
          sim.blockAbsorbed += abs;
          sim.hpDamage += rem;
          sim.hits += 1;

          if (weakHit && !sim.broken && sim.hp > 0) {
            sim.posture = Math.max(0, sim.posture - 1);
            sim.postureDrop += 1;
            if (sim.posture === 0) {
              sim.broken = true;
              sim.block = 0;
              sim.willBreak = true;
            }
          }
          if (sim.hp <= 0) sim.willKill = true;
        }
      }
    } else if (eff.kind === 'postureDamage') {
      for (const enemy of pickTargets(eff.target)) {
        const sim = ensureSim(enemy);
        if (sim.hp <= 0 || sim.broken) continue;
        const drop = Math.min(sim.posture, eff.amount || 1);
        sim.posture -= drop;
        sim.postureDrop += drop;
        if (sim.posture === 0) {
          sim.broken = true;
          sim.block = 0;
          sim.willBreak = true;
        }
      }
    } else if (eff.kind === 'detonateStatus') {
      for (const enemy of pickTargets(eff.target)) {
        const sim = ensureSim(enemy);
        if (sim.hp <= 0) continue;
        const stacks = eff.status === 'bleed' ? sim.bleed : (enemy.status[eff.status] || 0);
        if (stacks > 0) {
          let dmg = Math.round(stacks * (eff.multiplier || 2));
          if (sim.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
          if (sim.broken) dmg = Math.floor(dmg * 1.5);
          let rem = dmg;
          const abs = Math.min(sim.block, rem);
          sim.block -= abs;
          rem -= abs;
          sim.hp = Math.max(0, sim.hp - rem);
          sim.totalDamage += dmg;
          sim.blockAbsorbed += abs;
          sim.hpDamage += rem;
          sim.hits += 1;
          if (sim.hp <= 0) sim.willKill = true;
        }
      }
    } else if (eff.kind === 'status' && eff.target !== 'self') {
      for (const enemy of pickTargets(eff.target)) {
        const sim = ensureSim(enemy);
        if (eff.status === 'vulnerable') sim.vulnerable += eff.amount;
        if (eff.status === 'bleed') sim.bleed += eff.amount;
      }
    }
  }

  return {
    targets: Array.from(perEnemy.values()),
    totalPlayerBlock,
    totalPlayerHeal,
  };
}

export function previewIncomingDamage(combat) {
  if (!combat) return { totalDamage: 0, unblockedDamage: 0, sources: 0 };
  let totalDamage = 0;
  let sources = 0;
  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0 || enemy.broken) continue;
    const intent = enemy.currentIntent;
    if (intent && (intent.kind === 'attack' || intent.kind === 'heavy')) {
      const perHit = estimateEnemyDamage(enemy, intent, combat.player.status);
      const hits = intent.hits || 1;
      totalDamage += perHit * hits;
      sources += 1;
    }
  }
  const plated = combat.player.status.plated || 0;
  const zeroBlockBonus = combat.player.block === 0
    ? getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.endTurnZeroBlock || 0), 0)
    : 0;
  const effectiveBlock = combat.player.block + plated + zeroBlockBonus;
  // Queimadura e Sangramento ignoram Escudo
  const dot = (combat.player.status.burn || 0) + (combat.player.status.bleed || 0);
  const unblockedDamage = Math.max(0, totalDamage - effectiveBlock) + dot;
  totalDamage += dot;
  return { totalDamage, unblockedDamage, effectiveBlock, sources };
}

export function startCombat(run, floorOrStage, customStages = null, rng = Math.random) {
  const stage = typeof floorOrStage === 'object' && floorOrStage !== null
    ? floorOrStage
    : resolveStage(floorOrStage, customStages);
  const diff = DIFFICULTY_MAP[run.difficulty] || DIFFICULTY_MAP.normal;
  const enemyStage = { ...stage, hpScale: (stage.hpScale || 1) * diff.hp, dmgScale: (stage.dmgScale || 1) * diff.dmg };
  const hero = HERO_MAP[run.heroId] || HERO_MAP.swordsman;
  const relics = getRelicObjs(run);
  const extraMaxEnergy = relics.reduce((a, r) => a + (r.hook?.extraMaxEnergy || 0), 0);
  const maxEnergy = hero.maxEnergy + extraMaxEnergy;

  if (run.nextCombatLimitBonus > 0) {
    run.limit = Math.min(run.maxLimit, run.limit + run.nextCombatLimitBonus);
    run.nextCombatLimitBonus = 0;
  }

  const combat = {
    run,
    hero,
    stage,
    turn: 1,
    phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    cardsPlayedThisTurn: 0,
    attacksPlayedThisTurn: 0,
    activePowers: [],
    stats: {
      damageDealt: 0,
      damageTaken: 0,
      breaks: 0,
      cardsPlayed: 0,
    },
    player: {
      block: 0,
      energy: maxEnergy,
      maxEnergy,
      status: {
        strength: 0,
        vulnerable: 0,
        weak: 0,
        burn: 0,
        bleed: 0,
        plated: 0,
        thorns: 0,
        fortify: 0,
        comboMaster: 0,
        arcaneFlow: 0,
      },
    },
    drawPile: shuffle(run.deck.map((c) => ({ ...c, effects: c.effects.map((e) => ({ ...e })) })), rng),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    enemies: stage.enemies.map((id, i) => createEnemyInstance(id, enemyStage, i)),
    selectedEnemyIndex: 0,
    log: [],
    events: [],
  };

  let extraOpeningDraw = 0;
  for (const r of relics) {
    const startHooks = r.hook?.onCombatStart || [];
    for (const h of startHooks) {
      if (h.kind === 'status') {
        combat.player.status[h.status] = (combat.player.status[h.status] || 0) + h.amount;
      } else if (h.kind === 'block') {
        combat.player.block += h.amount;
      } else if (h.kind === 'limit') {
        run.limit = Math.min(run.maxLimit, run.limit + h.amount);
      } else if (h.kind === 'energy') {
        combat.player.energy += h.amount;
      } else if (h.kind === 'draw') {
        extraOpeningDraw += h.amount;
      } else if (h.kind === 'enemyStatus') {
        for (const e of combat.enemies) e.status[h.status] = (e.status[h.status] || 0) + h.amount;
      }
    }
  }

  combat.log.push(`Fase ${stage.floor}: ${stage.name}`);
  drawCards(combat, getDrawCount(combat) + extraOpeningDraw, rng);
  return combat;
}

function getDrawCount(combat) {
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

function applyPostureDamage(combat, enemy, amount, events) {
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
      if (r.hook?.onBreak) {
        if (r.hook.onBreak.limit) {
          combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + r.hook.onBreak.limit);
        }
        if (r.hook.onBreak.heal && combat.run.hp < combat.run.maxHp) {
          const amount = Math.min(r.hook.onBreak.heal, combat.run.maxHp - combat.run.hp);
          combat.run.hp += amount;
          events.push({ kind: 'playerHeal', amount });
        }
        if (r.hook.onBreak.strength) {
          combat.player.status.strength += r.hook.onBreak.strength;
          events.push({ kind: 'playerStatus', status: 'strength', amount: r.hook.onBreak.strength });
        }
      }
    }
    events.push({ kind: 'break', enemyUid: enemy.uid, name: enemy.name, quote: enemy.breakQuote });
    combat.log.push(`BREAK em ${enemy.name}! Perdeu o turno e recebe +50% de dano!`);
    return true;
  }
  return false;
}

function handleEnemyKilled(combat, enemy, events) {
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

function checkBossPhase2(combat, enemy, events) {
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
    combat.log.push(`FASE 2 — ${enemy.name}: ${enemy.phase2.title}!`);
  }
}

function applyDamageToEnemy(combat, enemy, amount, element, events, opts = {}) {
  if (enemy.hp <= 0) return 0;

  let breakdown = null;
  let dmg;
  if (opts.rawDirectDamage) {
    let m = 1;
    const steps = [{ kind: 'base', label: 'Detonação', value: amount }];
    if (enemy.status.vulnerable > 0) { m *= 1.5; steps.push({ kind: 'mult', label: 'Vulnerável', value: 1.5, color: '#f43f5e' }); }
    if (enemy.broken) { m *= 1.5; steps.push({ kind: 'mult', label: 'BREAK!', value: 1.5, color: '#facc15' }); }
    dmg = Math.max(0, Math.floor(amount * m));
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

function resolveEffects(combat, effects, defaultElement, defaultTarget, selectedEnemyUid, events, rng, ctx = {}) {
  const living = () => combat.enemies.filter((e) => e.hp > 0);
  const pickTarget = (effTarget) => {
    const t = effTarget || defaultTarget;
    if (t === 'all') return living();
    if (t === 'self') return [];
    const found = combat.enemies.find((e) => e.uid === selectedEnemyUid && e.hp > 0);
    return found ? [found] : living().slice(0, 1);
  };

  for (const eff of effects) {
    if (eff.kind === 'damage') {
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
    } else if (eff.kind === 'damageFromBlock') {
      const amt = Math.round(combat.player.block * (eff.multiplier || 1));
      const el = eff.element || defaultElement || 'slash';
      for (const target of pickTarget(eff.target)) {
        applyDamageToEnemy(combat, target, amt, el, events, {
          includeFirstAttack: Boolean(ctx.wasFirstAttack),
          edition: ctx.edition || 'base',
          fx: ctx.cardFx || 'shield',
        });
      }
    } else if (eff.kind === 'postureDamage') {
      for (const target of pickTarget(eff.target)) {
        if (target.hp > 0) {
          const broke = applyPostureDamage(combat, target, eff.amount || 1, events);
          if (!broke) {
            events.push({ kind: 'postureHit', enemyUid: target.uid, amount: eff.amount || 1 });
          }
        }
      }
    } else if (eff.kind === 'detonateStatus') {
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
            combat.log.push(`Detonou ${stacks} ${eff.status} em ${target.name}!`);
          }
        }
      }
    } else if (eff.kind === 'doubleStatus') {
      for (const target of pickTarget(eff.target)) {
        if (target.hp > 0) {
          const cur = target.status[eff.status] || 0;
          if (cur > 0) {
            target.status[eff.status] = cur * 2;
            events.push({ kind: 'enemyStatus', enemyUid: target.uid, status: eff.status, amount: cur });
          }
        }
      }
    } else if (eff.kind === 'lifestealIfStatus') {
      const targets = pickTarget(eff.target);
      const matched = targets.some((t) => (t.status[eff.status] || 0) > 0);
      if (matched) {
        const before = combat.run.hp;
        combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + (eff.heal || 8));
        if (combat.run.hp > before) {
          events.push({ kind: 'playerHeal', amount: combat.run.hp - before });
        }
      }
    } else if (eff.kind === 'cleanse') {
      const cleared = [];
      for (const neg of ['vulnerable', 'weak', 'burn', 'bleed']) {
        if (combat.player.status[neg] > 0) {
          combat.player.status[neg] = 0;
          cleared.push(neg);
        }
      }
      if (cleared.length > 0) {
        events.push({ kind: 'playerCleanse', cleared });
      }
    } else if (eff.kind === 'selfDamage') {
      const amt = Math.min(Math.max(0, combat.run.hp - 1), eff.amount || 0);
      if (amt > 0) {
        combat.run.hp -= amt;
        events.push({ kind: 'playerDamage', amount: amt, blocked: 0, self: true });
      }
    } else if (eff.kind === 'block') {
      const amt = blockWithEdition(eff.amount, ctx.cardType, ctx.edition);
      combat.player.block += amt;
      events.push({ kind: 'playerBlock', amount: amt });
    } else if (eff.kind === 'heal') {
      const before = combat.run.hp;
      combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + eff.amount);
      events.push({ kind: 'playerHeal', amount: combat.run.hp - before });
    } else if (eff.kind === 'energy') {
      combat.player.energy += eff.amount;
      events.push({ kind: 'playerEnergy', amount: eff.amount });
    } else if (eff.kind === 'draw') {
      const drawn = drawCards(combat, eff.amount, rng);
      events.push({ kind: 'draw', amount: drawn });
    } else if (eff.kind === 'limit') {
      combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + eff.amount);
      events.push({ kind: 'limitGain', amount: eff.amount });
    } else if (eff.kind === 'status') {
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
    }
  }
}

export function playCard(combat, cardUid, enemyUid = null, rng = Math.random) {
  if (combat.phase !== 'player') return { ok: false, reason: 'Não é seu turno.' };
  const idx = combat.hand.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return { ok: false, reason: 'Carta não está na mão.' };
  const card = combat.hand[idx];
  if (card.cost > combat.player.energy) return { ok: false, reason: 'Energia insuficiente.' };

  const targetObj = enemyUid
    ? combat.enemies.find((e) => e.uid === enemyUid && e.hp > 0)
    : combat.enemies[combat.selectedEnemyIndex]?.hp > 0
      ? combat.enemies[combat.selectedEnemyIndex]
      : combat.enemies.find((e) => e.hp > 0);

  if (card.target === 'enemy' && !targetObj) {
    return { ok: false, reason: 'Nenhum inimigo vivo.' };
  }

  const wasFirstAttack = card.type === 'attack' && combat.attacksPlayedThisTurn === 0;

  // Paga custo e remove da mão
  combat.player.energy -= card.cost;
  combat.hand.splice(idx, 1);
  combat.run.cardsPlayed += 1;
  combat.stats.cardsPlayed += 1;
  combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + 4);

  const events = newEvents(combat);
  events.push({ kind: 'cardPlayed', cardId: card.id, cardName: card.name, fx: card.fx, element: card.element, targetUid: targetObj?.uid || null });
  combat.log.push(`Jogou ${card.name}`);

  resolveEffects(combat, card.effects, card.element, card.target, targetObj?.uid || null, events, rng, {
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

  // Incrementa contadores de combo após resolver (comboScale já leu o contador anterior)
  combat.cardsPlayedThisTurn += 1;
  if (card.type === 'attack') {
    combat.attacksPlayedThisTurn += 1;
  }

  // Poderes e cartas com Esgota vão para a pilha de esgotadas!
  if (card.exhaust || card.type === 'power') {
    combat.exhaustPile.push(card);
    if (card.type === 'power') {
      combat.activePowers.push({ id: card.id, name: card.name });
    }
  } else {
    combat.discardPile.push(card);
  }

  // Triggers de combo (relíquias & poderes)
  if (!checkVictory(combat, events)) {
    const relics = getRelicObjs(combat.run);
    if (card.type === 'attack' && combat.attacksPlayedThisTurn % 3 === 0) {
      const aoeAmt = relics.reduce((a, r) => a + (r.hook?.every3AttacksAoE || 0), 0);
      if (aoeAmt > 0) {
        events.push({ kind: 'relicProc', name: 'Insígnia Carmesim', text: 'COMBO x3!' });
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
        events.push({ kind: 'relicProc', name: 'Capacitor Voltaico', text: `+${capEnergy} MANA!` });
        events.push({ kind: 'playerEnergy', amount: capEnergy });
      }
    }
    if (!checkVictory(combat, events)) applyEnemyTraits(combat, card, events);
  }

  return { ok: true, card, events };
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

export function usePotion(combat, potionIndex, enemyUid = null, rng = Math.random) {
  if (combat.phase !== 'player') return { ok: false, reason: 'Não é seu turno.' };
  const potions = combat.run.potions || [];
  if (potionIndex < 0 || potionIndex >= potions.length) {
    return { ok: false, reason: 'Poção inválida.' };
  }
  const potionId = potions[potionIndex];
  const potion = POTION_MAP[potionId];
  if (!potion) return { ok: false, reason: 'Poção desconhecida.' };

  potions.splice(potionIndex, 1);
  const targetObj = enemyUid
    ? combat.enemies.find((e) => e.uid === enemyUid && e.hp > 0)
    : combat.enemies[combat.selectedEnemyIndex]?.hp > 0
      ? combat.enemies[combat.selectedEnemyIndex]
      : combat.enemies.find((e) => e.hp > 0);

  const events = newEvents(combat);
  events.push({ kind: 'potionUsed', potionId: potion.id, name: potion.name, fx: potion.fx });
  combat.log.push(`Usou ${potion.name}`);
  resolveEffects(combat, potion.effects, 'arcane', potion.target, targetObj?.uid || null, events, rng, {
    ignoreRelics: true,
    cardFx: potion.fx,
  });
  checkVictory(combat, events);
  return { ok: true, potion, events };
}

export function activateLimitBreak(combat, rng = Math.random) {
  if (combat.phase !== 'player') return { ok: false, reason: 'Não é seu turno.' };
  if (combat.run.limit < combat.run.maxLimit) return { ok: false, reason: 'LIMIT ainda não carregou.' };

  combat.run.limit = 0;
  const events = newEvents(combat);
  events.push({ kind: 'limitBreak', name: combat.hero.limitName, heroId: combat.hero.id });
  combat.log.push(`LIMIT BREAK: ${combat.hero.limitName}!`);
  resolveEffects(combat, combat.hero.limitEffects, 'arcane', 'all', null, events, rng, {
    ignoreRelics: true,
    cardFx: 'ult',
  });
  checkVictory(combat, events);
  return { ok: true, events };
}

function checkVictory(combat, events) {
  if (combat.phase === 'won') return true;
  const alive = combat.enemies.filter((e) => e.hp > 0);
  if (alive.length === 0) {
    combat.phase = 'won';
    const postHeal = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.postCombatHeal || 0), 0);
    if (postHeal > 0) {
      combat.run.hp = Math.min(combat.run.maxHp, combat.run.hp + postHeal);
    }
    events.push({ kind: 'combatWon', floor: combat.stage.floor });
    combat.log.push(`Vitória na Fase ${combat.stage.floor}!`);
    return true;
  }
  if (!combat.enemies[combat.selectedEnemyIndex] || combat.enemies[combat.selectedEnemyIndex].hp <= 0) {
    combat.selectedEnemyIndex = combat.enemies.findIndex((e) => e.hp > 0);
  }
  return false;
}

export function endPlayerTurn(combat, rng = Math.random) {
  if (combat.phase !== 'player') return { ok: false, events: [] };
  const events = newEvents(combat);

  // Efeito de fim de turno das relíquias / armadura automática
  const zeroBlockBonus = getRelicObjs(combat.run).reduce((a, r) => a + (r.hook?.endTurnZeroBlock || 0), 0);
  if (combat.player.block === 0 && zeroBlockBonus > 0) {
    combat.player.block += zeroBlockBonus;
    events.push({ kind: 'playerBlock', amount: zeroBlockBonus });
  }
  if (combat.player.status.plated > 0) {
    combat.player.block += combat.player.status.plated;
    events.push({ kind: 'playerBlock', amount: combat.player.status.plated });
  }

  // Descarta a mão
  while (combat.hand.length > 0) {
    combat.discardPile.push(combat.hand.pop());
  }

  // DoTs no jogador (Queimadura & Sangramento)
  for (const dot of ['burn', 'bleed']) {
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

  // Turno dos inimigos
  combat.phase = 'enemy';
  // Debuffs recebidos AGORA precisam durar o próximo turno; só os antigos decaem no fim da rodada
  const oldDebuffs = ['vulnerable', 'weak'].filter((k) => combat.player.status[k] > 0);
  // O Escudo antigo cai para todos antes de agirem, senão o Escudo dado a aliados sumiria na vez deles
  for (const enemy of combat.enemies) enemy.block = 0;

  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0) continue;

    if (enemy.regen > 0 && enemy.hp < enemy.maxHp) {
      const heal = Math.min(enemy.regen, enemy.maxHp - enemy.hp);
      enemy.hp += heal;
      events.push({ kind: 'enemyHeal', enemyUid: enemy.uid, amount: heal });
    }

    for (const dot of ['burn', 'bleed']) {
      if (enemy.status[dot] > 0 && enemy.hp > 0) {
        const d = enemy.status[dot];
        enemy.hp = Math.max(0, enemy.hp - d);
        enemy.status[dot] = Math.max(0, d - 1);
        events.push({ kind: 'enemyDamage', enemyUid: enemy.uid, amount: d, blocked: 0, dot, fx: dot === 'burn' ? 'fire' : 'slash' });
        if (enemy.hp <= 0) {
          handleEnemyKilled(combat, enemy, events);
        } else {
          checkBossPhase2(combat, enemy, events);
        }
      }
    }
    if (enemy.hp <= 0) continue;

    if (enemy.broken) {
      enemy.broken = false;
      enemy.brokenTurns = 0;
      // Cada BREAK deixa o inimigo mais resistente ao próximo (impede atordoar para sempre)
      enemy.breakCount += 1;
      enemy.maxPosture += enemy.breakCount;
      enemy.posture = enemy.maxPosture;
      if (enemy.status.vulnerable > 0) enemy.status.vulnerable--;
      if (enemy.status.weak > 0) enemy.status.weak--;
      advanceIntent(enemy, rng);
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
        if (dmg > 0) {
          combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + 8);
        }
        events.push({
          kind: 'playerDamage',
          amount: dmg,
          blocked,
          enemyUid: enemy.uid,
          label: intent.label,
          heavy: intent.kind === 'heavy',
          hitIndex: h,
        });

        // Espinhos devolvem dano ao atacante!
        if (combat.player.status.thorns > 0 && enemy.hp > 0) {
          const thornsDmg = combat.player.status.thorns;
          applyDamageToEnemy(combat, enemy, thornsDmg, 'slash', events, {
            rawDirectDamage: true,
            fx: 'shield',
          });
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

    if (enemy.hp > 0) {
      advanceIntent(enemy, rng);
    }

    if (combat.run.hp <= 0) {
      combat.phase = 'lost';
      events.push({ kind: 'combatLost' });
      combat.log.push('Você caiu em batalha...');
      return { ok: true, events };
    }
  }

  if (checkVictory(combat, events)) {
    return { ok: true, events };
  }

  // Novo turno do jogador
  combat.turn += 1;
  combat.phase = 'player';
  combat.cardsPlayedThisTurn = 0;
  combat.attacksPlayedThisTurn = 0;

  if (combat.player.status.fortify > 0) {
    combat.player.status.fortify -= 1;
  } else {
    combat.player.block = 0;
  }

  combat.player.energy = combat.player.maxEnergy;
  for (const k of oldDebuffs) {
    if (combat.player.status[k] > 0) combat.player.status[k]--;
  }

  if (combat.player.status.arcaneFlow > 0) {
    const bonusLim = combat.player.status.arcaneFlow * 10;
    combat.run.limit = Math.min(combat.run.maxLimit, combat.run.limit + bonusLim);
    events.push({ kind: 'limitGain', amount: bonusLim });
  }

  drawCards(combat, getDrawCount(combat), rng);
  events.push({ kind: 'newTurn', turn: combat.turn });
  return { ok: true, events };
}

export function generateRewards(run, stage, rng = Math.random) {
  const goldRelic = getRelicObjs(run).reduce((a, r) => a + (r.hook?.bonusGold || 0), 0);
  const baseGold = stage.type === 'boss' ? 60 : stage.type === 'elite' ? 42 : 26;
  const gold = baseGold + Math.floor(rng() * 14) + goldRelic;

  const pool = CARDS.filter((c) => c.rarity !== 'starter' && (c.hero === 'any' || c.hero === run.heroId));
  const weights = {
    common: 48,
    uncommon: 34,
    rare: stage.type === 'boss' ? 40 : 16,
    legendary: stage.type === 'boss' ? 20 : stage.floor >= 5 ? 7 : 2,
  };

  const picks = [];
  const used = new Set();
  for (let i = 0; i < 3; i++) {
    const candidates = pool.filter((c) => !used.has(c.id));
    if (candidates.length === 0) break;
    const total = candidates.reduce((s, c) => s + (weights[c.rarity] || 10), 0);
    let roll = rng() * total;
    let chosen = candidates[0];
    for (const c of candidates) {
      roll -= weights[c.rarity] || 10;
      if (roll <= 0) {
        chosen = c;
        break;
      }
    }
    used.add(chosen.id);
    const upgraded = stage.floor >= 5 && rng() < 0.25;
    let edition = 'base';
    const edRoll = rng();
    const edBonus = stage.type === 'boss' ? 0.25 : stage.type === 'elite' ? 0.14 : 0;
    if (edRoll < 0.06 + edBonus * 0.35) edition = 'polychrome';
    else if (edRoll < 0.16 + edBonus * 0.6) edition = 'holo';
    else if (edRoll < 0.30 + edBonus * 0.8) edition = 'foil';
    else if (edRoll < 0.37 + edBonus * 0.4 && chosen.cost > 0) edition = 'runic';
    picks.push(instantiateCard(chosen.id, upgraded, run.uidCounter, usefulEdition(chosen, edition)));
  }

  let relic = null;
  const wantRelic = stage.type === 'boss' || stage.type === 'elite' || (stage.floor >= 2 && rng() < 0.08);
  if (wantRelic) {
    const available = RELICS.filter((r) => r.rarity !== 'starter' && !run.relics.includes(r.id));
    if (available.length > 0) {
      relic = available[Math.floor(rng() * available.length)];
    }
  }

  let potion = null;
  const hasBeltRoom = (run.potions || []).length < (run.maxPotions || 3);
  const wantPotion = hasBeltRoom && (stage.type === 'boss' || stage.type === 'elite' || rng() < 0.48);
  if (wantPotion) {
    potion = POTIONS[Math.floor(rng() * POTIONS.length)];
  }

  return {
    gold,
    cards: picks,
    relic,
    potion,
    campAfter: Boolean(stage.campAfter),
    afterNode: stage.afterNode || (stage.campAfter ? 'crossroads' : null),
  };
}

export function generateShopInventory(run, floor = 0, rng = Math.random) {
  const pool = shuffle(
    CARDS.filter((c) => c.rarity !== 'starter' && (c.hero === 'any' || c.hero === run.heroId)),
    rng
  );
  const rarityPrices = { common: 38, uncommon: 56, rare: 82, legendary: 115 };
  const cards = pool.slice(0, 4).map((c, idx) => {
    const upgraded = floor >= 4 && idx === 0;
    const edition = idx === 0 ? 'holo' : idx === 2 ? 'foil' : idx === 3 && rng() < 0.45 ? 'polychrome' : 'base';
    const card = instantiateCard(c.id, upgraded, run.uidCounter, usefulEdition(c, edition));
    const edPremium = { polychrome: 32, holo: 22, foil: 14 }[card.edition] || 0;
    const basePrice = (rarityPrices[c.rarity] || 45) + (upgraded ? 18 : 0) + edPremium;
    const sale = idx === 1;
    const price = sale ? Math.round(basePrice * 0.65) : basePrice;
    return { card, price, sale, sold: false };
  });

  const availRelics = shuffle(
    RELICS.filter((r) => r.rarity !== 'starter' && !run.relics.includes(r.id)),
    rng
  );
  const relics = availRelics.slice(0, 2).map((r) => ({
    relic: r,
    price: r.price || 90,
    sold: false,
  }));

  const availPotions = shuffle([...POTIONS], rng);
  const potions = availPotions.slice(0, 2).map((p) => ({
    potion: p,
    price: p.price || 38,
    sold: false,
  }));

  const removePrice = 45 + (run.cardRemovals || 0) * 15;
  return { cards, relics, potions, removePrice, removedThisVisit: false };
}
