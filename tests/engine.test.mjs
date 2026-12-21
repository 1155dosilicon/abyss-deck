// Teste automatizado completo do motor puro — Abyss Deck
import assert from 'node:assert/strict';
import { CARDS, CARD_MAP, instantiateCard } from '../src/data/cards.js';
import { ENEMY_MAP } from '../src/data/enemies.js';
import { HEROES } from '../src/data/heroes.js';
import { POTIONS, POTION_MAP } from '../src/data/potions.js';
import { RELICS } from '../src/data/relics.js';
import { PROTOTYPE_STAGES, resolveStage } from '../src/data/stages.js';
import {
  activateLimitBreak,
  computeDamageBreakdown,
  createRun,
  endPlayerTurn,
  generateRewards,
  generateShopInventory,
  playCard,
  previewCardImpact,
  previewIncomingDamage,
  startCombat,
  usePotion,
} from '../src/engine/combat.js';
import { buildStageFromMapNode, generateActMap, getReachableNodeIds } from '../src/engine/mapgen.js';

// 1. Verifica integridade das 10 fases de protótipo (0..9)
assert.equal(PROTOTYPE_STAGES.length, 10, 'Deve haver exatamente 10 fases de protótipo (0..9)');
for (let f = 0; f < 10; f++) {
  const st = resolveStage(f);
  assert.equal(st.floor, f);
  assert.equal(st.endless, false);
  for (const eid of st.enemies) {
    assert.ok(ENEMY_MAP[eid], `Inimigo inválido na fase ${f}: ${eid}`);
  }
}

// 2. Verifica modo infinito (10..9999)
for (const f of [10, 11, 12, 25, 99, 500, 9999]) {
  const st = resolveStage(f);
  assert.equal(st.floor, f);
  assert.equal(st.endless, true);
  assert.ok(st.enemies.length >= 1);
  assert.ok(st.hpScale > 1 && st.dmgScale > 1);
  assert.ok(st.affixes.length >= 1);
}

// 3. Override modular JSON
const custom = { 0: { name: 'Teste Mod', biome: 'forge', type: 'elite', enemies: ['goblin_king'], affixes: ['enraged'] } };
const modStage = resolveStage(0, custom);
assert.equal(modStage.isCustom, true);
assert.equal(modStage.name, 'Teste Mod');
assert.deepEqual(modStage.enemies, ['goblin_king']);

// 4. Integridade do catálogo (40+ cartas, 15 relíquias, 6 poções)
assert.ok(CARDS.length >= 40, `Esperado >= 40 cartas, encontrado ${CARDS.length}`);
assert.ok(RELICS.length >= 15, `Esperado >= 15 relíquias, encontrado ${RELICS.length}`);
assert.ok(POTIONS.length >= 6, `Esperado >= 6 poções, encontrado ${POTIONS.length}`);
for (const c of CARDS) {
  assert.ok(c.art, `Carta ${c.id} sem art`);
  const inst = instantiateCard(c.id, true);
  assert.equal(inst.upgraded, true);
}
for (const h of HEROES) {
  assert.equal(h.starterDeck.length, 10);
  assert.ok(POTION_MAP[h.starterPotion], `Poção inicial inválida em ${h.id}`);
  for (const cid of h.starterDeck) {
    assert.ok(CARD_MAP[cid], `Carta inicial ausente: ${cid}`);
  }
}

// 5. Bugfix: Cartas de Poder (type: 'power') DEVEM ir para exhaustPile e não discardPile!
{
  const run = createRun('swordsman', 0);
  const combat = startCombat(run, 0);
  const powerCard = instantiateCard('battle_trance', false, run.uidCounter);
  combat.hand.push(powerCard);
  const res = playCard(combat, powerCard.uid);
  assert.equal(res.ok, true);
  assert.ok(combat.exhaustPile.some((c) => c.uid === powerCard.uid), 'Poder deve ir para exhaustPile');
  assert.ok(!combat.discardPile.some((c) => c.uid === powerCard.uid), 'Poder não deve voltar ao discardPile');
  assert.ok(combat.player.status.strength >= 3, 'Insígnia Carmesim (+1) + Fúria da Lâmina (+2) = 3 Força');
}

// 6. Poções (Óleo de Ruptura causa BREAK imediato em inimigo com 2 de Postura!)
{
  const run = createRun('swordsman', 0);
  run.potions = ['breaker_oil'];
  const combat = startCombat(run, 0);
  assert.equal(combat.enemies[0].posture, 2);
  const pRes = usePotion(combat, 0);
  assert.equal(pRes.ok, true);
  assert.equal(run.potions.length, 0);
  assert.equal(combat.enemies[0].broken, true, 'Óleo de Ruptura deve quebrar postura 2 instantaneamente');
  assert.equal(combat.enemies[0].currentIntent.kind, 'stunned');
}

// 7. Bastião (retém Escudo no próximo turno) + Espinhos (devolve dano ao atacante!)
{
  const run = createRun('guardian', 0);
  const combat = startCombat(run, 0);
  const enemy = combat.enemies[0];
  enemy.currentIntent = { kind: 'attack', value: 6, label: 'Teste' };
  const bastion = instantiateCard('eternal_bastion', false, run.uidCounter);
  combat.hand.push(bastion);
  playCard(combat, bastion.uid);
  const hpBeforeThorns = enemy.hp;
  const blkBeforeTurn = combat.player.block; // 10 (Iron Heart) + 14 (Bastion) = 24
  assert.equal(blkBeforeTurn, 24);
  endPlayerTurn(combat);
  assert.ok(enemy.hp < hpBeforeThorns, 'Espinhos do Coração de Ferro deve causar dano de volta ao atacante');
  assert.ok(combat.player.block > 0, 'Bastião deve reter o escudo restante no início do novo turno!');
}

// 8. Preview tático (previewCardImpact + previewIncomingDamage) & Sangria Fatal (detonateStatus)
{
  const run = createRun('swordsman', 0);
  const combat = startCombat(run, 0);
  const enemy = combat.enemies[0];
  enemy.status.bleed = 6;
  const detCard = instantiateCard('crimson_execution', false, run.uidCounter);
  const impact = previewCardImpact(combat, detCard, enemy);
  assert.equal(impact.targets.length, 1);
  assert.ok(impact.targets[0].totalDamage >= 18, 'Preview deve incluir dano base + 2x Sangramento');

  const inc = previewIncomingDamage(combat);
  assert.ok(typeof inc.totalDamage === 'number' && typeof inc.unblockedDamage === 'number');

  combat.hand.push(detCard);
  playCard(combat, detCard.uid, enemy.uid);
  assert.equal(enemy.status.bleed, 0, 'Sangramento deve ser detonado e zerado');
}

// 9. Fase 2 de Chefe (dispara ao cair <= 50% HP)
{
  const run = createRun('arcanist', 3);
  const combat = startCombat(run, 3);
  const boss = combat.enemies[0];
  assert.equal(boss.id, 'goblin_king');
  assert.equal(boss.phase2Triggered, false);
  boss.hp = Math.floor(boss.maxHp * 0.55);
  const meteor = instantiateCard('astral_meteor', true, run.uidCounter);
  combat.player.energy = 5;
  combat.hand.push(meteor);
  const res = playCard(combat, meteor.uid, boss.uid);
  assert.equal(res.ok, true);
  assert.equal(boss.phase2Triggered, true, 'Chefe deve ativar Fase 2 ao cair abaixo de 50% HP');
  assert.ok(res.events.some((e) => e.kind === 'bossPhase2'));
}

// 10. Limit Break + Recompensas + Inventário da Loja
{
  const run = createRun('arcanist', 0);
  const combat = startCombat(run, 0);
  combat.run.limit = 100;
  const limRes = activateLimitBreak(combat);
  assert.equal(limRes.ok, true);
  assert.equal(combat.run.limit, 0);

  for (let f = 0; f <= 15; f++) {
    const st = resolveStage(f);
    const rew = generateRewards(run, st);
    assert.ok(rew.gold > 0);
    assert.equal(rew.cards.length, 3);
  }

  const shop = generateShopInventory(run, 4);
  assert.equal(shop.cards.length, 4);
  assert.equal(shop.relics.length, 2);
  assert.equal(shop.potions.length, 2);
  assert.equal(shop.removePrice, 45);
}

// 11. Gerador de Mapa Ramificado estilo Slay the Spire (Atos 1..4)
{
  for (let act = 1; act <= 4; act++) {
    const map = generateActMap(act, 4242);
    const row0Active = map.grid[0].filter((n) => n.active);
    assert.ok(row0Active.length >= 2, `Ato ${act} deve ter múltiplos caminhos iniciais`);
    assert.ok(map.grid[4].filter((n) => n.active).every((n) => n.type === 'treasure'), 'Linha 4 deve ser Tesouro');
    assert.ok(map.grid[map.rows - 1].filter((n) => n.active).every((n) => n.type === 'rest'), 'Penúltima linha deve ser Fogueira');
    // Verifica ausência de arestas cruzadas
    for (let y = 0; y < map.rows - 1; y++) {
      for (let x = 0; x < map.cols - 1; x++) {
        const rightCross = map.grid[y][x].edges.includes(x + 1) && map.grid[y][x + 1].edges.includes(x);
        assert.equal(rightCross, false, `Arestas cruzadas detectadas no Ato ${act}, linha ${y}`);
      }
    }
    const reach0 = getReachableNodeIds(map);
    assert.equal(reach0.length, row0Active.length);
    const stage = buildStageFromMapNode(map, row0Active[0], 1);
    assert.ok(stage.enemies.length >= 1);
  }
}

// 12. Edições Balatro (Foil / Holo / Polychrome / Runic) & Breakdown Passo-a-Passo
{
  const run = createRun('swordsman', 0);
  const combat = startCombat(run, 0);
  const enemy = combat.enemies[0];

  const runicCard = instantiateCard('crimson_rend', false, run.uidCounter, 'runic');
  assert.equal(runicCard.cost, 1, 'Edição Rúnica deve reduzir custo de 2 para 1');

  const holoBrk = computeDamageBreakdown(10, 'slash', combat, enemy, { edition: 'holo' });
  assert.ok(holoBrk.mult >= 1.6, 'Holo (×1.35) + Fraqueza Corte (×1.25) deve multiplicar corretamente');
  assert.ok(holoBrk.steps.some((s) => s.label === 'HOLO'));

  const polyCard = instantiateCard('strike_slash', false, run.uidCounter, 'polychrome');
  const limitBefore = run.limit;
  combat.hand.push(polyCard);
  playCard(combat, polyCard.uid, enemy.uid);
  assert.ok(run.limit >= limitBefore + 14, 'Carta Prismática deve conceder +4 base + 10 LIMIT extra');
}

// 13. Regressões: debuffs duram, totem protege, BREAK escala, snapshots e fim dos combos infinitos
{
  const run = createRun('swordsman', 0);
  const combat = startCombat(run, 0);
  const enemy = combat.enemies[0];
  enemy.currentIntent = { kind: 'attack', value: 1, label: 'T', debuff: { status: 'weak', value: 1 } };
  endPlayerTurn(combat);
  assert.equal(combat.player.status.weak, 1, 'Fraqueza 1 deve valer durante o próximo turno do jogador');
  enemy.currentIntent = { kind: 'block', value: 1, label: 'T' };
  endPlayerTurn(combat);
  assert.equal(combat.player.status.weak, 0, 'Fraqueza deve expirar depois de um turno');
}
{
  const run = createRun('swordsman', 0);
  const combat = startCombat(run, { floor: 1, name: 'T', biome: 'forest', type: 'combat', enemies: ['goblin_shaman', 'goblin_scout'] });
  combat.enemies[0].currentIntent = { kind: 'blockAll', value: 8, label: 'Totem' };
  combat.enemies[1].currentIntent = { kind: 'attack', value: 1, label: 'T' };
  endPlayerTurn(combat);
  assert.equal(combat.enemies[1].block, 8, 'Escudo do Totem deve durar até o turno do jogador');
}
{
  const run = createRun('swordsman', 0);
  run.potions = ['breaker_oil'];
  const combat = startCombat(run, 0);
  usePotion(combat, 0);
  endPlayerTurn(combat);
  assert.equal(combat.enemies[0].broken, false);
  assert.equal(combat.enemies[0].maxPosture, 3, 'Postura deve crescer após cada BREAK');
}
{
  const run = createRun('swordsman', 0);
  const combat = startCombat(run, 0);
  const enemy = combat.enemies[0];
  const start = enemy.hp;
  const fang = instantiateCard('twin_fang', false, run.uidCounter);
  combat.hand.push(fang);
  const hits = playCard(combat, fang.uid).events.filter((e) => e.kind === 'enemyDamage');
  const hpAt = hits.map((h) => h.snap.enemies[0].hp);
  assert.ok(hpAt[0] < start && hpAt[1] < hpAt[0], 'Cada golpe deve fotografar o HP daquele instante');
}
{
  // Nenhuma carta que gera Mana pode voltar ao ciclo (combo infinito)
  for (const c of CARDS) {
    for (const v of [instantiateCard(c.id), instantiateCard(c.id, true)]) {
      if (v.effects.some((e) => e.kind === 'energy')) assert.ok(v.exhaust, `${v.name} gera Mana e precisa Esgotar`);
    }
  }
  const run = createRun('guardian', 0);
  for (let i = 0; i < 300; i++) {
    for (const c of generateRewards(run, resolveStage(3)).cards) assert.notEqual(c.rarity, 'curse');
  }
}

console.log('✅ Todos os testes (13 suítes — Spire Map + Balatro Editions + Engine) passaram!');
