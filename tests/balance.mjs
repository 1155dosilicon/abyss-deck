// Simulador de balanceamento: bots jogam runs completas (10 fases).
// Uso: node tests/balance.mjs [heroi|todos] [runs] [adaptive|easy|normal|hard] [esperto|bom|casual|novato] [seed]
// Com seed o resultado se repete.
// esperto: joga como o bom, mas escolhe carta pela força medida (tests/forca-cartas.json) e resolve loja e eventos de verdade.
// Na dificuldade adaptive cada jogador faz 8 descidas seguidas e o jogo aprende entre elas.
// bom: lê a prévia e escolhe a melhor jogada. casual: erra bastante, mal usa Escudo e poção.
// novato: joga cartas ao acaso até acabar a mana.
import fs from 'node:fs';
import { CARDS, instantiateCard } from '../src/data/cards.js';
import { ajustarAposLuta, nivelAposRun } from '../src/engine/adapt.js';
import * as E from '../src/engine/combat.js';
import { canChooseEvent, eventCardPool, pickRoomEvent, resolveEventChoice } from '../src/engine/events.js';
import { buildStageFromMapNode, generateRunMap, getNodeById, getReachableNodeIds } from '../src/engine/mapgen.js';
import { createRng } from '../src/engine/rng.js';

const heroes = process.argv[2] && process.argv[2] !== 'todos' ? [process.argv[2]] : ['swordsman', 'arcanist', 'guardian'];
const RUNS = Number(process.argv[3] || 200);
const DIFF = process.argv[4] || 'normal';
const NIVEL = process.argv[5] || 'bom';
const ESPERTO = NIVEL === 'esperto';
const { erro, medo } = { esperto: { erro: 0, medo: 1 }, bom: { erro: 0, medo: 1 }, casual: { erro: 0.4, medo: 0.4 }, novato: { erro: 1, medo: 0 } }[NIVEL];
if (process.argv[6]) Math.random = createRng(Number(process.argv[6]));
const errou = () => Math.random() < erro;
const SEGUIDAS = 8;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const T = { enemyTurns: 0, stunned: 0 };

function score(c, card, enemy, inc) {
  const p = E.previewCardImpact(c, card, enemy);
  let s = 0;
  for (const t of p.targets) {
    const e = c.enemies.find((x) => x.uid === t.uid);
    s += Math.min(t.hpDamage, e.hp) + t.blockAbsorbed * 0.3 + t.postureDrop * 2.5;
    if (t.willKill) s += 14;
    if (t.willBreak && !t.willKill) s += 12;
  }
  s += medo * Math.min(p.totalPlayerBlock, inc.unblockedDamage) * (c.run.hp < c.run.maxHp * 0.4 ? 1.8 : 1.15);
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

// Força de cada carta: quanto a vitória muda (em pontos, pela metade) quando se pega em vez de pular.
const FORCA = JSON.parse(fs.readFileSync(new URL('./forca-cartas.json', import.meta.url)));
const forca = (h, c) => (FORCA[h][c.id] ?? 0) + (c.upgraded ? 1 : 0) + (c.edition !== 'base' ? 1.5 : 0);
const melhorCarta = (h, cartas) => cartas.reduce((a, b) => (forca(h, b) > forca(h, a) ? b : a));

const PREFERE = ['sacrificeForRareCard', 'upgradeTwoRandom', 'transformCard', 'demonPact', 'sacrificeForRelic', 'upgradeChosen', 'gambleBlood'];
const CURAM = ['heal50AndLimit', 'heal20', 'potionAndHeal'];
function evento(run) {
  const ev = pickRoomEvent(run);
  run.seenEvents.push(ev.id);
  const abertas = ev.choices.map((c) => c).filter((c) => canChooseEvent(run, c));
  const ordem = run.hp < run.maxHp * 0.55 ? [...CURAM, ...PREFERE] : PREFERE;
  const acao = ordem.find((a) => abertas.some((c) => c.action === a)) || rnd(abertas).action;
  const pool = eventCardPool(run, acao);
  const alvo = pool && (['freeRemoveCard', 'transformCard'].includes(acao) ? pool.find((c) => c.rarity === 'starter') || pool[0] : melhorCarta(run.heroId, pool));
  resolveEventChoice(run, acao, { cardUid: alvo?.uid });
}

function fight(run, stage) {
  const c = E.startCombat(run, stage);
  let guard = 0;
  while (c.phase === 'player' && guard++ < 60) {
    let plays = 0;
    while (c.phase === 'player' && plays++ < 40) {
      if (run.limit >= run.maxLimit) { E.activateLimitBreak(c); continue; }
      if (run.potions.length && (NIVEL === 'bom' || ESPERTO ? stage.type !== 'combat' || run.hp < run.maxHp * 0.35 : run.hp < run.maxHp * 0.3)) {
        const i = run.potions.findIndex((p) => p !== 'ruby_potion' || run.hp < run.maxHp - 24);
        if (i >= 0) { E.usePotion(c, i); continue; }
      }
      const inc = E.previewIncomingDamage(c);
      let best = null;
      for (const card of c.hand) {
        if (card.cost > c.player.energy) continue;
        for (const e of card.target === 'enemy' ? c.enemies.filter((x) => x.hp > 0) : [null]) {
          const s = score(c, card, e, inc);
          if (s > 0.5 && (!best || s > best.s)) best = { s, card, e };
        }
      }
      if (best && errou()) {
        const pode = c.hand.filter((x) => x.cost <= c.player.energy && x.type !== 'status');
        best = pode.length ? { card: rnd(pode), e: rnd(c.enemies.filter((x) => x.hp > 0)) } : null;
      }
      if (!best) break;
      E.playCard(c, best.card.uid, best.e?.uid);
    }
    if (c.phase !== 'player') break;
    for (const e of c.enemies) if (e.hp > 0) { T.enemyTurns++; if (e.broken) T.stunned++; }
    E.endPlayerTurn(c);
  }
  return { won: c.phase === 'won', turns: c.turn, stuck: guard >= 60, dano: c.stats.damageTaken };
}

for (const h of heroes) {
  const died = {};
  const chegou = Array(11).fill(0);
  const turns = { combat: [], elite: [], boss: [] };
  let wins = 0; let stuck = 0; let hpFinal = 0; let baralho = 0;
  T.enemyTurns = 0; T.stunned = 0;
  const porDescida = Array.from({ length: SEGUIDAS }, () => ({ n: 0, v: 0, nivel: 0 }));
  let nivel = null;
  for (let r = 0; r < RUNS; r++) {
    const run = E.createRun(h, 0, DIFF);
    const vez = porDescida[r % SEGUIDAS];
    if (r % SEGUIDAS && nivel !== null) run.nivel = nivel;
    vez.n++;
    vez.nivel += run.nivel;
    const map = generateRunMap(run.mapSeed);
    let alive = true;
    const upgrade = () => {
      const u = run.deck.map((c, i) => [c, i]).filter(([c]) => !c.upgraded);
      if (u.length) { const [c, i] = rnd(u); run.deck[i] = instantiateCard(c.id, true, run.uidCounter, c.edition); }
    };
    const relic = () => { const x = E.sortearReliquia(run); if (x) run.relics.push(x.id); };
    while (alive) {
      const nos = getReachableNodeIds(map).map((id) => getNodeById(map, id));
      if (!nos.length) break;
      // escolhas simples de jogador: fogueira se machucado, elite só com vida
      const hp = run.hp / run.maxHp;
      let node = rnd(nos);
      if (hp < 0.55 && !errou()) node = nos.find((n) => n.type === 'rest') || node;
      if (node.type === 'elite' && hp < 0.7 && !errou()) node = nos[0];
      map.currentNodeId = node.id;
      run.floor = node.fase;
      if (node.kind === 'fase') {
        chegou[node.fase]++;
        const stage = buildStageFromMapNode(node);
        const f = fight(run, stage);
        turns[node.type].push(f.turns);
        if (f.stuck) stuck++;
        if (!f.won) { alive = false; const k = `${node.fase} ${stage.enemies.join('+')}`; died[k] = (died[k] || 0) + 1; break; }
        ajustarAposLuta(run, stage, f.dano);
        const rw = E.generateRewards(run, stage);
        run.gold += rw.gold;
        if (rw.relic) run.relics.push(rw.relic.id);
        if (rw.potion && run.potions.length < 3) run.potions.push(rw.potion.id);
        if (ESPERTO) {
          const c = melhorCarta(h, rw.cards);
          if (forca(h, c) > 0) run.deck.push(c);
        }
        const ordem = ['common', 'uncommon', 'rare', 'legendary'];
        if (!ESPERTO) run.deck.push(errou() ? rnd(rw.cards) : rw.cards.sort((a, b) => ordem.indexOf(b.rarity) - ordem.indexOf(a.rarity))[0]);
        if (node.type === 'boss') run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * E.CURA_CHEFE));
      } else if (node.type === 'rest') {
        if (hp < 0.65) run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * E.CURA_FOGUEIRA)); else upgrade();
      } else if (node.type === 'treasure') {
        run.gold += 22; relic();
      } else if (node.type === 'shop') {
        const s = E.generateShopInventory(run, run.floor);
        for (const it of s.relics) if (run.gold >= it.price) { run.gold -= it.price; run.relics.push(it.relic.id); }
        if (run.gold >= s.removePrice) { run.gold -= s.removePrice; const i = run.deck.findIndex((c) => c.rarity === 'starter'); if (i >= 0) run.deck.splice(i, 1); }
        if (ESPERTO) for (const it of s.cards) if (run.gold >= it.price && forca(h, it.card) >= 4) { run.gold -= it.price; run.deck.push(it.card); }
      } else if (ESPERTO) {
        evento(run);
      } else if (hp < 0.5) run.hp += Math.round(run.maxHp * 0.25); else upgrade();
    }
    nivel = nivelAposRun(run, alive);
    if (alive) { vez.v++; wins++; hpFinal += run.hp; baralho += run.deck.length; }
  }
  const avg = (a) => (a.reduce((x, y) => x + y, 0) / (a.length || 1)).toFixed(1);
  const pct = (n) => `${((n / RUNS) * 100).toFixed(0)}%`;
  console.log(`${h}: vence ${pct(wins)} | chega ${[4, 5, 7, 8, 10].map((n) => `F${n} ${pct(chegou[n])}`).join(' ')} | turnos comb ${avg(turns.combat)} elite ${avg(turns.elite)} chefe ${avg(turns.boss)} | atordoados ${((T.stunned / T.enemyTurns) * 100).toFixed(0)}% | HP final ${(hpFinal / (wins || 1)).toFixed(0)} | travadas ${stuck}`);
  if (DIFF === 'adaptive') console.log(`   descida 1 a ${SEGUIDAS}: ${porDescida.map((d) => `${((d.v / d.n) * 100).toFixed(0)}% (nv ${(d.nivel / d.n).toFixed(1)})`).join('  ')}`);
  console.log('   mortes:', Object.entries(died).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}:${v}`).join('  '));
}
