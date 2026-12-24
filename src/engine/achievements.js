// Regras das conquistas. Puro: recebe os números da partida e devolve o que foi conquistado.
// Quem grava e mostra é src/ui/conquistas.js.

import { CARD_MAP } from '../data/cards.js';
import { CONQUISTAS } from '../data/achievements.js';
import { HEROES } from '../data/heroes.js';
import { TOTAL_FASES } from '../data/stages.js';

/** O que se anota durante uma luta. Fica fora de `combat` para não pesar na prévia nem no replay. */
export function criarFatos() {
  return {
    cartasNoTurno: 0, elementosNoTurno: [], ataques: 0,
    maxCartas: 0, maxElementos: 0, maxGolpe: 0, maxEscudo: 0, maxSangramento: 0, maxAbatesNaCarta: 0,
    limiteFinal: false,
  };
}

/** Anota os eventos de uma ação (jogar carta, poção, Limite ou fim do turno). */
export function observar(fatos, eventos) {
  const f = fatos;
  for (const ev of eventos) {
    if (ev.kind === 'newTurn') {
      f.cartasNoTurno = 0;
      f.elementosNoTurno = [];
    } else if (ev.kind === 'cardPlayed') {
      f.cartasNoTurno += 1;
      f.maxCartas = Math.max(f.maxCartas, f.cartasNoTurno);
      if (CARD_MAP[ev.cardId]?.type === 'attack') f.ataques += 1;
      // Há cartas com mais de um elemento (Prisma Triplo): vale o da carta e o de cada efeito dela.
      for (const el of [ev.element, ...(CARD_MAP[ev.cardId]?.effects || []).map((e) => e.element)]) {
        if (['fire', 'ice', 'lightning'].includes(el) && !f.elementosNoTurno.includes(el)) f.elementosNoTurno.push(el);
      }
      f.maxElementos = Math.max(f.maxElementos, f.elementosNoTurno.length);
    } else if (ev.kind === 'enemyDamage') {
      f.maxGolpe = Math.max(f.maxGolpe, ev.gross || 0);
    }
    f.maxEscudo = Math.max(f.maxEscudo, ev.snap?.block || 0);
    for (const e of ev.snap?.enemies || []) f.maxSangramento = Math.max(f.maxSangramento, e.status.bleed || 0);
  }
  if (eventos[0]?.kind === 'cardPlayed') f.maxAbatesNaCarta = Math.max(f.maxAbatesNaCarta, eventos.filter((e) => e.kind === 'enemyKilled').length);
  if (eventos[0]?.kind === 'limitBreak' && eventos.some((e) => e.kind === 'combatWon')) f.limiteFinal = true;
  return f;
}

/**
 * Registro único de regras. `quando` diz em que momento há dados para avaliar:
 *   perfil  a qualquer hora, só com os totais gravados (também mostra progresso e vale para o passado)
 *   luta    fim de qualquer luta        vitoria  fim de luta vencida
 *   descida vitória na última fase      avulsa   a tela avisa direto, pelo id
 */
export const REGRAS = {
  fasesVencidas: { quando: 'perfil', valor: ({ stats }) => (stats.prototypeClears > 0 ? TOTAL_FASES : Math.max(stats.faseVencida || 0, (stats.bestFase || 0) - 1)) },
  total: { quando: 'perfil', valor: ({ stats }, c) => stats[c.stat] || 0 },
  vitoriasCom: { quando: 'perfil', valor: ({ stats }, c) => stats.vitorias?.[c.heroi] || 0 },
  heroisVencedores: { quando: 'perfil', valor: ({ stats }) => HEROES.filter((h) => stats.vitorias?.[h.id] > 0).length },

  sangramento: { quando: 'luta', valor: ({ fatos }) => fatos.maxSangramento },
  elementosNoTurno: { quando: 'luta', valor: ({ fatos }) => fatos.maxElementos },
  escudo: { quando: 'luta', valor: ({ fatos }) => fatos.maxEscudo },
  cartasNoTurno: { quando: 'luta', valor: ({ fatos }) => fatos.maxCartas },
  golpe: { quando: 'luta', valor: ({ fatos }) => fatos.maxGolpe },
  abatesNaCarta: { quando: 'luta', valor: ({ fatos }) => fatos.maxAbatesNaCarta },
  breaksNaLuta: { quando: 'luta', valor: ({ combat }) => combat.stats.breaks },
  queda: { quando: 'luta', valor: ({ combat }) => Number(combat.phase === 'lost') },

  chefeSemDano: { quando: 'vitoria', valor: ({ combat }) => Number(combat.stage.type === 'boss' && combat.stats.damageTaken === 0) },
  primeiroTurno: { quando: 'vitoria', valor: ({ combat }) => Number(combat.turn === 1) },
  limiteFinal: { quando: 'vitoria', valor: ({ fatos }) => Number(fatos.limiteFinal) },
  porUmFio: { quando: 'vitoria', valor: ({ combat }) => Number(combat.stats.hpFinal <= 5) },
  semAtaque: { quando: 'vitoria', valor: ({ fatos }) => Number(fatos.ataques === 0) },
  elitesNaDescida: { quando: 'vitoria', valor: ({ run }) => (run.mapState?.visitedIds || []).filter((id) => /^f\d+e$/.test(id)).length },

  baralhoLeve: { quando: 'descida', valor: ({ run }, c) => Number(run.deck.length <= c.limite) },
  vitoriaNaDificuldade: { quando: 'descida', valor: ({ run }, c) => Number(run.difficulty === c.dificuldade) },
  descidaEmMinutos: { quando: 'descida', valor: ({ tempo }, c) => Number(Boolean(tempo?.completo) && tempo.ms <= c.limite * 60000) },

  descansoAToa: { quando: 'avulsa', valor: () => 0 },
};

/** Conquistas novas nestes momentos, na ordem do catálogo. `obtidas` é o mapa id → data já gravado. */
export function avaliar(momentos, ctx, obtidas = {}) {
  return CONQUISTAS.filter((c) => {
    if (obtidas[c.id]) return false;
    const regra = REGRAS[c.regra];
    if (!momentos.includes(regra.quando)) return false;
    if (c.heroi && regra.quando !== 'perfil' && ctx.run?.heroId !== c.heroi) return false;
    return regra.valor(ctx, c) >= c.meta;
  }).map((c) => c.id);
}

/** Progresso para a barra da lista, ou null quando não há o que contar entre partidas. */
export function progresso(c, stats) {
  const regra = REGRAS[c.regra];
  if (regra.quando !== 'perfil' || c.meta < 2) return null;
  return { atual: Math.min(c.meta, regra.valor({ stats }, c)), meta: c.meta };
}
