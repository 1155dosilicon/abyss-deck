// Entrada do jogo: título, mapa, opções e teclado.

import { CARD_MAP, instantiateCard } from '../data/cards.js';
import { DIFFICULTIES, DIFFICULTY_MAP } from '../data/difficulty.js';
import { HEROES, HERO_MAP } from '../data/heroes.js';
import { RELIC_MAP } from '../data/relics.js';
import { BIOMES, FASES, TOTAL_FASES } from '../data/stages.js';
import { sound } from '../engine/audio.js';
import { ajustarAposLuta, lerNivel } from '../engine/adapt.js';
import { CURA_CHEFE, createRun } from '../engine/combat.js';
import { buildStageFromMapNode, generateRunMap, getNodeById, getReachableNodeIds } from '../engine/mapgen.js';
import { loadSavedRun, loadSettings, loadStats, recordFloorReached, saveActiveRun, saveSettings, saveStats } from '../engine/storage.js';
import { desenharPocoes, desenharReliquias, encerrarTurno, fecharTutorial, iniciarBatalha, teclaBatalha, tutorialAberto, usarLimite } from './batalha.js';
import { abrirConquistas, contagem, registrar } from './conquistas.js';
import { atualizarDica, ligarDicas } from './dica.js';
import { $, closeModal, modalAberto, nav, openModal, showScreen, state, telaAtiva } from './estado.js';
import { canvasFx } from './fx-canvas.js';
import { uiIcon } from './icons.js';
import { abrirEvento, abrirFim, abrirFogueira, abrirLoja, abrirPremio, abrirRecompensa, abrirTesouro, gradeDeCartas } from './paradas.js';
import { comecarTempo, abrirTempo, pausarTempo, retomarTempo, tempoDaSalva, tempoTexto } from './tempo.js';
import { pixelar } from './tela.js';

const PARADAS = {
  event: { icon: 'question', label: 'Encontro', desc: 'Alguém, ou alguma coisa, no caminho. Risco e prêmio.' },
  treasure: { icon: 'treasure', label: 'Baú', desc: 'Uma relíquia e um pouco de ouro.' },
  shop: { icon: 'shop', label: 'Mercador', desc: 'Cartas, relíquias, poções e remoção de carta.' },
  rest: { icon: 'camp', label: 'Fogueira', desc: 'Curar, forjar ou encantar uma carta.' },
};
const clique = (id, fn, som = 'click') => $(id).addEventListener('click', (e) => { if (som) sound.play(som); fn(e); });

// ---------- Título ----------

function abrirTitulo() {
  state.combat = null;
  state.actionQueue = [];
  pausarTempo();
  desenharTitulo();
  showScreen('title-screen');
  sound.tema('mapa');
}

function desenharTitulo() {
  const h = HERO_MAP[state.selectedHeroId];
  const relic = RELIC_MAP[h.starterRelic];
  const salva = loadSavedRun();
  const s = loadStats();
  $('btn-nova').textContent = 'Nova descida';
  delete $('btn-nova').dataset.certeza;
  $('btn-continuar').classList.toggle('oculto', !salva);
  if (salva) $('btn-continuar').innerHTML = `Continuar <small>${[`fase ${Math.max(1, salva.floor)}`, HERO_MAP[salva.heroId]?.name, tempoDaSalva(salva)].filter(Boolean).join(', ')}</small>`;
  desenharDiario();
  $('btn-dificuldade').innerHTML = `Dificuldade <small>${DIFFICULTY_MAP[state.difficulty].name}</small>`;
  $('btn-dificuldade').dataset.tip = DIFFICULTY_MAP[state.difficulty].desc;
  $('titulo-recorde').textContent = s.prototypeClears ? `${s.prototypeClears} ${s.prototypeClears === 1 ? 'vitória' : 'vitórias'} em ${s.runs} descidas` : s.bestFase ? `Mais fundo até agora: fase ${s.bestFase}` : '';
  document.querySelectorAll('#herois button').forEach((b) => {
    b.classList.toggle('escolhido', b.dataset.id === h.id);
    b.setAttribute('aria-pressed', b.dataset.id === h.id);
  });
  $('ficha-heroi').innerHTML = `
    <h2>${h.name} <small>${h.title}</small></h2>
    <p>${h.tagline}</p>
    <div>
      <span>${uiIcon('heart')}${h.maxHp} HP</span>
      <span data-tip-title="${relic.name}" data-tip="${relic.desc}">${uiIcon(relic.icon)}${relic.name}</span>
      <span data-tip-title="${h.limitName}" data-tip="${h.limitDesc}">${uiIcon('limit')}${h.limitName}</span>
    </div>`;
}

/** Botões de conquistas e tempo, no título e na pausa. */
function desenharDiario() {
  const { feitas, total, novas } = contagem();
  document.querySelectorAll('[data-op="conquistas"]').forEach((b) => { b.innerHTML = `Conquistas <small>${feitas} de ${total}</small>${novas ? ` <small class="nova">${novas === 1 ? 'nova' : 'novas'}</small>` : ''}`; });
  document.querySelectorAll('[data-op="tempo"]').forEach((b) => { b.innerHTML = `Tempo de jogo <small>${tempoTexto(Boolean(b.closest('.modal')))}</small>`; });
}

function montarHerois() {
  HEROES.forEach((h) => {
    const b = document.createElement('button');
    b.dataset.id = h.id;
    b.innerHTML = `<img src="${h.sprite}" alt="${h.name}" draggable="false">`;
    pixelar(b.firstElementChild);
    b.addEventListener('click', () => {
      sound.play('cardSnap');
      state.selectedHeroId = h.id;
      desenharTitulo();
    });
    $('herois').appendChild(b);
  });
}

// ---------- Descida ----------

/** `cena`: atalho de teste (?fase=), que não conta para recordes, conquistas nem tempo. */
function novaRun(seed = null, cena = false) {
  sound.play('cardSnap');
  if (!cena) saveStats({ runs: loadStats().runs + 1 });
  state.run = createRun(state.selectedHeroId, 0, state.difficulty, typeof seed === 'number' && Number.isFinite(seed) ? seed : null);
  state.run.nivel = lerNivel(loadSettings().nivel);
  state.run.mapState = generateRunMap(state.run.mapSeed);
  Object.assign(state.run, { conquistas: [], cena });
  saveActiveRun(state.run);
  comecarTempo();
  abrirMapa();
}

function continuarRun() {
  const salva = loadSavedRun();
  if (!salva) return;
  const uidCounter = { n: salva.uidN || 100 };
  const deck = salva.deck.filter((d) => CARD_MAP[d.id]).map((d) => instantiateCard(d.id, d.upgraded, uidCounter, d.edition));
  state.selectedHeroId = salva.heroId;
  state.run = { ...createRun(salva.heroId, salva.floor, salva.difficulty), ...salva, deck, uidCounter };
  retomarTempo();
  abrirMapa();
  const pendente = getNodeById(state.run.mapState, state.run.pendingNodeId);
  if (state.run.premio) abrirPremio(voltarAoMapa);
  else if (pendente) entrarNaSala(pendente);
}

function escolherNo(no) {
  const { run } = state;
  sound.play('mapStep');
  run.mapState.currentNodeId = no.id;
  run.mapState.visitedIds.push(no.id);
  run.pendingNodeId = no.id; // fechar o jogo no meio da sala volta para ela
  if (no.kind === 'fase') {
    run.floor = no.fase;
    if (!run.cena) recordFloorReached(no.fase);
  }
  saveActiveRun(run);
  entrarNaSala(no);
}

function sairDaSala() {
  state.run.pendingNodeId = null;
  state.run.loja = null;
  saveActiveRun(state.run);
}

function voltarAoMapa() {
  sairDaSala();
  abrirMapa();
}

function entrarNaSala(no) {
  if (no.kind === 'fase') {
    iniciarBatalha(buildStageFromMapNode(no), { venceu: aoVencerFase, perdeu: (c) => { registrar(['perfil', 'luta'], c); abrirFim(false, c); } });
  } else {
    ({ rest: abrirFogueira, shop: abrirLoja, treasure: abrirTesouro, event: abrirEvento })[no.type](voltarAoMapa);
  }
}

function aoVencerFase(stage) {
  const { run } = state;
  const s = loadStats();
  const final = stage.floor === TOTAL_FASES;
  if (!run.cena) saveStats({ faseVencida: Math.max(s.faseVencida, stage.floor) });
  if (final && !run.cena) saveStats({ prototypeClears: s.prototypeClears + 1, vitorias: { ...s.vitorias, [run.heroId]: (s.vitorias?.[run.heroId] || 0) + 1 } });
  registrar(final ? ['perfil', 'luta', 'vitoria', 'descida'] : ['perfil', 'luta', 'vitoria'], state.combat);
  if (final) {
    abrirFim(true, state.combat);
    return;
  }
  sound.play('victory');
  sound.tema('mapa');
  const mudou = ajustarAposLuta(run, stage, state.combat.stats.damageTaken);
  if (mudou) saveSettings({ nivel: run.nivel });
  if (stage.type === 'boss') run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * CURA_CHEFE));
  abrirRecompensa(stage, voltarAoMapa, mudou < 0 ? 'Essa doeu: o abismo afrouxa um pouco.' : '');
}

// ---------- Mapa ----------

const FAIXAS = Object.values(BIOMES).map((b) => ({ ...b, fases: FASES.filter((f) => f.biome === b.id).map((f) => f.n) }));
const FAIXA_H = 113;

/** Posição de cada nó, em unidades. As faixas alternam o sentido, como uma escada vista de lado. */
function posicoes(map) {
  const pos = {};
  FAIXAS.forEach((faixa, f) => {
    const passos = map.steps.filter((p) => faixa.fases.includes(p[0].fase));
    const [ini, fim] = [70, 588];
    passos.forEach((nos, i) => {
      const t = passos.length > 1 ? i / (passos.length - 1) : 0;
      const x = Math.round(f % 2 ? fim - t * (fim - ini) : ini + t * (fim - ini));
      const meio = f * FAIXA_H + 66;
      nos.forEach((no, k) => { pos[no.id] = { x, y: nos.length === 1 ? meio : meio + (k ? 24 : -24) }; });
    });
  });
  return pos;
}

function trilha(ctx, a, b, estado) {
  const n = Math.max(1, Math.floor(Math.hypot(b.x - a.x, b.y - a.y) / 6));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(a.x + ((b.x - a.x) * i) / n) - 1;
    const y = Math.round(a.y + ((b.y - a.y) * i) / n) - 1;
    ctx.fillStyle = '#0d0b14';
    ctx.fillRect(x - 1, y - 1, 4, 4);
    ctx.fillStyle = estado === 'aberta' ? '#f5cf6a' : estado === 'feita' ? '#d8cdb8' : '#4d4658';
    ctx.fillRect(x, y, 2, 2);
  }
}

function abrirMapa(soOlhar = false) {
  const { run } = state;
  const map = run.mapState;
  state.mapInspectOnly = soOlhar;
  $('mapa-vida').innerHTML = `${uiIcon('heart')}${run.hp}/${run.maxHp}`;
  $('mapa-ouro').innerHTML = `${uiIcon('gold')}${run.gold}`;
  $('mapa-baralho').innerHTML = `${uiIcon('deck')}${run.deck.length}`;
  $('mapa-aviso').textContent = soOlhar ? '' : map.currentNodeId ? 'Escolha o próximo passo' : 'Entre na fase 1';
  $('btn-voltar-luta').classList.toggle('oculto', !soOlhar);
  desenharPocoes($('mapa-pocoes'), false);
  desenharReliquias($('mapa-reliquias'));

  const pos = posicoes(map);
  const abertos = new Set(getReachableNodeIds(map));
  const feitos = new Set(map.visitedIds);
  const ctx = $('mapa-trilhas').getContext('2d');
  ctx.clearRect(0, 0, 640, 340);
  for (let i = 1; i < map.steps.length; i++) {
    for (const a of map.steps[i - 1]) {
      for (const b of map.steps[i]) {
        const estado = feitos.has(a.id) && feitos.has(b.id) ? 'feita' : a.id === map.currentNodeId ? 'aberta' : '';
        trilha(ctx, pos[a.id], pos[b.id], estado);
      }
    }
  }
  const nos = $('mapa-nos');
  nos.innerHTML = '';
  for (const no of map.steps.flat()) {
    const b = document.createElement('button');
    const fase = no.kind === 'fase' ? FASES[no.fase - 1] : null;
    const aberto = abertos.has(no.id);
    b.className = `no ${no.kind} ${no.type} ${feitos.has(no.id) ? 'feito' : ''} ${no.id === map.currentNodeId ? 'aqui' : ''} ${aberto ? 'aberto' : ''}`;
    b.style.setProperty('--x', pos[no.id].x);
    b.style.setProperty('--y', pos[no.id].y);
    if (fase) {
      b.innerHTML = no.type === 'elite' ? uiIcon('elite') : `${no.type === 'boss' ? uiIcon('crown') : ''}<b>${no.fase}</b>`;
      b.dataset.tipTitle = `Fase ${no.fase}: ${fase.name}`;
      b.dataset.tip = no.type === 'elite' ? 'Rota de elite: luta mais dura, com relíquia garantida.' : no.type === 'boss' ? 'Chefe. Vencer cura metade da vida.' : 'Combate.';
    } else {
      b.innerHTML = uiIcon(PARADAS[no.type].icon);
      b.dataset.tipTitle = PARADAS[no.type].label;
      b.dataset.tip = PARADAS[no.type].desc;
    }
    b.setAttribute('aria-label', b.dataset.tipTitle);
    b.disabled = !aberto || soOlhar;
    if (!b.disabled) {
      b.addEventListener('mouseenter', () => sound.play('hover'));
      b.addEventListener('click', (e) => { if (e.detail > 1) return; /* resto de um duplo clique na janela que fechou */ nos.querySelectorAll('button').forEach((x) => { x.disabled = true; }); escolherNo(no); });
    }
    nos.appendChild(b);
  }
  showScreen('map-screen');
  if (!soOlhar) sound.tema('mapa');
}

function alternarMapa() {
  if (telaAtiva('battle-screen')) {
    sound.play('mapStep');
    abrirMapa(true);
  } else if (telaAtiva('map-screen') && state.mapInspectOnly) {
    sound.play('click');
    showScreen('battle-screen');
  }
}

// ---------- Pilhas e opções ----------

function abrirCartas(pilha) {
  const c = state.combat;
  const [titulo, cartas] = {
    baralho: ['Baralho', () => state.run.deck],
    compra: ['Pilha de compra', () => [...c.drawPile].sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name))],
    descarte: ['Descarte', () => [...c.discardPile].reverse()],
    esgotadas: ['Esgotadas', () => c.exhaustPile],
  }[pilha];
  const lista = cartas();
  $('lista-titulo').textContent = `${titulo} (${lista.length})`;
  if (lista.length) gradeDeCartas($('lista-corpo'), lista);
  else $('lista-corpo').innerHTML = '<p class="sub">Vazia.</p>';
  openModal('modal-lista');
}

function abrirRegistro() {
  $('lista-titulo').textContent = 'Registro da batalha';
  $('lista-corpo').innerHTML = `<ol class="registro">${state.combat.log.slice(-60).reverse().map((l) => `<li>${l}</li>`).join('')}</ol>`;
  closeModal('modal-opcoes');
  openModal('modal-lista');
}

function desenharOpcoes() {
  const liga = (v) => (v ? 'ligado' : 'desligado');
  document.querySelectorAll('[data-op="som"]').forEach((b) => { b.innerHTML = `Som <small>${liga(!sound.muted)}</small>`; });
  document.querySelectorAll('[data-op="musica"]').forEach((b) => { b.innerHTML = `Música <small>${sound.musicEnabled ? 'ligada' : 'desligada'}</small>`; });
  $('op-velocidade').innerHTML = `Velocidade <small>${state.fastMode ? 'rápida' : 'normal'}</small>`;
  $('op-registro').classList.toggle('oculto', !telaAtiva('battle-screen'));
}
function abrirOpcoes() {
  desenharOpcoes();
  openModal('modal-opcoes');
  desenharDiario(); // com a janela já aberta: o relógio para aqui
}

/** A luta já acabou, mas a tela ainda anima o último golpe. */
const lutaDecidida = () => ['won', 'lost'].includes(state.combat?.phase) && modalAberto()?.id !== 'modal-parada'
  && (telaAtiva('battle-screen') || state.mapInspectOnly);

function sairParaMenu() {
  closeModal('modal-opcoes');
  if (lutaDecidida()) return; // sair agora desfaria a derrota ou perderia o prêmio
  closeModal('modal-parada');
  // Sala em andamento já foi salva na entrada; salvar aqui gravaria a vida do meio da luta.
  if (state.run && !state.run.pendingNodeId) saveActiveRun(state.run);
  abrirTitulo();
}

// ---------- Ligações ----------

Object.assign(nav, { titulo: abrirTitulo, novaRun, sairDaSala });

clique('btn-nova', (e) => {
  const b = e.currentTarget;
  if (loadSavedRun() && !b.dataset.certeza) {
    sound.play('click');
    b.dataset.certeza = '1';
    b.innerHTML = 'Nova descida <small>apagar a salva?</small>';
  } else novaRun();
}, null);
clique('btn-continuar', continuarRun, 'mapStep');
clique('btn-dificuldade', () => {
  const i = DIFFICULTIES.findIndex((d) => d.id === state.difficulty);
  state.difficulty = DIFFICULTIES[(i + 1) % DIFFICULTIES.length].id;
  saveSettings({ modo: state.difficulty });
  desenharTitulo();
  atualizarDica($('btn-dificuldade'));
});
document.querySelectorAll('[data-op="som"]').forEach((b) => b.addEventListener('click', () => { saveSettings({ muted: sound.toggleMute() }); sound.play('click'); desenharOpcoes(); }));
document.querySelectorAll('[data-op="musica"]').forEach((b) => b.addEventListener('click', () => { saveSettings({ musica: sound.toggleMusic() }); desenharOpcoes(); }));
clique('op-velocidade', () => { state.fastMode = !state.fastMode; saveSettings({ fastMode: state.fastMode }); desenharOpcoes(); });
clique('op-registro', abrirRegistro);
Object.entries({ conquistas: abrirConquistas, tempo: abrirTempo }).forEach(([op, abrir]) => {
  document.querySelectorAll(`[data-op="${op}"]`).forEach((b) => b.addEventListener('click', () => {
    sound.play('click');
    closeModal('modal-opcoes');
    abrir();
    desenharDiario();
  }));
});
clique('op-menu', sairParaMenu);
// No app a janela já abre em tela cheia e não tem X; no navegador é o contrário.
const noApp = window.location.protocol === 'app:';
document.querySelectorAll('[data-op="sair"]').forEach((b) => { b.hidden = !noApp; b.addEventListener('click', () => window.close()); });
document.querySelectorAll('[data-op="tela"]').forEach((b) => {
  b.hidden = noApp || !document.fullscreenEnabled;
  b.addEventListener('click', () => {
    sound.play('click');
    (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  });
});
document.addEventListener('fullscreenchange', () => {
  document.querySelectorAll('[data-op="tela"]').forEach((b) => { b.textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia'; });
});
document.querySelectorAll('[data-opcoes]').forEach((b) => b.addEventListener('click', () => { sound.play('click'); abrirOpcoes(); }));
document.querySelectorAll('[data-fecha]').forEach((b) => b.addEventListener('click', () => { sound.play('click'); closeModal(b.dataset.fecha); }));
document.querySelectorAll('.modal.solto').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) closeModal(m.id); }));

clique('hud-baralho', () => abrirCartas('baralho'));
clique('mapa-baralho', () => abrirCartas('baralho'));
clique('pilha-compra', () => abrirCartas('compra'));
clique('pilha-descarte', () => abrirCartas('descarte'));
clique('pilha-esgotadas', () => abrirCartas('esgotadas'));
clique('btn-mapa', alternarMapa, null);
clique('btn-voltar-luta', alternarMapa, null);
clique('btn-fim', encerrarTurno, null);
clique('btn-limite', usarLimite, null);
clique('tutorial-ok', fecharTutorial);
$('parada').addEventListener('click', (e) => {
  const b = e.target.closest('[data-parada]');
  if (!b) return;
  sound.play('click');
  if (b.dataset.parada === 'baralho') abrirCartas('baralho'); else abrirOpcoes();
});
// Depois de um clique do mouse o botão não guarda o foco: Espaço continua encerrando o turno.
document.addEventListener('click', (e) => { if (e.detail > 0) e.target.closest('.tela button')?.blur(); });
ligarDicas(() => state.dragging);

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  const modal = modalAberto();
  const solto = document.querySelector('.modal.solto:not(.oculto)');
  const naParada = !solto && modal?.id === 'modal-parada' && !$('parada').querySelector('.fim');
  if (k === 'escape') {
    if (state.dragging) window.dispatchEvent(new PointerEvent('pointercancel'));
    else if (solto) closeModal(solto.id);
    else if (!modal && telaAtiva('battle-screen') && tutorialAberto()) fecharTutorial();
    else if (!modal && telaAtiva('map-screen') && state.mapInspectOnly) alternarMapa();
    else if ((!modal || naParada) && !telaAtiva('title-screen')) abrirOpcoes();
  } else if (!modal && k === 'm') alternarMapa();
  else if ((!modal || naParada) && k === 'd' && !telaAtiva('title-screen')) abrirCartas('baralho');
  else if (telaAtiva('battle-screen')) teclaBatalha(e);
});

// Sem isto, voltar do mapa para a batalha repetiria a última faixa.
['faixa', 'corte-limite'].forEach((id) => $(id).addEventListener('animationend', (e) => { if (e.target.id === id) e.target.classList.remove('mostra'); }));
canvasFx.init();
sound.iniciar();
document.querySelectorAll('[data-ico]').forEach((el) => { el.innerHTML = uiIcon(el.dataset.ico); });
pixelar($('hero-sprite'));
montarHerois();
desenharOpcoes();
registrar(['perfil']); // o que já foi feito antes das conquistas existirem
abrirTitulo();

// Gancho de introspecção para testes automatizados e agentes (somente leitura + cena).
window.__abyss = {
  state,
  snapshot: () => ({
    screen: document.querySelector('.tela.ativa')?.id || null,
    modal: modalAberto()?.id || null,
    heroId: state.run?.heroId || state.selectedHeroId,
    floor: state.run?.floor || 0,
    hp: state.run?.hp ?? null,
    gold: state.run?.gold ?? null,
    combat: state.combat ? {
      turn: state.combat.turn,
      phase: state.combat.phase,
      seed: state.combat.seed,
      energy: state.combat.player.energy,
      hand: state.combat.hand.map((c) => ({ uid: c.uid, id: c.id, cost: c.cost })),
      enemies: state.combat.enemies.map((e) => ({ uid: e.uid, id: e.id, hp: e.hp, posture: e.posture, broken: e.broken })),
      actionLog: state.combat.actionLog,
    } : null,
  }),
};

// Atalho de teste: ?fase=7&hero=guardian&seed=42&elite=1 começa direto na fase, de forma determinística.
const params = new URLSearchParams(window.location.search);
if (params.has('fase')) {
  if (HERO_MAP[params.get('hero')]) state.selectedHeroId = params.get('hero');
  if (DIFFICULTY_MAP[params.get('diff')]) state.difficulty = params.get('diff');
  const seed = params.has('seed') ? Number(params.get('seed')) : null;
  novaRun(Number.isFinite(seed) ? seed : null, true);
  const idNo = `f${params.get('fase')}${params.get('elite') === '1' ? 'e' : ''}`;
  const no = getNodeById(state.run.mapState, idNo) || getNodeById(state.run.mapState, `f${params.get('fase')}`);
  if (no) escolherNo(no);
}
