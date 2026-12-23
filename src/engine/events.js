// Motor puro de eventos de parada: seleção, pré-condições e resolução sem DOM.

import { CARDS, instantiateCard } from '../data/cards.js';
import { SHRINE_EVENTS } from '../data/events.js';
import { POTIONS } from '../data/potions.js';
import { RELICS } from '../data/relics.js';
import { usefulEdition } from './effects.js';
import { pick } from './rng.js';

const HP_MINIMO = { sacrificeForRelic: 13, sacrificeForRareCard: 9 };
const GOLD_RE = /^gainGold(\d+)$/;

const temEspacoPocao = (run) => (run.potions || []).length < (run.maxPotions || 3);
const reliquiasNovas = (run) => RELICS.filter((r) => r.rarity !== 'starter' && !(run.relics || []).includes(r.id));
const aprimoraveis = (run) => (run.deck || []).filter((c) => !c.upgraded && c.upgrade);
const copiaDe = (run, c, { upgraded = c.upgraded, edition = c.edition || 'base' } = {}) => instantiateCard(c.id, upgraded, run.uidCounter, edition);
const trocar = (run, c, nova) => { run.deck = run.deck.map((x) => (x.uid === c.uid ? nova : x)); };
const perder = (run, hp) => { run.hp = Math.max(1, run.hp - hp); };
const curar = (run, hp) => { run.hp = Math.min(run.maxHp, run.hp + hp); };
const ficha = (rel) => `<b>${rel.name}</b>. ${rel.desc}`;

function ganharReliquia(run, rng) {
  const novas = reliquiasNovas(run);
  if (!novas.length) return null;
  const rel = pick(novas, rng);
  run.relics.push(rel.id);
  return rel;
}

function cartaDoHeroi(run, upgraded, edition, rng) {
  const pool = CARDS.filter((x) => x.hero === run.heroId && x.rarity !== 'starter' && usefulEdition(x, edition) === edition);
  const c = pick(pool, rng);
  return instantiateCard(c.id, upgraded, run.uidCounter, edition);
}

/** Escolhe o evento da sala sem repetir até ver todos. */
export function pickRoomEvent(run, rng = Math.random) {
  let restantes = SHRINE_EVENTS.filter((x) => !(run.seenEvents || []).includes(x.id));
  if (!restantes.length) {
    run.seenEvents = [];
    restantes = SHRINE_EVENTS;
  }
  return pick(restantes, rng);
}

/** Verifica se a escolha do evento está habilitada para a run atual. */
export function canChooseEvent(run, choice) {
  if (choice.costGold && run.gold < choice.costGold) return false;
  if (choice.costHp && run.hp <= choice.costHp) return false;
  if (run.hp <= (HP_MINIMO[choice.action] || 0)) return false;
  if (choice.action === 'demonPact' && run.maxHp <= 30) return false;
  return true;
}

/** Se a ação exige escolher uma carta do baralho, retorna a lista; senão, null. */
export function eventCardPool(run, actionId) {
  if (actionId === 'freeRemoveCard' || actionId === 'duplicateCard' || actionId === 'transformCard') return run.deck;
  if (actionId === 'upgradeChosen') {
    const lista = aprimoraveis(run);
    return lista.length ? lista : null;
  }
  return null;
}

export const EVENT_ACTIONS = {
  sacrificeForRelic(run, { rng }) {
    perder(run, 12);
    const rel = ganharReliquia(run, rng);
    if (!rel) run.gold += 60;
    return {
      sound: 'ult',
      title: 'A pedra bebeu',
      text: rel ? `Você perdeu 12 HP e ganhou ${ficha(rel)}` : 'Você perdeu 12 HP. Não havia relíquia nova: ficou com 60 de ouro.',
    };
  },
  freeRemoveCard(run, { card }) {
    run.deck = run.deck.filter((x) => x.uid !== card.uid);
    return { sound: 'fire', title: 'Virou fumaça', text: `<b>${card.name}</b> saiu do seu baralho.` };
  },
  upgradeTwoRandom(run, { rng }) {
    run.gold -= 30;
    const nomes = [];
    for (let i = 0; i < 2 && aprimoraveis(run).length; i++) {
      const c = pick(aprimoraveis(run), rng);
      const nova = copiaDe(run, c, { upgraded: true });
      trocar(run, c, nova);
      nomes.push(nova.name);
    }
    return {
      sound: 'buff',
      title: 'Aço temperado',
      text: nomes.length ? `O ferreiro melhorou <b>${nomes.join('</b> e <b>')}</b>.` : 'Não havia o que melhorar. Ele ficou com o ouro mesmo assim.',
    };
  },
  potionAndHeal(run, { rng }) {
    const p = pick(POTIONS, rng);
    const cabe = temEspacoPocao(run);
    if (cabe) run.potions.push(p.id);
    curar(run, 10);
    return {
      sound: 'potion',
      title: 'Ainda está quente',
      text: cabe ? `Você recuperou 10 HP e guardou <b>${p.name}</b>.` : 'Você recuperou 10 HP. O frasco não coube no cinto.',
    };
  },
  gainMaxHp8(run) {
    run.maxHp += 8;
    run.hp += 8;
    return { sound: 'heal', title: 'Mais resistente', text: 'Seu HP máximo subiu 8.' };
  },
  heal50AndLimit(run) {
    const h = Math.min(run.maxHp - run.hp, Math.round(run.maxHp * 0.5));
    curar(run, h);
    run.nextCombatLimitBonus = (run.nextCombatLimitBonus || 0) + 35;
    return { sound: 'heal', title: 'Água limpa', text: `Você recuperou ${h} HP. O próximo combate começa com +35 de Limite.` };
  },
  sacrificeForRareCard(run, { rng }) {
    perder(run, 8);
    const pool = CARDS.filter((x) => (x.rarity === 'rare' || x.rarity === 'legendary') && (x.hero === 'any' || x.hero === run.heroId));
    const c = pick(pool, rng);
    const nova = instantiateCard(c.id, true, run.uidCounter, 'polychrome');
    run.deck.push(nova);
    return { sound: 'ult', title: 'Algo olhou de volta', text: `Você perdeu 8 HP e aprendeu <b>${nova.name}</b>, em edição Prismática.` };
  },
  gamble(run, { rng }) {
    const ganhou = rng() < 0.5;
    run.gold += ganhou ? 110 : -40;
    return {
      sound: ganhou ? 'gold' : 'error',
      title: ganhou ? 'Sorte sua' : 'Azar seu',
      text: ganhou ? 'Ele paga 110 de ouro, reclamando.' : 'O esqueleto recolhe seus 40 de ouro e ri sem pulmões.',
    };
  },
  gambleBlood(run, { rng }) {
    const rel = rng() < 0.5 ? ganharReliquia(run, rng) : null;
    if (!rel) perder(run, 16);
    return {
      sound: rel ? 'buff' : 'enemyHit',
      title: rel ? 'Aposta paga' : 'Aposta cobrada',
      text: rel ? `Você ganhou ${ficha(rel)}` : 'Você perdeu 16 HP.',
    };
  },
  duplicateCard(run, { card }) {
    perder(run, 7);
    run.deck.push(copiaDe(run, card));
    return { sound: 'ult', title: 'Duas iguais', text: `Você perdeu 7 HP e agora tem mais uma <b>${card.name}</b>.` };
  },
  transformCard(run, { card, rng }) {
    const nova = cartaDoHeroi(run, true, 'base', rng);
    trocar(run, card, nova);
    return { sound: 'ult', title: 'Troca feita', text: `<b>${card.name}</b> virou <b>${nova.name}</b>.` };
  },
  demonPact(run, { rng }) {
    run.maxHp -= 10;
    run.hp = Math.min(run.hp, run.maxHp);
    run.gold += 60;
    const rel = ganharReliquia(run, rng);
    return {
      sound: 'ult',
      title: 'Um elo a menos',
      text: `Seu HP máximo caiu 10. Você ganhou 60 de ouro${rel ? ` e ${ficha(rel)}` : '.'}`,
    };
  },
  limit60(run) {
    run.nextCombatLimitBonus = (run.nextCombatLimitBonus || 0) + 60;
    return { sound: 'buff', title: 'Força emprestada', text: 'O próximo combate começa com +60 de Limite.' };
  },
  heal20(run) {
    curar(run, 20);
    return { sound: 'heal', title: 'Correntes firmes', text: 'Você descansou de costas para ele e recuperou 20 HP.' };
  },
  upgradeChosen(run, { card }) {
    if (!card) return { sound: 'click', title: 'Nada de novo', text: 'Suas cartas já estão todas aprimoradas.' };
    const nova = copiaDe(run, card, { upgraded: true });
    trocar(run, card, nova);
    return { sound: 'buff', title: 'Lição aprendida', text: `Agora você tem <b>${nova.name}</b>.` };
  },
  gainHoloCard(run, { rng }) {
    const nova = cartaDoHeroi(run, false, 'holo', rng);
    run.deck.push(nova);
    return { sound: 'cardSnap', title: 'Página arrancada', text: `Você aprendeu <b>${nova.name}</b>, em edição Holográfica.` };
  },
};

export function isValidEventAction(actionId) {
  return Boolean(EVENT_ACTIONS[actionId] || GOLD_RE.test(actionId || ''));
}

export function resolveEventChoice(run, actionId, { cardUid = null, rng = Math.random } = {}) {
  const goldMatch = GOLD_RE.exec(actionId || '');
  if (goldMatch) {
    const amount = Number(goldMatch[1]);
    run.gold += amount;
    return { ok: true, sound: 'gold', title: 'Melhor que nada', text: `Você saiu com ${amount} de ouro.` };
  }
  const fn = EVENT_ACTIONS[actionId];
  if (!fn) return { ok: false, reason: `Ação de evento desconhecida: ${actionId}` };
  const pool = eventCardPool(run, actionId);
  let card = null;
  if (pool) {
    card = cardUid ? pool.find((c) => c.uid === cardUid) : pool[0];
    if (!card) return { ok: false, reason: 'Carta inválida para este evento.' };
  }
  return { ok: true, ...fn(run, { card, rng }) };
}
