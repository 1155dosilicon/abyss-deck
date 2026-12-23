// Dificuldades — escalam HP e dano dos inimigos em toda a run.
export const DIFFICULTIES = [
  { id: 'easy', name: 'Aprendiz', hp: 0.8, dmg: 0.78, desc: 'Inimigos mais fracos, para aprender as cartas.' },
  { id: 'normal', name: 'Aventureiro', hp: 1, dmg: 1, desc: 'O jogo como foi pensado. Errar custa caro.' },
  { id: 'hard', name: 'Abissal', hp: 1.15, dmg: 1.18, desc: 'Para quem já derrubou Kael\'Vorth.' },
];
export const DIFFICULTY_MAP = Object.fromEntries(DIFFICULTIES.map((d) => [d.id, d]));
