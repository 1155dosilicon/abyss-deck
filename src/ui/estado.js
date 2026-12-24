// Estado da partida e utilitários usados por todas as telas.

import { DIFFICULTY_MAP } from '../data/difficulty.js';
import { sound } from '../engine/audio.js';
import { loadSettings } from '../engine/storage.js';
import { esconderDica } from './dica.js';

const ajustes = loadSettings();
sound.setMuted(ajustes.muted);
sound.setMusic(ajustes.musica);

export const state = {
  selectedHeroId: 'swordsman',
  // Quem tinha escolhido Aprendiz ou Abissal antes da Sob medida continua com a escolha.
  difficulty: DIFFICULTY_MAP[ajustes.modo] ? ajustes.modo : ['easy', 'hard'].includes(ajustes.difficulty) ? ajustes.difficulty : 'adaptive',
  fastMode: Boolean(ajustes.fastMode),
  run: null,
  combat: null,
  busy: false, // há uma animação de jogada em andamento
  enemyPhase: false, // turno inimigo: nenhuma jogada é aceita
  actionQueue: [], // jogadas feitas durante uma animação
  mapInspectOnly: false, // mapa aberto no meio da batalha
  dragging: null,
  hoveredCard: null,
  fatos: null, // o que as conquistas anotam da luta atual (engine/achievements.js)
};

/** Ligações entre telas, preenchidas pelo app.js. */
export const nav = { mapa: null, titulo: null, novaRun: null, sairDaSala: null };

export const $ = (id) => document.getElementById(id);
export const sleep = (ms) => new Promise((ok) => setTimeout(ok, state.fastMode ? Math.max(30, ms * 0.48) : ms));

/** Reinicia uma animação CSS ligada a uma classe. */
export function reanimar(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

export function showScreen(id) {
  document.querySelectorAll('.tela').forEach((s) => s.classList.toggle('ativa', s.id === id));
  esconderDica();
}
export const telaAtiva = (id) => $(id).classList.contains('ativa');

export function openModal(id) {
  $(id).classList.remove('oculto');
  esconderDica();
}
export function closeModal(id) {
  $(id).classList.add('oculto');
  esconderDica();
}
export const modalAberto = () => document.querySelector('.modal:not(.oculto)');

export const sorteia = (lista) => lista[Math.floor(Math.random() * lista.length)];
