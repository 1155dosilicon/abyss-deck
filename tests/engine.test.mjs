// Teste automatizado completo do motor puro — Abyss Deck
import { NIVEL_MAX, NIVEL_MIN, ajustarAposLuta, escalaDaRun, nivelAposRun } from '../src/engine/adapt.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS, CARD_MAP, instantiateCard } from '../src/data/cards.js';
import { ENEMY_MAP } from '../src/data/enemies.js';
import { SHRINE_EVENTS } from '../src/data/events.js';
import { HEROES } from '../src/data/heroes.js';
import { POTIONS, POTION_MAP } from '../src/data/potions.js';
import { RELICS } from '../src/data/relics.js';
import { FASES, buildStage } from '../src/data/stages.js';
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
  replayCombat,
  snapshotCombat,
  startCombat,
  usePotion,
} from '../src/engine/combat.js';
import { canChooseEvent, eventCardPool, pickRoomEvent, resolveEventChoice } from '../src/engine/events.js';
import { buildStageFromMapNode, generateRunMap, getNodeById, getReachableNodeIds, rngDaSala } from '../src/engine/mapgen.js';
import { createRng } from '../src/engine/rng.js';
import { validateCatalog } from '../src/engine/validate.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. A run tem exatamente 10 fases, com chefes na 4, 7 e 10
assert.equal(FASES.length, 10, 'A run precisa ter 10 fases');
assert.deepEqual(FASES.map((f) => f.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
assert.deepEqual(FASES.filter((f) => f.type === 'boss').map((f) => f.n), [4, 7, 10]);
for (const f of FASES) {
  for (const grupo of [...f.encontros, ...(f.elite?.encontros || [])]) {
    for (const id of grupo) assert.ok(ENEMY_MAP[id], `Inimigo inválido na fase ${f.n}: ${id}`);
  }
  for (const sorteio of [0, 0.5, 0.999]) assert.ok(buildStage(f.n, { sorteio, elite: true }).enemies.length);
}

// 2. Não existe fase 11: qualquer número fora da faixa cai na primeira ou na última
assert.equal(buildStage(11).floor, 10);
assert.equal(buildStage(9999).floor, 10);
assert.equal(buildStage(0).floor, 1);

// 3. Todo inimigo e todo encontro aparecem em algum lugar da descida
{
  const usados = new Set(FASES.flatMap((f) => [...f.encontros, ...(f.elite?.encontros || [])]).flat());
  for (const id of Object.keys(ENEMY_MAP)) assert.ok(usados.has(id), `${id} nunca aparece`);
}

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
  const run = createRun('arcanist', 4);
  const combat = startCombat(run, 4);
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

  for (let f = 1; f <= 10; f++) {
    const st = buildStage(f);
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

// 11. Mapa: qualquer caminho passa pelas 10 fases, na ordem, e termina
{
  for (let seed = 1; seed <= 300; seed++) {
    const map = generateRunMap(seed);
    const fases = [];
    for (let guarda = 0; guarda < 50; guarda++) {
      const ids = getReachableNodeIds(map);
      if (!ids.length) break;
      const no = getNodeById(map, ids[(seed + guarda) % ids.length]);
      map.currentNodeId = no.id;
      if (no.kind === 'fase') {
        fases.push(no.fase);
        assert.equal(buildStageFromMapNode(no).floor, no.fase);
      }
    }
    assert.deepEqual(fases, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], `seed ${seed}`);
    const paradas = map.steps.filter((p) => p[0].kind === 'parada');
    assert.equal(paradas.length, 9);
    for (const p of paradas) assert.notEqual(p[0].type, p[1].type, 'As duas paradas devem ser diferentes');
    for (const chefe of [4, 7, 10]) {
      const antes = paradas.find((p) => p[0].fase === chefe - 1);
      assert.ok(antes.some((n) => n.type === 'rest'), 'Sempre há fogueira antes do chefe');
    }
    assert.deepEqual(generateRunMap(seed), generateRunMap(seed), 'O mapa depende só da seed');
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
  assert.ok(holoBrk.steps.some((s) => s.label === 'Holográfica'));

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
    for (const c of generateRewards(run, buildStage(4)).cards) assert.notEqual(c.rarity, 'curse');
  }
}

// Regressões achadas na revisão
{
  const luta = (hero, ...inimigos) => {
    const run = createRun(hero, 0);
    run.relics = [];
    const c = startCombat(run, { ...buildStage(8), enemies: inimigos });
    c.hand = [];
    return c;
  };
  const dar = (c, id, up = false) => {
    const card = instantiateCard(id, up, c.run.uidCounter);
    c.hand.push(card);
    c.player.energy = 9;
    return card;
  };
  const idDe = (nome) => CARDS.find((x) => x.name === nome).id;

  // Golpe que mata não pula para o vizinho, e a prévia bate com o resultado
  let c = luta('swordsman', 'fire_imp', 'fire_imp');
  c.enemies[0].hp = 3;
  let card = dar(c, idDe('Dança das Sombras'));
  const vizinho = c.enemies[1].hp;
  const previa = previewCardImpact(c, card, c.enemies[0]);
  assert.deepEqual(previa.targets.map((t) => [t.uid, t.willKill]), [[c.enemies[0].uid, true]]);
  assert.equal(c.enemies[0].hp, 3, 'A prévia não pode mexer na luta');
  playCard(c, card.uid, c.enemies[0].uid);
  assert.equal(c.enemies[1].hp, vizinho);

  // Lâmina Sanguinária cura mesmo matando o alvo que sangra
  c = luta('swordsman', 'fire_imp', 'fire_imp');
  c.run.hp = 40;
  c.enemies[0].hp = 3;
  c.enemies[0].status.bleed = 3;
  card = dar(c, idDe('Lâmina Sanguinária'));
  playCard(c, card.uid, c.enemies[0].uid);
  assert.ok(c.run.hp > 40, 'Deve curar ao matar o alvo que sangra');

  // BREAK apaga o pavio do Bombardeiro
  c = luta('swordsman', 'goblin_bomber');
  const bomba = c.enemies[0];
  const roteiro = bomba.intents.map((i) => i.label);
  for (let i = 0; i < 3 && bomba.currentIntent.label !== roteiro[1]; i++) { c.run.hp = 80; endPlayerTurn(c); }
  Object.assign(bomba, { broken: true, posture: 0 });
  endPlayerTurn(c);
  assert.equal(bomba.currentIntent.label, roteiro[0], 'Depois do BREAK o roteiro recomeça');

  // A previsão de dano recebido é o dano recebido, em todos os encontros
  for (const f of FASES) {
    for (const enemies of [...f.encontros, ...(f.elite?.encontros || [])]) {
      const d = startCombat(createRun('swordsman', 0), { ...buildStage(f.n), enemies });
      d.enemies.forEach((e) => { e.hp = Math.min(e.hp, 60); e.status.bleed = 2; });
      for (let t = 0; t < 4 && d.phase === 'player'; t++) {
        d.run.hp = d.run.maxHp = 500;
        d.player.block = 12;
        const { unblockedDamage } = previewIncomingDamage(d);
        const golpes = endPlayerTurn(d).events.filter((e) => e.kind === 'playerDamage');
        assert.equal(golpes.reduce((a, e) => a + e.amount, 0), unblockedDamage, `Previsão errada: ${enemies}`);
      }
    }
  }

  // Sair e voltar encontra a mesma loja
  const mapa = generateRunMap(77);
  mapa.currentNodeId = 'p2_0';
  const estoque = () => generateShopInventory(createRun('arcanist', 0), 2, rngDaSala(mapa)).cards.map((x) => x.card.id + x.price);
  assert.deepEqual(estoque(), estoque());
}

// 14. Validação completa do catálogo, ícones, artes e arquivos em disco
{
  const report = validateCatalog({ fileExists: (rel) => fs.existsSync(path.join(ROOT, rel)) });
  assert.equal(report.ok, true, `Erros no catálogo:\n${report.errors.join('\n')}`);
}

// 15. Combate 100% determinístico e replay reproduzível via seed + actionLog
{
  const run1 = createRun('swordsman', 4, 'normal', 2026);
  const stage = buildStage(4, { sorteio: 0.25 });
  const c1 = startCombat(run1, stage, { seed: 9001 });
  for (let t = 0; t < 3 && c1.phase === 'player'; t++) {
    while (c1.phase === 'player') {
      const card = c1.hand.find((x) => x.cost <= c1.player.energy);
      if (!card) break;
      playCard(c1, card.uid, c1.enemies[0].uid);
    }
    if (c1.phase === 'player') endPlayerTurn(c1);
  }
  const run2 = createRun('swordsman', 4, 'normal', 2026);
  const { combat: c2 } = replayCombat(run2, stage, c1.actionLog, 9001);
  assert.deepEqual(snapshotCombat(c2), snapshotCombat(c1), 'Replay precisa reproduzir o estado exato');
  assert.deepEqual(c2.hand.map((c) => c.uid), c1.hand.map((c) => c.uid), 'Replay precisa comprar exatamente a mesma mão');
}

// 16. Motor puro de eventos (todas as escolhas resolvem sem DOM)
{
  const rng = createRng(123);
  const runEv = createRun('arcanist', 2, 'normal', 123);
  runEv.gold = 200;
  const picked = pickRoomEvent(runEv, rng);
  assert.ok(SHRINE_EVENTS.some((e) => e.id === picked.id));
  for (const ev of SHRINE_EVENTS) {
    for (const ch of ev.choices) {
      const r = createRun('arcanist', 2, 'normal', 123);
      r.gold = 200;
      assert.equal(canChooseEvent(r, ch), true, `Escolha deveria estar habilitada: ${ev.id}/${ch.action}`);
      const pool = eventCardPool(r, ch.action);
      const res = resolveEventChoice(r, ch.action, { cardUid: pool?.[0]?.uid, rng: createRng(7) });
      assert.equal(res.ok, true, `Falha em evento ${ev.id}/${ch.action}: ${res.reason}`);
      assert.ok(res.title && res.text && res.sound);
    }
  }
}

// Dificuldade Sob medida: só entre lutas, dentro dos limites, sem mexer nas fixas.
{
  const r = createRun('swordsman', 1, 'adaptive', 7);
  const comum = { type: 'combat' };
  assert.equal(ajustarAposLuta(r, comum, r.maxHp * 0.4), -1, 'luta cara afrouxa');
  assert.equal(ajustarAposLuta(r, comum, r.maxHp * 0.15), 0, 'luta normal não mexe');
  r.hp = 5;
  assert.equal(ajustarAposLuta(r, comum, 0) > 0, true, 'pouca vida de antes não conta contra a luta de agora');
  for (let i = 0; i < 40; i++) ajustarAposLuta(r, comum, r.maxHp);
  assert.equal(r.nivel, NIVEL_MIN);
  for (let i = 0; i < 40; i++) r.nivel = nivelAposRun(r, true);
  assert.equal(r.nivel, NIVEL_MAX);
  const mudo = createRun('swordsman', 1, 'normal', 7);
  assert.equal(ajustarAposLuta(mudo, comum, 80), 0);
  assert.deepEqual(escalaDaRun(mudo), { hp: 1, dmg: 1 });
  assert.deepEqual(escalaDaRun({ difficulty: 'adaptive', nivel: 10 }), { hp: 1, dmg: 1 });
  const facil = startCombat({ ...createRun('swordsman', 1, 'adaptive', 7), nivel: 0 }, 1);
  const cheio = startCombat({ ...createRun('swordsman', 1, 'adaptive', 7), nivel: 10 }, 1);
  assert.ok(facil.enemies[0].maxHp < cheio.enemies[0].maxHp);
}

console.log('Todos os testes passaram.');
