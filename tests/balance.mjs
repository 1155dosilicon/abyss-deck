// Simulador de balanceamento: um bot guloso joga runs completas (3 Atos).
// Uso: node tests/balance.mjs [heroi] [runs]
import { CARDS, instantiateCard } from '../src/data/cards.js';
import { RELICS } from '../src/data/relics.js';
import * as E from '../src/engine/combat.js';
import { buildStageFromMapNode, generateActMap, getNodeById, getReachableNodeIds } from '../src/engine/mapgen.js';

const heroes = process.argv[2] ? [process.argv[2]] : ['swordsman', 'arcanist', 'guardian'];
// TUNE='{"h":[1,1,1],"d":[1,1,1],"b":1}' testa multiplicadores por ato sem editar os dados
const TUNE = process.env.TUNE ? JSON.parse(process.env.TUNE) : null;
const RUNS = Number(process.argv[3] || 200);
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const T = { enemyTurns: 0, stunned: 0 };

function score(c, card, enemy) {
  const p = E.previewCardImpact(c, card, enemy);
  const inc = E.previewIncomingDamage(c);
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

function fight(run, stage) {
  const c = E.startCombat(run, stage);
  let guard = 0;
  while (c.phase === 'player' && guard++ < 60) {
    let plays = 0;
    while (c.phase === 'player' && plays++ < 40) {
      if (run.limit >= run.maxLimit) { E.activateLimitBreak(c); continue; }
      if (run.potions.length && (stage.type !== 'combat' || run.hp < run.maxHp * 0.35)) {
        const i = run.potions.findIndex((p) => p !== 'ruby_potion' || run.hp < run.maxHp - 24);
        if (i >= 0) { E.usePotion(c, i); continue; }
      }
      let best = null;
      for (const card of c.hand) {
        if (card.cost > c.player.energy) continue;
        for (const e of card.target === 'enemy' ? c.enemies.filter((x) => x.hp > 0) : [null]) {
          const s = score(c, card, e);
          if (s > 0.5 && (!best || s > best.s)) best = { s, card, e };
        }
      }
      if (!best) break;
      E.playCard(c, best.card.uid, best.e?.uid);
    }
    if (c.phase !== 'player') break;
    for (const e of c.enemies) if (e.hp > 0) { T.enemyTurns++; if (e.broken) T.stunned++; }
    E.endPlayerTurn(c);
  }
  return { won: c.phase === 'won', turns: c.turn, stuck: guard >= 60 };
}

for (const h of heroes) {
  const died = {}; const turns = { combat: [], elite: [], boss: [] }; let wins = 0; let stuck = 0;
  const acts = [0, 0, 0];
  T.enemyTurns = 0; T.stunned = 0;
  for (let r = 0; r < RUNS; r++) {
    const run = E.createRun(h, 0);
    let alive = true;
    for (let act = 1; act <= 3 && alive; act++) {
      run.act = act;
      const map = generateActMap(act, run.mapSeed);
      for (;;) {
        const ids = getReachableNodeIds(map);
        if (!ids.length) break;
        const node = getNodeById(map, rnd(ids));
        map.currentNodeId = node.id;
        run.floor++;
        const upgrade = () => {
          const u = run.deck.map((c, i) => [c, i]).filter(([c]) => !c.upgraded);
          if (u.length) { const [c, i] = rnd(u); run.deck[i] = instantiateCard(c.id, true, run.uidCounter, c.edition); }
        };
        if (['combat', 'elite', 'boss'].includes(node.type)) {
          const stage = buildStageFromMapNode(map, node, run.floor);
          if (TUNE) { stage.hpScale *= TUNE.h[act - 1] * (node.type === 'boss' ? TUNE.b : 1); stage.dmgScale *= TUNE.d[act - 1]; }
          const f = fight(run, stage);
          turns[node.type].push(f.turns);
          if (f.stuck) stuck++;
          if (!f.won) { alive = false; const k = `A${act} ${stage.enemies.join('+')}`; died[k] = (died[k] || 0) + 1; break; }
          const rw = E.generateRewards(run, stage);
          run.gold += rw.gold;
          if (rw.relic) run.relics.push(rw.relic.id);
          if (rw.potion && run.potions.length < 3) run.potions.push(rw.potion.id);
          if (run.deck.length < 24) run.deck.push(rw.cards.sort((a, b) => ['common', 'uncommon', 'rare', 'legendary'].indexOf(b.rarity) - ['common', 'uncommon', 'rare', 'legendary'].indexOf(a.rarity))[0]);
        } else if (node.type === 'rest') {
          if (run.hp < run.maxHp * 0.6) run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.35)); else upgrade();
        } else if (node.type === 'treasure') {
          run.gold += 45; const a = RELICS.filter((x) => x.rarity !== 'starter' && !run.relics.includes(x.id)); if (a.length) run.relics.push(rnd(a).id);
        } else if (node.type === 'shop') {
          const s = E.generateShopInventory(run, run.floor);
          for (const it of s.relics) if (run.gold >= it.price) { run.gold -= it.price; run.relics.push(it.relic.id); }
          if (run.gold >= s.removePrice) { run.gold -= s.removePrice; const i = run.deck.findIndex((c) => c.rarity === 'starter'); if (i >= 0) run.deck.splice(i, 1); }
        } else { if (run.hp < run.maxHp * 0.5) run.hp += Math.round(run.maxHp * 0.25); else upgrade(); }
      }
      if (alive) { acts[act - 1]++; run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.5)); }
    }
    if (alive) wins++;
  }
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / (a.length || 1)).toFixed(1);
  console.log(`${h}: passa Ato1 ${(acts[0] / RUNS * 100).toFixed(0)}% | Ato2 ${(acts[1] / RUNS * 100).toFixed(0)}% | vence ${(wins / RUNS * 100).toFixed(0)}% | turnos comb ${avg(turns.combat)} elite ${avg(turns.elite)} boss ${avg(turns.boss)} | inimigos atordoados ${(T.stunned / T.enemyTurns * 100).toFixed(0)}% | travadas ${stuck}`);
  console.log('   mortes:', Object.entries(died).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}:${v}`).join('  '));
}
