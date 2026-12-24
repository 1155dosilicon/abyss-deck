#!/usr/bin/env node
// CLI headless para agentes de IA e automação — saída JSON limpa e determinística.
// Uso:
//   node scripts/agent-cli.mjs validate
//   node scripts/agent-cli.mjs catalog
//   node scripts/agent-cli.mjs inspect --type=card --id=crimson_rend
//   node scripts/agent-cli.mjs sim --hero=swordsman --fase=4 --seed=42 [--elite] [--diff=normal] [--actions='[...]']
//   node scripts/agent-cli.mjs balance [--hero=todos] [--runs=200] [--diff=normal] [--seed=1]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONQUISTAS, CONQUISTA_MAP } from '../src/data/achievements.js';
import { CARDS, CARD_MAP, ELEMENT_META, instantiateCard } from '../src/data/cards.js';
import { DIFFICULTIES } from '../src/data/difficulty.js';
import { ENEMIES, ENEMY_MAP } from '../src/data/enemies.js';
import { SHRINE_EVENTS } from '../src/data/events.js';
import { HEROES, HERO_MAP } from '../src/data/heroes.js';
import { POTIONS, POTION_MAP } from '../src/data/potions.js';
import { RELICS, RELIC_MAP } from '../src/data/relics.js';
import { FASES, buildStage } from '../src/data/stages.js';
import * as E from '../src/engine/combat.js';
import { VALID_EFFECT_KINDS, VALID_RELIC_HOOKS } from '../src/engine/effects.js';
import { EVENT_ACTIONS } from '../src/engine/events.js';
import { buildStageFromMapNode, generateRunMap, getNodeById, getReachableNodeIds } from '../src/engine/mapgen.js';
import { createRng, pick } from '../src/engine/rng.js';
import { VALID_STATUSES } from '../src/engine/status.js';
import { validateCatalog } from '../src/engine/validate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const cmd = argv[0] || 'help';
  const opts = {};
  for (const raw of argv.slice(1)) {
    if (!raw.startsWith('--')) continue;
    const eq = raw.indexOf('=');
    if (eq === -1) opts[raw.slice(2)] = true;
    else opts[raw.slice(2, eq)] = raw.slice(eq + 1);
  }
  return { cmd, opts };
}

function scorePlay(c, card, enemy, inc) {
  const p = E.previewCardImpact(c, card, enemy);
  let s = 0;
  for (const t of p.targets) {
    const e = c.enemies.find((x) => x.uid === t.uid);
    s += Math.min(t.hpDamage, e.hp) + t.blockAbsorbed * 0.3 + t.postureDrop * 2.5;
    if (t.willKill) s += 14;
    if (t.willBreak && !t.willKill) s += 12;
  }
  s += Math.min(p.totalPlayerBlock, inc.unblockedDamage) * (c.run.hp < c.run.maxHp * 0.4 ? 1.8 : 1.15);
  s += p.totalPlayerHeal * 0.9;
  for (const f of card.effects) {
    if (f.kind === 'energy') s += 8 * f.amount;
    if (f.kind === 'draw') s += 3 * f.amount;
    if (f.kind === 'limit') s += f.amount * 0.15;
    if (f.kind === 'status') {
      const n = f.target === 'all' ? c.enemies.filter((e) => e.hp > 0).length : 1;
      s += f.amount * n * ({ strength: 5, plated: 3, thorns: 2, bleed: 1.6, burn: 1.6, vulnerable: 3, weak: 2.5, comboMaster: 8, arcaneFlow: 10, fortify: 2 }[f.status] || 1);
    }
  }
  return card.cost ? s / card.cost : s + 5;
}

function botFight(run, stage, seed = null) {
  const c = E.startCombat(run, stage, seed != null ? { seed } : null);
  let guard = 0;
  let enemyTurns = 0;
  let stunned = 0;
  while (c.phase === 'player' && guard++ < 60) {
    let plays = 0;
    while (c.phase === 'player' && plays++ < 40) {
      if (run.limit >= run.maxLimit) { E.activateLimitBreak(c); continue; }
      if (run.potions.length && (stage.type !== 'combat' || run.hp < run.maxHp * 0.35)) {
        const i = run.potions.findIndex((p) => p !== 'ruby_potion' || run.hp < run.maxHp - 24);
        if (i >= 0) { E.usePotion(c, i); continue; }
      }
      const inc = E.previewIncomingDamage(c);
      let best = null;
      for (const card of c.hand) {
        if (card.cost > c.player.energy) continue;
        for (const e of card.target === 'enemy' ? c.enemies.filter((x) => x.hp > 0) : [null]) {
          const s = scorePlay(c, card, e, inc);
          if (s > 0.5 && (!best || s > best.s)) best = { s, card, e };
        }
      }
      if (!best) break;
      E.playCard(c, best.card.uid, best.e?.uid);
    }
    if (c.phase !== 'player') break;
    for (const e of c.enemies) if (e.hp > 0) { enemyTurns++; if (e.broken) stunned++; }
    E.endPlayerTurn(c);
  }
  return { combat: c, won: c.phase === 'won', turns: c.turn, stuck: guard >= 60, enemyTurns, stunned };
}

function cmdValidate() {
  const report = validateCatalog({ fileExists: (rel) => fs.existsSync(path.join(ROOT, rel)) });
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}

function cmdCatalog() {
  console.log(JSON.stringify({
    heroes: HEROES.map((h) => ({ id: h.id, name: h.name, maxHp: h.maxHp, starterRelic: h.starterRelic, starterPotion: h.starterPotion })),
    difficulties: DIFFICULTIES.map((d) => ({ id: d.id, name: d.name, hp: d.hp, dmg: d.dmg })),
    elements: Object.keys(ELEMENT_META),
    statuses: VALID_STATUSES,
    effects: VALID_EFFECT_KINDS,
    relicHooks: VALID_RELIC_HOOKS,
    eventActions: Object.keys(EVENT_ACTIONS),
    stages: FASES.map((f) => ({ n: f.n, name: f.name, biome: f.biome, type: f.type, elite: Boolean(f.elite) })),
    counts: {
      cards: CARDS.length,
      enemies: ENEMIES.length,
      relics: RELICS.length,
      potions: POTIONS.length,
      events: SHRINE_EVENTS.length,
    },
    ids: {
      cards: CARDS.map((c) => c.id),
      enemies: ENEMIES.map((e) => e.id),
      relics: RELICS.map((r) => r.id),
      potions: POTIONS.map((p) => p.id),
      events: SHRINE_EVENTS.map((ev) => ev.id),
      achievements: CONQUISTAS.map((c) => c.id),
    },
  }, null, 2));
}

function cmdInspect(opts) {
  const maps = {
    card: CARD_MAP,
    enemy: ENEMY_MAP,
    relic: RELIC_MAP,
    potion: POTION_MAP,
    hero: HERO_MAP,
    achievement: CONQUISTA_MAP,
    event: Object.fromEntries(SHRINE_EVENTS.map((e) => [e.id, e])),
  };
  const item = maps[opts.type]?.[opts.id];
  if (!item) {
    console.error(JSON.stringify({ ok: false, error: `Não encontrado: ${opts.type}/${opts.id}` }));
    process.exit(1);
  }
  console.log(JSON.stringify(item, null, 2));
}

function cmdSim(opts) {
  const heroId = opts.hero || 'swordsman';
  const fase = Number(opts.fase || 1);
  const seed = Number(opts.seed || 42);
  const diff = opts.diff || 'normal';
  const stage = buildStage(fase, { elite: Boolean(opts.elite), sorteio: createRng(seed)() });
  const run = E.createRun(heroId, fase, diff, seed);

  let result;
  if (opts.actions) {
    const actions = JSON.parse(opts.actions);
    const { combat, results } = E.replayCombat(run, stage, actions, seed);
    result = { combat, results, won: combat.phase === 'won', turns: combat.turn, stuck: false };
  } else {
    result = botFight(run, stage, seed);
  }

  const c = result.combat;
  console.log(JSON.stringify({
    seed: c.seed,
    heroId,
    difficulty: diff,
    stage: { floor: stage.floor, name: stage.name, type: stage.type, enemies: stage.enemies, affixes: stage.affixes },
    phase: c.phase,
    won: result.won,
    stuck: result.stuck,
    turns: c.turn,
    hp: `${c.run.hp}/${c.run.maxHp}`,
    stats: c.stats,
    snapshot: E.snapshotCombat(c),
    actionCount: c.actionLog.length,
    actionLog: c.actionLog,
  }, null, 2));
}

function cmdBalance(opts) {
  const heroes = opts.hero && opts.hero !== 'todos' ? [opts.hero] : HEROES.map((h) => h.id);
  const runs = Number(opts.runs || 200);
  const diff = opts.diff || 'normal';
  const baseSeed = Number(opts.seed || 1);
  const ordem = ['common', 'uncommon', 'rare', 'legendary'];

  const summary = {};
  for (const h of heroes) {
    const died = {};
    const reached = Array(11).fill(0);
    const turns = { combat: [], elite: [], boss: [] };
    let wins = 0; let stuck = 0; let hpFinal = 0; let deckSum = 0; let enemyTurns = 0; let stunned = 0;

    for (let r = 0; r < runs; r++) {
      const seed = baseSeed + r * 997 + h.charCodeAt(0) * 13;
      const rng = createRng(seed);
      const run = E.createRun(h, 0, diff, seed);
      const map = generateRunMap(run.mapSeed);
      let alive = true;
      const upgrade = () => {
        const u = run.deck.map((c, i) => [c, i]).filter(([c]) => !c.upgraded && c.upgrade);
        if (u.length) { const [c, i] = pick(u, rng); run.deck[i] = instantiateCard(c.id, true, run.uidCounter, c.edition); }
      };
      const addRelic = () => {
        const a = RELICS.filter((x) => x.rarity !== 'starter' && !run.relics.includes(x.id));
        if (a.length) run.relics.push(pick(a, rng).id);
      };

      while (alive) {
        const nos = getReachableNodeIds(map).map((id) => getNodeById(map, id));
        if (!nos.length) break;
        const hp = run.hp / run.maxHp;
        let node = pick(nos, rng);
        if (hp < 0.55) node = nos.find((n) => n.type === 'rest') || node;
        if (node.type === 'elite' && hp < 0.7) node = nos[0];
        map.currentNodeId = node.id;
        run.floor = node.fase;

        if (node.kind === 'fase') {
          reached[node.fase]++;
          const stage = buildStageFromMapNode(node);
          const f = botFight(run, stage);
          turns[node.type].push(f.turns);
          enemyTurns += f.enemyTurns;
          stunned += f.stunned;
          if (f.stuck) stuck++;
          if (!f.won) {
            alive = false;
            const k = `F${node.fase}:${stage.enemies.join('+')}`;
            died[k] = (died[k] || 0) + 1;
            break;
          }
          const rw = E.generateRewards(run, stage, rng);
          run.gold += rw.gold;
          if (rw.relic) run.relics.push(rw.relic.id);
          if (rw.potion && run.potions.length < 3) run.potions.push(rw.potion.id);
          run.deck.push(rw.cards.sort((a, b) => ordem.indexOf(b.rarity) - ordem.indexOf(a.rarity))[0]);
          if (node.type === 'boss') run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * E.CURA_CHEFE));
        } else if (node.type === 'rest') {
          if (hp < 0.65) run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * E.CURA_FOGUEIRA));
          else upgrade();
        } else if (node.type === 'treasure') {
          run.gold += 45; addRelic();
        } else if (node.type === 'shop') {
          const s = E.generateShopInventory(run, run.floor, rng);
          for (const it of s.relics) if (run.gold >= it.price) { run.gold -= it.price; run.relics.push(it.relic.id); }
          if (run.gold >= s.removePrice) {
            run.gold -= s.removePrice;
            const i = run.deck.findIndex((c) => c.rarity === 'starter');
            if (i >= 0) run.deck.splice(i, 1);
          }
        } else if (hp < 0.5) {
          run.hp += Math.round(run.maxHp * 0.25);
        } else {
          upgrade();
        }
      }
      if (alive) { wins++; hpFinal += run.hp; deckSum += run.deck.length; }
    }

    const avg = (a) => Number((a.reduce((x, y) => x + y, 0) / (a.length || 1)).toFixed(2));
    const pct = (n) => Number(((n / runs) * 100).toFixed(1));
    summary[h] = {
      winRatePct: pct(wins),
      reachedPct: { f4: pct(reached[4]), f5: pct(reached[5]), f7: pct(reached[7]), f8: pct(reached[8]), f10: pct(reached[10]) },
      avgTurns: { combat: avg(turns.combat), elite: avg(turns.elite), boss: avg(turns.boss) },
      stunnedEnemyTurnsPct: Number(((stunned / (enemyTurns || 1)) * 100).toFixed(1)),
      avgFinalHp: Number((hpFinal / (wins || 1)).toFixed(1)),
      avgFinalDeck: Number((deckSum / (wins || 1)).toFixed(1)),
      stuck,
      topDeaths: Object.entries(died).sort((a, b) => b[1] - a[1]).slice(0, 5),
    };
  }

  console.log(JSON.stringify({ difficulty: diff, runs, seed: baseSeed, summary }, null, 2));
}

const { cmd, opts } = parseArgs(process.argv.slice(2));
if (cmd === 'validate') cmdValidate();
else if (cmd === 'catalog') cmdCatalog();
else if (cmd === 'inspect') cmdInspect(opts);
else if (cmd === 'sim') cmdSim(opts);
else if (cmd === 'balance') cmdBalance(opts);
else {
  console.log(JSON.stringify({
    commands: ['validate', 'catalog', 'inspect --type=card --id=...', 'sim --hero=swordsman --fase=4 --seed=42', 'balance --runs=200 --diff=normal --seed=1'],
  }, null, 2));
}
