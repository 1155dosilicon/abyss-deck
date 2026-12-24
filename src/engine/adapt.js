// Dificuldade "Sob medida": o abismo aperta ou afrouxa conforme o desempenho de quem joga.
// Regras: só muda ENTRE lutas (nunca no meio), em passos curtos, com faixa morta para não oscilar,
// e o jogo avisa na tela quando muda.

import { DIFFICULTY_MAP } from '../data/difficulty.js';

export const NIVEL_MIN = 0;
export const NIVEL_MAX = 13;
export const NIVEL_INICIAL = 6;

const limitar = (n) => Math.min(NIVEL_MAX, Math.max(NIVEL_MIN, n));
export const lerNivel = (n) => (Number.isFinite(n) ? limitar(n) : NIVEL_INICIAL);

/** Multiplicadores de vida e dano dos inimigos nesta run. No nível 10 equivale a Aventureiro. */
export function escalaDaRun(run) {
  const d = DIFFICULTY_MAP[run.difficulty] || DIFFICULTY_MAP.normal;
  if (!d.adaptavel) return { hp: d.hp, dmg: d.dmg };
  const n = lerNivel(run.nivel);
  return { hp: 0.7 + n * 0.03, dmg: 0.6 + n * 0.04 };
}

/** Ajuste depois de uma luta vencida: olha quanta vida ela custou. Devolve a mudança de nível. */
export function ajustarAposLuta(run, stage, danoSofrido) {
  if (!DIFFICULTY_MAP[run.difficulty]?.adaptavel) return 0;
  const custo = danoSofrido / Math.max(1, run.maxHp);
  const alto = stage.type === 'combat' ? 0.3 : 0.55;
  const baixo = stage.type === 'combat' ? 0.06 : 0.2;
  const antes = lerNivel(run.nivel);
  const passo = custo >= alto || (run.hp < run.maxHp * 0.25 && custo >= 0.1) ? -1 : custo <= baixo ? 0.25 : 0;
  run.nivel = limitar(antes + passo);
  return run.nivel - antes;
}

/** Nível em que a próxima descida começa. Cair cedo afrouxa mais do que cair no chefe final. */
export function nivelAposRun(run, venceu) {
  const n = lerNivel(run.nivel);
  if (venceu) return limitar(n + 1.25);
  return limitar(n - (run.floor <= 4 ? 1.5 : run.floor <= 7 ? 1 : 0.5));
}
