// Conquistas na tela: grava na hora, avisa só fora da luta e mostra a lista.

import { CONQUISTAS, CONQUISTA_MAP, GRUPOS_CONQUISTA } from '../data/achievements.js';
import { avaliar, progresso } from '../engine/achievements.js';
import { sound } from '../engine/audio.js';
import { loadConquistas, loadStats, saveConquistas } from '../engine/storage.js';
import { $, modalAberto, openModal, state, telaAtiva } from './estado.js';
import { uiIcon } from './icons.js';
import { tempoDaDescida } from './tempo.js';

const DURACAO_AVISO = 3800;
let fila = [];
let mostrando = null; // { ids, desde } do aviso na tela
let relogioFila = 0;
let relogioAviso = 0;

/** Marca como obtidas as que ainda não eram. Grava antes de avisar: fechar o jogo aqui não perde nada. */
export function conquistar(ids) {
  if (state.run?.cena) return;
  const c = loadConquistas();
  const novas = ids.filter((id) => CONQUISTA_MAP[id] && !c.obtidas[id]);
  if (!novas.length) return;
  novas.forEach((id) => { c.obtidas[id] = Date.now(); });
  saveConquistas({ obtidas: c.obtidas, novas: [...c.novas, ...novas] });
  if (state.run) state.run.conquistas = [...(state.run.conquistas || []), ...novas];
  fila.push(...novas);
  agendarAviso();
}

/** Avalia as regras destes momentos com os números de agora. Chame depois de gravar as estatísticas. */
export function registrar(momentos, combat = null) {
  const ctx = { stats: loadStats(), run: state.run, combat, fatos: state.fatos, tempo: tempoDaDescida() };
  conquistar(avaliar(momentos, ctx, loadConquistas().obtidas));
}

// ---------- Aviso ----------

/** Olhar o mapa no meio da luta ainda é estar na luta. */
const lutando = () => (telaAtiva('battle-screen') || (telaAtiva('map-screen') && state.mapInspectOnly)) && modalAberto()?.id !== 'modal-parada';

function agendarAviso() {
  clearTimeout(relogioFila);
  if (fila.length) relogioFila = setTimeout(avisar, 500);
}

function avisar() {
  if (mostrando || lutando()) { agendarAviso(); return; }
  // Três ou mais de uma vez viram um resumo: ninguém fica preso numa fila de avisos.
  const lote = fila.length > 2 ? fila.splice(0) : fila.splice(0, 1);
  if (!lote.length) return;
  const uma = lote.length === 1 ? CONQUISTA_MAP[lote[0]] : null;
  const el = $('aviso-conquista');
  el.innerHTML = uma
    ? `${uiIcon(uma.icon)}<div><small>Conquista</small><strong>${uma.name}</strong><p>${uma.desc}</p></div>`
    : `${uiIcon('crown')}<div><strong>${lote.length} conquistas</strong><p>Veja quais no menu, em Conquistas.</p></div>`;
  el.classList.add('mostra');
  sound.play('gold');
  mostrando = { ids: lote, desde: performance.now() };
  relogioAviso = setTimeout(recolherAviso, DURACAO_AVISO);
}

/** Tira o aviso da tela. Quando uma luta começa logo em seguida e ele mal foi visto, volta para a fila. */
export function recolherAviso() {
  if (!mostrando) return;
  clearTimeout(relogioAviso);
  $('aviso-conquista').classList.remove('mostra');
  if (performance.now() - mostrando.desde < 1500) fila.unshift(...mostrando.ids);
  mostrando = null;
  agendarAviso();
}

/** Para o resumo do fim da descida, que já lista tudo: dispensa os avisos pendentes. */
export function conquistasDaDescida() {
  fila = [];
  const obtidas = (state.run.conquistas || []).map((id) => CONQUISTA_MAP[id]).filter(Boolean);
  if (!obtidas.length) return '';
  return `<div class="fim-conquistas"><span>${obtidas.length === 1 ? 'Conquista desta descida' : 'Conquistas desta descida'}</span>${obtidas
    .map((c) => `<span class="conquista-mini" data-tip-title="${c.name}" data-tip="${c.desc}">${uiIcon(c.icon)}${c.name}</span>`).join('')}</div>`;
}

// ---------- Lista ----------

export function contagem() {
  const { obtidas, novas } = loadConquistas();
  return { feitas: CONQUISTAS.filter((c) => obtidas[c.id]).length, total: CONQUISTAS.length, novas: novas.length };
}

function linha(c, data, nova, stats) {
  const oculta = c.secreta && !data;
  const p = data ? null : progresso(c, stats);
  const lado = data ? `<small>${new Date(data).toLocaleDateString('pt-BR')}</small>` : p ? `<small>${p.atual} de ${p.meta}</small>` : '';
  return `<li class="item conquista ${data ? 'feita' : ''}">${uiIcon(oculta ? 'question' : c.icon)}
    <div><strong>${oculta ? 'Secreta' : c.name}</strong>${nova ? ' <small class="nova">nova</small>' : ''}<p>${oculta ? c.dica : c.desc}</p>
    ${p ? `<div class="progresso"><i style="width:${(p.atual / p.meta) * 100}%"></i></div>` : ''}</div>${lado}</li>`;
}

export function abrirConquistas() {
  const { obtidas, novas } = loadConquistas();
  const stats = loadStats();
  const { feitas, total } = contagem();
  $('lista-titulo').textContent = `Conquistas (${feitas} de ${total})`;
  $('lista-corpo').innerHTML = GRUPOS_CONQUISTA.map((g) => `<h3>${g.name}</h3><ul class="itens duas">${CONQUISTAS
    .filter((c) => c.grupo === g.id).map((c) => linha(c, obtidas[c.id], novas.includes(c.id), stats)).join('')}</ul>`).join('');
  if (novas.length) saveConquistas({ obtidas, novas: [] });
  openModal('modal-lista');
  $('modal-lista').firstElementChild.scrollTop = 0;
}
