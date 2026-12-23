// Instanciação, intenções e estimativa de dano dos inimigos.

import { ENEMY_MAP } from '../data/enemies.js';
import { AFFIXES } from '../data/stages.js';
import { emptyStatus } from './status.js';

export const VALID_INTENT_KINDS = ['attack', 'heavy', 'block', 'blockAll', 'buff', 'buffAll'];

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
    status: emptyStatus({
      strength: startStrength,
      thorns: base.trait?.thorns || 0,
    }),
  };
  enemy.currentIntent = computeEnemyIntent(enemy);
  return enemy;
}

/** Chefes seguem o roteiro; inimigos comuns variam, sem repetir o mesmo golpe em seguida. */
export function advanceIntent(enemy, rng) {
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
    return { kind: 'stunned', label: 'Quebrado', desc: 'Atordoado neste turno. Recebe +50% de dano!', value: 0, hits: 0 };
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
