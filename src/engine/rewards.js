// Geração de recompensas pós-combate e estoque do mercador.

import { CARDS, instantiateCard } from '../data/cards.js';
import { POTIONS, POTION_MAP } from '../data/potions.js';
import { RELICS, RELIC_MAP } from '../data/relics.js';
import { FASES } from '../data/stages.js';
import { getRelicObjs, usefulEdition } from './effects.js';
import { shuffle } from './rng.js';

const PESO_RELIQUIA = { common: 4, uncommon: 4, rare: 3, legendary: 1.5 };

/** Sorteia uma relíquia que a run ainda não tem; as lendárias saem menos. Devolve null se não sobrou nenhuma. */
export function sortearReliquia(run, rng = Math.random) {
  const novas = RELICS.filter((r) => r.rarity !== 'starter' && !(run.relics || []).includes(r.id));
  let roll = rng() * novas.reduce((s, r) => s + PESO_RELIQUIA[r.rarity], 0);
  return novas.find((r) => (roll -= PESO_RELIQUIA[r.rarity]) <= 0) || novas.at(-1) || null;
}

export function generateRewards(run, stage, rng = Math.random) {
  const goldRelic = getRelicObjs(run).reduce((a, r) => a + (r.hook?.bonusGold || 0), 0);
  const baseGold = stage.type === 'boss' ? 60 : stage.type === 'elite' ? 42 : 26;
  const gold = baseGold + Math.floor(rng() * 14) + goldRelic;

  const pool = CARDS.filter((c) => c.rarity !== 'starter' && (c.hero === 'any' || c.hero === run.heroId));
  const weights = {
    common: 48,
    uncommon: 34,
    // Quanto mais prêmios sem rara, maior a chance da próxima.
    rare: (stage.type === 'boss' ? 40 : 16) + (run.semRara || 0) * 10,
    legendary: (stage.type === 'boss' ? 20 : stage.floor >= 5 ? 7 : 2) + (run.semRara || 0) * 4,
  };

  const picks = [];
  const used = new Set();
  for (let i = 0; i < 3; i++) {
    const candidates = pool.filter((c) => !used.has(c.id));
    if (candidates.length === 0) break;
    // As cartas do próprio herói saem mais, para uma descida não parecer com a outra.
    const peso = (c) => (weights[c.rarity] || 10) * (c.hero === run.heroId ? 1.5 : 1);
    const total = candidates.reduce((s, c) => s + peso(c), 0);
    let roll = rng() * total;
    let chosen = candidates[0];
    for (const c of candidates) {
      roll -= peso(c);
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

  run.semRara = picks.some((c) => c.rarity === 'rare' || c.rarity === 'legendary') ? 0 : (run.semRara || 0) + 1;

  const wantRelic = stage.type === 'boss' || stage.type === 'elite' || (stage.floor >= 2 && rng() < 0.08);
  const relic = wantRelic ? sortearReliquia(run, rng) : null;

  let potion = null;
  const hasBeltRoom = (run.potions || []).length < (run.maxPotions || 3);
  const wantPotion = hasBeltRoom && (stage.type === 'boss' || stage.type === 'elite' || rng() < (run.hp < run.maxHp * 0.35 ? 0.85 : 0.48));
  if (wantPotion) {
    potion = POTIONS[Math.floor(rng() * POTIONS.length)];
  }

  return { gold, cards: picks, relic, potion };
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
  // Depois de um chefe o mercador disputa com o baú, e na primeira parada ninguém tem ouro: relíquias em oferta.
  const desconto = FASES[floor - 1]?.type === 'boss' ? 0.5 : floor === 1 ? 0.7 : 1;
  const relics = availRelics.slice(0, 2).map((r) => ({
    relic: r,
    price: Math.round((r.price || 90) * desconto),
    sale: desconto < 1,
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

/** Estoque em formato de save: só ids, preços e o que já foi vendido. */
export function guardarLoja(inv) {
  return {
    ...inv,
    cards: inv.cards.map(({ card, ...e }) => ({ ...e, id: card.id, upgraded: card.upgraded, edition: card.edition })),
    relics: inv.relics.map(({ relic, ...e }) => ({ ...e, id: relic.id })),
    potions: inv.potions.map(({ potion, ...e }) => ({ ...e, id: potion.id })),
  };
}

export function reabrirLoja(run, salva) {
  return {
    ...salva,
    cards: salva.cards.map(({ id, upgraded, edition, ...e }) => ({ ...e, card: instantiateCard(id, upgraded, run.uidCounter, edition) })),
    relics: salva.relics.map(({ id, ...e }) => ({ ...e, relic: RELIC_MAP[id] })),
    potions: salva.potions.map(({ id, ...e }) => ({ ...e, potion: POTION_MAP[id] })),
  };
}
