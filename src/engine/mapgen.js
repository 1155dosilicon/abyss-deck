// Mapa da run: 10 fases em fila e, entre elas, uma parada à escolha.
//
//   fase 1 → [parada | parada] → fase 2 → [parada | parada] → fase 3 ou elite → ...
//
// Cada passo do mapa é uma lista de nós; do nó atual dá para ir a qualquer nó do passo seguinte.

import { FASES, buildStage } from '../data/stages.js';

function makeRng(seed) {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Paradas oferecidas depois da fase n. */
function paradasDepoisDe(n, rng) {
  const fase = FASES[n - 1];
  const um = (...ops) => ops[Math.floor(rng() * ops.length)];
  if (fase.type === 'boss') return ['shop', 'treasure'];
  if (FASES[n].type === 'boss') return ['rest', um('shop', 'event')]; // fogueira garantida antes de cada chefe
  if (n === 1) return ['event', 'treasure'];
  return um(['rest', 'event'], ['shop', 'event'], ['rest', 'shop']);
}

export function generateRunMap(seed = Date.now()) {
  const rng = makeRng(seed);
  for (let i = 0; i < 3; i++) rng();
  const steps = [];
  for (const fase of FASES) {
    const sorteio = rng();
    const nos = [{ id: `f${fase.n}`, kind: 'fase', fase: fase.n, type: fase.type, sorteio }];
    if (fase.elite) nos.push({ id: `f${fase.n}e`, kind: 'fase', fase: fase.n, type: 'elite', sorteio: rng() });
    steps.push(nos);
    if (fase.n < FASES.length) {
      steps.push(paradasDepoisDe(fase.n, rng).map((type, i) => ({ id: `p${fase.n}_${i}`, kind: 'parada', fase: fase.n, type })));
    }
  }
  return { seed, steps, currentNodeId: null, visitedIds: [] };
}

export function getNodeById(map, nodeId) {
  if (!map || !nodeId) return null;
  return map.steps.flat().find((n) => n.id === nodeId) || null;
}

export function getReachableNodeIds(map) {
  if (!map) return [];
  const atual = map.currentNodeId ? map.steps.findIndex((s) => s.some((n) => n.id === map.currentNodeId)) : -1;
  return (map.steps[atual + 1] || []).map((n) => n.id);
}

/** Sorteio fixo da sala atual: sair e voltar encontra a mesma loja e o mesmo evento. */
export function rngDaSala(map) {
  const rng = makeRng([...`${map.currentNodeId}`].reduce((a, ch) => a * 31 + ch.charCodeAt(0), map.seed));
  for (let i = 0; i < 3; i++) rng();
  return rng;
}

export function buildStageFromMapNode(node) {
  return buildStage(node.fase, { elite: node.type === 'elite', sorteio: node.sorteio });
}
