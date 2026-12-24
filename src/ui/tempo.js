// Tempo de jogo. Nada aparece durante a partida: só no menu, na pausa, no fim da descida e na janela própria.
// Conta com uma descida aberta e a janela à vista. Menu, pausa, jogo minimizado e ausência longa não contam.

import { HEROES } from '../data/heroes.js';
import { OCIOSO_MS, criarRelogio, cronometro, duracao, fechar, somar } from '../engine/tempo.js';
import { loadTempo, saveTempo } from '../engine/storage.js';
import { $, openModal, state } from './estado.js';

const GRAVAR_MS = 15000;
const relogio = criarRelogio(() => performance.now());
let ativa = false; // há uma descida em andamento na tela
let pendente = 0; // ms medidos e ainda não gravados
let ultimoSinal = performance.now();

/** Pausa é o menu de opções e as janelas que saem dele; olhar o baralho faz parte do jogo. */
const pausado = () => Boolean(document.querySelector('#modal-opcoes:not(.oculto), #modal-lista:not(.oculto) :is(.conquista, .tempo-total, .registro)'));
const correndo = () => ativa && document.visibilityState === 'visible' && !pausado()
  && performance.now() - ultimoSinal < OCIOSO_MS;

function marcar(segue = correndo()) {
  pendente += relogio.marcar(segue);
}

/** Relê antes de somar: outra aba pode ter gravado no meio-tempo. */
function gravar() {
  if (!pendente) return;
  saveTempo(somar(loadTempo(), state.run.heroId, pendente, state.run.mapSeed));
  pendente = 0;
}

function ligar(completo) {
  const t = loadTempo();
  const mesma = !completo && t.atual?.seed === state.run.mapSeed;
  if (!mesma) saveTempo({ ...t, atual: { seed: state.run.mapSeed, ms: 0, completo } });
  ativa = !state.run.cena;
  marcar();
}

export const comecarTempo = () => ligar(true);
/** Descida salva por uma versão sem relógio continua, mas o tempo dela é parcial e não vale recorde. */
export const retomarTempo = () => ligar(false);

export function pausarTempo() {
  marcar(false);
  gravar();
  ativa = false;
}

/** `atual` só vale se for da descida desta aba. */
const daqui = (atual) => (atual?.seed === state.run.mapSeed ? atual : null);

/** Tempo da descida atual, ou null fora dela. */
export function tempoDaDescida() {
  if (!ativa) return null;
  marcar();
  gravar();
  return daqui(loadTempo().atual);
}

/** Encerra a descida. Devolve o que o resumo mostra, ou null quando ela não foi medida. */
export function fecharTempo(venceu) {
  if (!ativa) return null;
  pausarTempo();
  const t = loadTempo();
  if (!daqui(t.atual)) return null;
  const { tempo, resultado } = fechar(t, state.run.heroId, venceu);
  saveTempo(tempo);
  return { ...resultado, texto: cronometro(resultado.ms) };
}

export function tempoDaSalva(salva) {
  const { atual } = loadTempo();
  return atual?.seed === salva.mapSeed && atual.ms >= 60000 ? duracao(atual.ms) : '';
}

/** Texto do botão: na pausa, a descida atual; no título, o total. */
export function tempoTexto(naPausa) {
  const descida = naPausa && tempoDaDescida();
  return descida ? `${duracao(descida.ms)} nesta descida` : duracao(loadTempo().total);
}

export function abrirTempo() {
  const descida = tempoDaDescida();
  const t = loadTempo();
  $('lista-titulo').textContent = 'Tempo de jogo';
  $('lista-corpo').innerHTML = `
    <dl class="tempo-total">
      <div><dt>Total</dt><dd>${duracao(t.total)}</dd></div>
      ${descida ? `<div><dt>Nesta descida</dt><dd>${duracao(descida.ms)}</dd></div>` : ''}
    </dl>
    <table class="tempo-herois">
      <thead><tr><th>Herói</th><th>Tempo</th><th>Vitória mais rápida</th></tr></thead>
      <tbody>${HEROES.map((h) => `<tr><th>${h.name}</th><td>${t.herois[h.id] ? duracao(t.herois[h.id]) : '-'}</td><td>${t.recordes[h.id] ? cronometro(t.recordes[h.id]) : '-'}</td></tr>`).join('')}</tbody>
    </table>
    <p class="sub">Conta só o tempo dentro de uma descida, desde ${new Date(t.desde).toLocaleDateString('pt-BR')}. Menu, pausa e jogo minimizado ficam de fora.</p>`;
  openModal('modal-lista');
}

// ---------- Ligações ----------

let desdeGravacao = 0;
setInterval(() => {
  marcar();
  desdeGravacao += 1000;
  if (desdeGravacao >= GRAVAR_MS) { desdeGravacao = 0; gravar(); }
}, 1000);
['pointermove', 'pointerdown', 'keydown', 'wheel'].forEach((tipo) => window.addEventListener(tipo, () => { ultimoSinal = performance.now(); }, { passive: true, capture: true }));
// Ficar oculta é o último momento garantido para gravar; pagehide é reforço.
document.addEventListener('visibilitychange', () => { marcar(); gravar(); });
window.addEventListener('pagehide', () => { marcar(false); gravar(); });
