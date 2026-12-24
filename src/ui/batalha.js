// Tela de batalha.

import { ELEMENT_META } from '../data/cards.js';
import { POTION_MAP } from '../data/potions.js';
import { RELICS, RELIC_MAP } from '../data/relics.js';
import { AFFIXES, BIOMES } from '../data/stages.js';
import { sound } from '../engine/audio.js';
import {
  activateLimitBreak, computeDamageBreakdown, endPlayerTurn, estimateEnemyDamage, playCard, previewCardImpact, previewIncomingDamage,
  snapshotCombat, startCombat, usePotion,
} from '../engine/combat.js';
import { TOTAL_FASES } from '../data/stages.js';
import { criarFatos, observar } from '../engine/achievements.js';
import { STATUS_DEFS } from '../engine/status.js';
import { loadSettings, loadStats, saveSettings, saveStats } from '../engine/storage.js';
import { copiarPele } from './brilho.js';
import { formatCardDesc, renderCardEl } from './carta.js';
import { recolherAviso } from './conquistas.js';
import { dicaAcima, esconderDica } from './dica.js';
import { mostrarFaixa, pausaDeImpacto, spawnElementFx, spawnFloatingText, spawnSpeechBubble, triggerLimitCutIn, triggerShake } from './effects.js';
import { $, closeModal, modalAberto, reanimar, showScreen, sleep, sorteia, state, telaAtiva } from './estado.js';
import { canvasFx } from './fx-canvas.js';
import { uiIcon } from './icons.js';
import { pixelar, u } from './tela.js';

const STATUS_META = STATUS_DEFS;

let aoVencer = null;
let aoPerder = null;
let inicio = { breaks: 0, kills: 0 };
let timerConta = 0;

const ancoraDe = (uid) => $(`inimigo-${uid}`);
const pct = (v, max) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;

/** O jogador pode agir? (animação de carta não bloqueia; turno inimigo sim) */
export const podeAgir = () => Boolean(state.combat) && state.combat.phase === 'player' && !state.enemyPhase;

export function iniciarBatalha(stage, { venceu, perdeu }) {
  aoVencer = venceu;
  aoPerder = perdeu;
  inicio = { breaks: state.run.breaks, kills: state.run.kills };
  const c = startCombat(state.run, stage);
  Object.assign(state, { combat: c, fatos: criarFatos(), busy: false, enemyPhase: false, actionQueue: [], hoveredCard: null, dragging: null });
  $('mao').innerHTML = '';
  $('conta').classList.add('oculto');
  const ensina = !loadSettings().tutorialDone;
  $('tutorial').classList.toggle('oculto', !ensina);
  montarCombatentes();
  showScreen('battle-screen');
  recolherAviso();
  renderBattle();
  sound.play('shuffle');
  sound.tema(stage.type !== 'boss' ? 'luta' : stage.floor === TOTAL_FASES ? 'final' : 'chefe');
  if (!ensina) apresentar(c); // senão, espera o tutorial fechar
}

function apresentar(c) {
  mostrarFaixa(c.stage.name, c.stage.intro, 'longa');
  setTimeout(() => {
    const falante = c.enemies.find((e) => e.quotes.length && e.hp > 0);
    if (state.combat === c && falante) spawnSpeechBubble(ancoraDe(falante.uid), sorteia(falante.quotes));
  }, 2700);
}

export const tutorialAberto = () => !$('tutorial').classList.contains('oculto');
export function fecharTutorial() {
  saveSettings({ tutorialDone: true });
  $('tutorial').classList.add('oculto');
  const c = state.combat;
  if (c && c.turn === 1 && !c.actionLog.length) apresentar(c);
}

function montarCombatentes() {
  const c = state.combat;
  const bioma = BIOMES[c.stage.biome];
  $('arena-fundo').style.backgroundImage = `url('${bioma.bg}')`;
  canvasFx.setBiome(bioma.particleStyle);
  $('hero-sprite').src = c.hero.sprite;
  $('hero-nome').textContent = c.hero.name;

  const zona = $('inimigos');
  zona.innerHTML = '';
  c.enemies.forEach((en, i) => {
    const box = document.createElement('div');
    box.className = `unidade inimigo tier-${en.tier}`;
    box.dataset.uid = en.uid;
    box.innerHTML = `
      <div class="intencao" data-r="intencao"></div>
      <div class="corpo" id="inimigo-${en.uid}"><img src="${en.sprite}" alt="${en.name}" draggable="false"><span class="previa oculto"></span></div>
      <div class="placa">
        <div class="nome">${en.name}</div>
        <div class="barra"><i class="rastro" data-r="rastro"></i><i class="cheia" data-r="vida"></i><i class="corte"></i><b data-r="vida-txt"></b><em class="escudo oculto" data-r="escudo"></em></div>
        <div class="linha">
          ${en.weaknesses.map((w) => `<span class="fraqueza" data-el="${w}" data-tip-title="Fraco contra ${ELEMENT_META[w].label}" data-tip="Leva 25% mais dano e perde 1 de Postura por golpe.">${uiIcon(ELEMENT_META[w].icon)}</span>`).join('')}
          <span class="postura" data-r="postura" data-tip-title="Postura" data-tip="Acerte as fraquezas para esvaziar. Em zero é BREAK: perde o turno e leva 50% mais dano."></span>
        </div>
        <div class="linha">${en.trait ? `<span class="traco" data-tip-title="${en.trait.name}" data-tip="${en.trait.desc}">${uiIcon(en.trait.icon)}</span>` : ''}<span class="linha" data-r="status"></span></div>
      </div>`;
    pixelar(box.querySelector('.corpo img'));
    box.addEventListener('click', () => {
      if (!podeAgir() || en.hp <= 0) return;
      sound.play('click');
      c.selectedEnemyIndex = i;
      renderBattle();
    });
    box.addEventListener('animationend', (e) => { if (e.animationName === 'morre') box.classList.add('sumiu'); });
    zona.appendChild(box);
  });
}

// ---------- Desenho ----------

export function renderBattle() {
  if (!state.combat) return;
  renderHud();
  renderUnits();
  renderHand();
}

const TECLAS_POCAO = ['z', 'x', 'c'];

export function desenharPocoes(el, usavel) {
  el.innerHTML = '';
  for (let i = 0; i < (state.run.maxPotions || 3); i++) {
    const p = POTION_MAP[state.run.potions[i]];
    const b = document.createElement('button');
    b.className = `pocao ${p ? '' : 'vazia'}`;
    b.innerHTML = p ? uiIcon(p.icon) : '';
    b.dataset.tipTitle = p ? `${p.name}${usavel && TECLAS_POCAO[i] ? ` (${TECLAS_POCAO[i].toUpperCase()})` : ''}` : 'Espaço de poção';
    b.setAttribute('aria-label', b.dataset.tipTitle);
    b.dataset.tip = p ? `${p.desc}${usavel ? ' Clique para beber: não gasta Mana.' : ''}` : 'Vazio.';
    b.disabled = !p || !usavel || !podeAgir();
    if (p && usavel) b.addEventListener('click', (e) => { if (e.detail < 2) usarPocao(i); });
    el.appendChild(b);
  }
}

export function desenharReliquias(el) {
  el.innerHTML = state.run.relics.map((id) => RELIC_MAP[id]).filter(Boolean)
    .map((r) => `<span class="reliquia" data-relic-id="${r.id}" data-tip-title="${r.name}" data-tip="${r.desc}">${uiIcon(r.icon)}</span>`).join('');
}

function renderHud() {
  const { run, stage, turn } = state.combat;
  $('hud-ouro').innerHTML = `${uiIcon('gold')}${run.gold}`;
  $('hud-baralho').innerHTML = `${uiIcon('deck')}${run.deck.length}`;
  $('hud-fase').innerHTML = `Fase ${stage.floor} <span>${stage.name}</span>`;
  $('hud-turno').textContent = `Turno ${turn}`;
  $('hud-afixos').innerHTML = (stage.affixes || []).map((id) => AFFIXES[id]).filter(Boolean)
    .map((a) => `<span class="afixo" data-tip-title="${a.name}" data-tip="${a.desc}">${uiIcon(a.icon)}${a.name}</span>`).join('');
  desenharPocoes($('hud-pocoes'), true);
  desenharReliquias($('hud-reliquias'));
}

const chipsStatus = (status) => Object.entries(status || {}).filter(([k, v]) => v > 0 && STATUS_META[k])
  .map(([k, v]) => `<span class="status ${STATUS_META[k].pos ? 'bom' : 'ruim'}" data-tip-title="${STATUS_META[k].label} ${v}" data-tip="${STATUS_META[k].desc}">${uiIcon(STATUS_META[k].icon)}${v}</span>`).join('');

/** Desenha os combatentes a partir de `foto` (estado no momento de um evento) ou do estado atual. */
function renderUnits(foto = snapshotCombat(state.combat)) {
  const c = state.combat;
  const { run } = c;
  $('hero-escudo').classList.toggle('oculto', foto.block <= 0);
  $('hero-escudo').innerHTML = `${uiIcon('shield')}${foto.block}`;
  $('hero-vida').style.width = pct(foto.hp, run.maxHp);
  $('hero-rastro').style.width = pct(foto.hp, run.maxHp);
  $('hero-vida-txt').textContent = `${foto.hp}/${run.maxHp}`;
  $('heroi').classList.toggle('por-um-fio', foto.hp > 0 && foto.hp <= run.maxHp * 0.25);
  $('hero-limite').style.width = pct(foto.limit, run.maxLimit);
  $('hero-limite').parentElement.classList.toggle('pronto', foto.limit >= run.maxLimit);
  $('hero-status').innerHTML = chipsStatus(foto.status);

  const vem = previewIncomingDamage(c);
  const aviso = $('hero-aviso');
  const mostra = vem.totalDamage > 0 && podeAgir();
  aviso.classList.toggle('oculto', !mostra);
  aviso.classList.toggle('perigo', vem.unblockedDamage > 0);
  aviso.innerHTML = vem.unblockedDamage > 0 ? `${uiIcon('warn')}Vai levar ${vem.unblockedDamage}` : `${uiIcon('shield')}Bloqueia tudo`;
  const depois = mostra ? Math.max(0, foto.hp - vem.unblockedDamage) : foto.hp;
  $('hero-corte').style.left = pct(depois, run.maxHp);
  $('hero-corte').style.width = pct(foto.hp - depois, run.maxHp);

  foto.enemies.forEach((ve, i) => {
    const en = { ...c.enemies[i], ...ve };
    const box = document.querySelector(`.inimigo[data-uid="${en.uid}"]`);
    if (!box) return;
    const r = (nome) => box.querySelector(`[data-r="${nome}"]`);
    const morto = en.hp <= 0;
    box.classList.toggle('mirado', i === c.selectedEnemyIndex && !morto);
    box.classList.toggle('quebrado', Boolean(en.broken) && !morto);
    box.classList.toggle('morto', morto);
    r('vida').style.width = pct(en.hp, en.maxHp);
    r('rastro').style.width = pct(en.hp, en.maxHp);
    r('vida-txt').textContent = `${en.hp}/${en.maxHp}`;
    r('escudo').classList.toggle('oculto', en.block <= 0);
    r('escudo').innerHTML = `${uiIcon('shield')}${en.block}`;
    r('postura').innerHTML = Array.from({ length: en.maxPosture }, (_, p) => uiIcon(p < en.posture && !en.broken ? 'posture' : 'posture_off')).join('');
    r('status').innerHTML = chipsStatus(en.status);
    desenharIntencao(r('intencao'), en, foto.status, morto);
  });
}

function desenharIntencao(el, en, statusJogador, morto) {
  const it = en.currentIntent;
  el.className = `intencao ${morto || !it ? 'some' : it.kind}`;
  if (morto || !it) return;
  let icone = 'fury';
  let valor = '';
  if (it.kind === 'stunned') icone = 'posture';
  else if (it.kind === 'attack' || it.kind === 'heavy') {
    icone = it.kind === 'heavy' ? 'warn' : 'slash';
    valor = `${estimateEnemyDamage(en, it, statusJogador)}${it.hits > 1 ? `×${it.hits}` : ''}`;
  } else if (it.kind === 'block' || it.kind === 'blockAll') {
    icone = 'shield';
    valor = `+${it.value}`;
  }
  el.innerHTML = `${uiIcon(icone)}${valor ? `<b>${valor}</b>` : ''}<span>${it.label}</span>`;
  el.dataset.tipTitle = it.label;
  el.dataset.tip = it.desc || 'O que ele fará no próximo turno.';
}

/** Cada carta mantém o mesmo elemento enquanto está na mão: sem piscar e sem perder o hover. */
function renderHand() {
  const c = state.combat;
  const { run, hero } = c;
  const ativo = podeAgir();
  $('mana').innerHTML = `${uiIcon('mana')}<b>${c.player.energy}</b><span>/${c.player.maxEnergy}</span>`;
  $('mana').classList.toggle('zerada', c.player.energy === 0);
  $('pilha-compra').innerHTML = `${uiIcon('draw')}${c.drawPile.length}`;
  $('pilha-descarte').innerHTML = `${uiIcon('discard')}${c.discardPile.length}`;
  $('pilha-esgotadas').innerHTML = `${uiIcon('exhaust')}${c.exhaustPile.length}`;
  $('pilha-esgotadas').classList.toggle('oculto', !c.exhaustPile.length);

  const lim = $('btn-limite');
  lim.disabled = !ativo || run.limit < run.maxLimit;
  lim.innerHTML = `${uiIcon('limit')}<span>${run.limit >= run.maxLimit ? 'Limite (Q)' : `Limite ${Math.floor((run.limit / run.maxLimit) * 100)}%`}</span>`;
  lim.dataset.tipTitle = hero.limitName;
  lim.dataset.tip = `${hero.limitDesc} O Limite enche ao jogar cartas, apanhar e causar BREAK.`;
  const fim = $('btn-fim');
  fim.disabled = !ativo;
  fim.classList.toggle('sugerido', ativo && lim.disabled && !c.hand.some((x) => x.cost <= c.player.energy));

  const maoEl = $('mao');
  const mao = state.enemyPhase ? [] : c.hand;
  const atuais = new Map([...maoEl.children].map((el) => [el.dataset.uid, el]));
  const ficam = new Set(mao.map((x) => x.uid));
  atuais.forEach((el, uid) => { if (!ficam.has(uid)) el.remove(); });
  const mira = c.enemies[c.selectedEnemyIndex]?.hp > 0 ? c.enemies[c.selectedEnemyIndex] : c.enemies.find((e) => e.hp > 0);
  maoEl.style.setProperty('--n', Math.max(1, mao.length));
  let novas = 0;
  mao.forEach((card, i) => {
    const alvo = card.target === 'enemy' ? mira : null;
    const jogavel = ativo && card.cost <= c.player.energy;
    let el = atuais.get(card.uid);
    if (el) {
      el.querySelector('.carta-texto span').innerHTML = formatCardDesc(card, c, alvo);
    } else {
      el = renderCardEl(card, { combat: c, alvo, tecla: i + 1 });
      el.classList.add('chega');
      el.style.animationDelay = `${novas++ * 40}ms`;
      el.addEventListener('animationend', () => el.classList.remove('chega'), { once: true });
      ligarCartaDaMao(card, el);
    }
    el.classList.toggle('apagada', !jogavel);
    el.style.setProperty('--arco', Math.min(3, Math.round(Math.abs(i - (mao.length - 1) / 2) ** 2)));
    const kbd = el.querySelector('kbd');
    if (kbd) kbd.textContent = i < 9 ? i + 1 : '';
    if (maoEl.children[i] !== el) maoEl.insertBefore(el, maoEl.children[i] || null);
  });
}

// ---------- Mirar e jogar ----------

function limparPrevia() {
  canvasFx.setAimArrow(null);
  if (!state.busy) $('conta').classList.add('oculto');
  document.querySelectorAll('.previa').forEach((el) => el.classList.add('oculto'));
  document.querySelectorAll('.inimigo .corte').forEach((el) => { el.style.width = '0'; });
  document.querySelectorAll('.fraqueza.acerta, .postura .cai').forEach((el) => el.classList.remove('acerta', 'cai'));
}

/** Mostra o que a carta faria agora. Devolve o impacto no alvo. */
function preverCarta(card, uidAlvo = null) {
  limparPrevia();
  const c = state.combat;
  if (!c || !podeAgir() || card.cost > c.player.energy) return null;
  const vivo = (e) => e && e.hp > 0;
  const alvo = c.enemies.find((e) => e.uid === uidAlvo && vivo(e)) || (vivo(c.enemies[c.selectedEnemyIndex]) ? c.enemies[c.selectedEnemyIndex] : c.enemies.find(vivo));
  if (!alvo) return null;
  const impacto = previewCardImpact(c, card, alvo);

  const golpe = card.effects.find((e) => e.kind === 'damage' || e.kind === 'damageFromBlock');
  if (golpe) {
    const cru = golpe.kind === 'damage' ? golpe.amount : Math.round((c.player.block + (card.effects.find((e) => e.kind === 'block')?.amount || 0)) * (golpe.multiplier || 1));
    mostrarConta(computeDamageBreakdown(cru, golpe.element || card.element, c, alvo, {
      breakBonus: golpe.breakBonus || 0, comboScale: golpe.comboScale || 0, includeFirstAttack: card.type === 'attack', edition: card.edition || 'base',
    }));
  }
  const elementos = new Set([card.element, ...card.effects.map((e) => e.element)]);
  for (const t of impacto.targets) {
    const en = c.enemies.find((e) => e.uid === t.uid);
    const box = document.querySelector(`.inimigo[data-uid="${t.uid}"]`);
    if (!box || !vivo(en)) continue;
    const resta = Math.max(0, en.hp - t.hpDamage);
    box.querySelector('.corte').style.left = pct(resta, en.maxHp);
    box.querySelector('.corte').style.width = pct(en.hp - resta, en.maxHp);
    const tag = box.querySelector('.previa');
    if (t.totalDamage > 0 || t.postureDrop > 0) {
      tag.className = `previa ${t.willKill ? 'mata' : t.willBreak ? 'quebra' : ''}`;
      tag.textContent = t.willKill ? 'Mata' : t.willBreak ? 'BREAK' : t.totalDamage > 0 ? `-${t.totalDamage}` : `-${t.postureDrop} Postura`;
    }
    box.querySelectorAll('.fraqueza').forEach((w) => w.classList.toggle('acerta', elementos.has(w.dataset.el)));
    if (!en.broken) [...box.querySelectorAll('.postura .ico')].slice(Math.max(0, en.posture - t.postureDrop), en.posture).forEach((p) => p.classList.add('cai'));
  }
  return { alvo, t: impacto.targets.find((t) => t.uid === alvo.uid) };
}

function apontar(el, x, y, t) {
  const r = el.getBoundingClientRect();
  canvasFx.setAimArrow({ x0: r.left + r.width / 2, y0: r.top + 4 * u(), x1: x, y1: y, modo: t?.willKill ? 'kill' : t?.willBreak ? 'break' : 'normal' });
}
const centroDe = (uid) => {
  const r = ancoraDe(uid).getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height * 0.5];
};

function semMana() {
  sound.play('error');
  reanimar($('mana'), 'nega');
}

function ligarCartaDaMao(card, el) {
  el.addEventListener('mouseenter', () => {
    if (state.dragging || !podeAgir()) return;
    sound.play('hover');
    state.hoveredCard = card;
    const p = preverCarta(card);
    if (p && card.target === 'enemy') apontar(el, ...centroDe(p.alvo.uid), p.t);
    dicaAcima(el, el.dataset.termos.split('|').filter(Boolean));
  });
  el.addEventListener('mouseleave', () => {
    if (state.dragging) return;
    if (state.hoveredCard === card) {
      state.hoveredCard = null;
      limparPrevia();
    }
    esconderDica();
  });
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !podeAgir()) return;
    if (card.cost > state.combat.player.energy) { semMana(); return; }
    e.preventDefault();
    esconderDica();
    const [x0, y0] = [e.clientX, e.clientY];
    const sob = (ev) => document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.inimigo:not(.morto)');
    const move = (ev) => {
      if (!state.dragging && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6 * u()) return;
      state.dragging = card;
      el.classList.add('arrastando');
      const uid = sob(ev)?.dataset.uid;
      const p = preverCarta(card, uid);
      apontar(el, ...(uid && card.target === 'enemy' ? centroDe(uid) : [ev.clientX, ev.clientY]), p?.t);
    };
    const solta = (ev) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', solta);
      window.removeEventListener('pointercancel', solta);
      const arrastou = Boolean(state.dragging);
      state.dragging = null;
      state.hoveredCard = null;
      el.classList.remove('arrastando');
      limparPrevia();
      if (ev.type === 'pointercancel' || modalAberto() || !telaAtiva('battle-screen')) return;
      const uid = arrastou ? sob(ev)?.dataset.uid : null;
      if (arrastou && !uid && ev.clientY > $('mao').getBoundingClientRect().top) return; // devolveu para a mão
      jogarCarta(card, uid);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', solta);
    window.addEventListener('pointercancel', solta);
  });
}

// ---------- Conta do dano ----------

const fmtMult = (m) => String(Number(m.toFixed(2)));
const etapa = (s) => `<span style="color:${s.color || '#aaa19f'}">${s.kind === 'base' ? s.value : s.kind === 'add' ? `+${s.value}` : `×${s.value}`} ${s.label.replace('!', '')}</span>`;

function mostrarConta({ base, mult, total, steps }) {
  clearTimeout(timerConta);
  $('conta').classList.remove('oculto');
  $('conta-base').textContent = base;
  $('conta-mult').textContent = fmtMult(mult);
  $('conta-total').textContent = total;
  $('conta-etapas').innerHTML = steps.length > 1 ? steps.map(etapa).join('') : '';
}

/** Soma a conta em voz alta, etapa por etapa. */
async function animarConta(b) {
  if (!b?.steps?.length) return;
  let base = 0;
  let mult = 1;
  for (let i = 0; i < b.steps.length; i++) {
    const s = b.steps[i];
    if (s.kind === 'mult') mult *= s.value;
    else base += s.value;
    mostrarConta({ base, mult, total: Math.floor(base * mult + 1e-6), steps: b.steps.slice(0, i + 1) });
    if (b.steps.length === 1) break;
    if (s.kind === 'mult') sound.playMultHit(i);
    else sound.playChipTick(i);
    reanimar($(s.kind === 'mult' ? 'conta-mult' : 'conta-base'), 'pula');
    if (s.relicId) pularReliquia(s.relicId);
    await sleep(85);
  }
  $('conta-total').textContent = b.total;
  reanimar($('conta-total'), 'pula');
}

const pularReliquia = (id) => reanimar(document.querySelector(`#hud-reliquias [data-relic-id="${id}"]`), 'pula');

// ---------- Ações ----------

/** Executa uma ação; se outra ainda anima, entra na fila em vez de se perder. */
async function executar(acao) {
  if (!podeAgir()) return;
  if (state.busy) {
    if (state.actionQueue.length < 5) state.actionQueue.push(acao);
    return;
  }
  const c = state.combat;
  limparPrevia();
  state.busy = true;
  $('faixa').classList.remove('mostra'); // quem já sabe o que fazer não espera a apresentação
  esconderDica();
  try {
    await acao(c);
  } finally {
    if (state.combat === c) {
      state.busy = false;
      state.enemyPhase = false;
    }
  }
  if (state.combat !== c) return;
  renderBattle();
  clearTimeout(timerConta);
  timerConta = setTimeout(() => { if (!state.hoveredCard && !state.busy) $('conta').classList.add('oculto'); }, 850);
  if (c.phase === 'won' || c.phase === 'lost') {
    state.actionQueue = [];
    await sleep(600);
    if (state.combat !== c) return;
    const s = loadStats();
    if (!state.run.cena) saveStats({ totalBreaks: s.totalBreaks + state.run.breaks - inicio.breaks, totalKills: s.totalKills + state.run.kills - inicio.kills });
    closeModal('modal-opcoes');
    closeModal('modal-lista');
    if (c.phase === 'won') aoVencer(c.stage);
    else aoPerder(c);
    return;
  }
  const proxima = state.actionQueue.shift();
  if (proxima) executar(proxima);
}

function voarCarta(el) {
  if (!el) return;
  const r = el.getBoundingClientRect();
  const copia = el.cloneNode(true);
  copiarPele(el, copia);
  copia.className = `${el.className} voando`;
  copia.style.left = `${r.left}px`;
  copia.style.top = `${r.top}px`;
  copia.style.setProperty('--dx', `${window.innerWidth / 2 - r.left - r.width / 2}px`);
  copia.style.setProperty('--dy', `${window.innerHeight * 0.4 - r.top - r.height / 2}px`);
  $('battle-screen').appendChild(copia);
  setTimeout(() => copia.remove(), 260);
}

/** Alvo no momento do comando: trocar de alvo com a jogada na fila não a desvia. */
const miraAtual = () => state.combat?.enemies[state.combat.selectedEnemyIndex]?.uid;
const alvoDe = (c, uid) => c.enemies.find((e) => e.uid === uid && e.hp > 0) || c.enemies[c.selectedEnemyIndex];

export function jogarCarta(card, uidAlvo = null) {
  const mira = uidAlvo || miraAtual();
  executar(async (c) => {
    if (!c.hand.includes(card)) return;
    if (card.cost > c.player.energy) { semMana(); return; }
    const alvo = alvoDe(c, mira);
    if (uidAlvo && card.target === 'enemy') c.selectedEnemyIndex = c.enemies.indexOf(alvo);
    const el = document.querySelector(`#mao [data-uid="${card.uid}"]`);
    const res = playCard(c, card.uid, alvo?.uid);
    if (!res.ok) return;
    state.hoveredCard = null;
    sound.play('cardSnap');
    voarCarta(el);
    renderHand();
    if (card.type === 'attack') reanimar($('hero-corpo'), 'avanca');
    else {
      sound.play(card.fx || 'buff');
      spawnElementFx($('hero-corpo'), card.fx || 'shield');
    }
    await animarEventos(res.events, card.fx || 'slash', false);
  });
}

function usarPocao(i) {
  const id = state.run.potions[i];
  if (!id || state.actionQueue.some((a) => a.pocao === i)) return; // a mesma já está na fila
  const mira = miraAtual();
  const beber = async (c) => {
    // Outra poção bebida antes na fila encolhe o cinto: acha esta pelo id.
    const lugar = state.run.potions[i] === id ? i : state.run.potions.indexOf(id);
    if (lugar < 0) return;
    const res = usePotion(c, lugar, alvoDe(c, mira)?.uid);
    if (!res.ok) return;
    sound.play('potion');
    spawnElementFx($('hero-corpo'), res.potion.fx || 'heal');
    renderHud();
    renderHand();
    await animarEventos(res.events, res.potion.fx || 'arcane', false);
  };
  beber.pocao = i;
  executar(beber);
}

export function usarLimite() {
  executar(async (c) => {
    if (state.run.limit < state.run.maxLimit) return;
    sound.play('limit');
    triggerLimitCutIn(c.hero);
    await new Promise((ok) => setTimeout(ok, 780)); // a faixa tem duração fixa
    if (state.combat !== c) return;
    const res = activateLimitBreak(c);
    if (!res.ok) return;
    triggerShake(true);
    renderHand();
    await animarEventos(res.events, 'ult', false);
  });
}

export function encerrarTurno() {
  executar(async (c) => {
    sound.play('click');
    state.enemyPhase = true;
    state.actionQueue = []; // um segundo toque em E não encerra o turno seguinte
    state.hoveredCard = null;
    renderBattle();
    await sleep(160);
    if (state.combat !== c) return;
    const res = endPlayerTurn(c);
    await animarEventos(res.events, 'slash', true);
    if (state.combat === c && c.phase === 'player') {
      sound.play('cardDraw');
      mostrarFaixa('Seu turno', '', 'curta');
    }
  });
}

export function trocarAlvo() {
  const c = state.combat;
  if (!podeAgir()) return;
  const vivos = c.enemies.map((e, i) => (e.hp > 0 ? i : -1)).filter((i) => i >= 0);
  if (vivos.length < 2) return;
  c.selectedEnemyIndex = vivos[(vivos.indexOf(c.selectedEnemyIndex) + 1) % vivos.length];
  sound.play('click');
  renderBattle();
}

async function animarEventos(eventos, fxPadrao, turnoInimigo) {
  const c = state.combat;
  observar(state.fatos, eventos);
  const heroi = $('hero-corpo');
  let combo = 0;
  let contou = false;
  for (const ev of eventos) {
    if (state.combat !== c) return; // saiu da batalha no meio da animação
    const alvo = ev.enemyUid ? ancoraDe(ev.enemyUid) : null;
    switch (ev.kind) {
      case 'enemyAttackStart':
        reanimar(alvo, 'investe');
        await sleep(ev.heavy ? 260 : 160);
        break;
      case 'enemyDamage': {
        if (!turnoInimigo && !contou && ev.breakdown) {
          contou = true;
          await animarConta(ev.breakdown);
          if (state.combat !== c) return;
        }
        const fx = ev.dot ? 'fire' : ev.fx || fxPadrao;
        const forte = ev.broken || ev.amount >= 22 || fx === 'ult';
        sound.play(fx, combo++);
        reanimar(alvo, 'apanha');
        spawnElementFx(alvo, fx);
        spawnFloatingText(alvo, ev.amount > 0 ? ev.amount : 'Bloqueou', ev.amount <= 0 ? 'escudo' : ev.amount >= 45 ? 'enorme' : forte ? 'critico' : ev.weak ? 'fraco' : 'dano');
        triggerShake(forte);
        renderUnits(ev.snap);
        if (forte && !turnoInimigo) await pausaDeImpacto(ev.amount >= 45 ? 110 : 60);
        await sleep(turnoInimigo ? 160 : forte ? 170 : 110);
        break;
      }
      case 'enemyKilled':
        sound.play('enemyDie');
        canvasFx.desmanchar(alvo?.querySelector('img'));
        triggerShake(true);
        await pausaDeImpacto(90);
        break;
      case 'postureHit':
        sound.play('lightning', combo++);
        spawnElementFx(alvo, 'lightning');
        spawnFloatingText(alvo, `-${ev.amount} Postura`, 'fraco', -14);
        await sleep(110);
        break;
      case 'break':
        sound.play('break');
        spawnElementFx(alvo, 'break');
        triggerShake(true);
        mostrarFaixa('BREAK', `${ev.name} perdeu a guarda e o turno`, 'ouro');
        spawnSpeechBubble(alvo, ev.quote);
        renderUnits(ev.snap);
        await sleep(420);
        break;
      case 'bossPhase2':
        sound.play('bossPhase2');
        spawnElementFx(alvo, 'ult');
        triggerShake(true);
        mostrarFaixa(ev.title, `${ev.name} entrou em fúria`, 'sangue');
        spawnSpeechBubble(alvo, ev.quote);
        renderUnits(ev.snap);
        await sleep(700);
        break;
      case 'relicProc': {
        sound.playMultHit(combo + 2);
        const rel = RELICS.find((r) => r.name === ev.name);
        if (rel) pularReliquia(rel.id);
        spawnFloatingText(heroi, ev.text, 'fraco', -24);
        await sleep(140);
        break;
      }
      case 'playerDamage':
        sound.play(ev.amount > 0 ? 'enemyHit' : 'shield');
        spawnElementFx(heroi, ev.amount <= 0 ? 'shield' : ev.dot ? 'fire' : 'slash');
        if (ev.amount > 0) {
          reanimar(heroi, 'apanha');
          triggerShake(ev.heavy || ev.amount >= 14);
        }
        spawnFloatingText(heroi, ev.amount > 0 ? ev.amount : 'Bloqueou', ev.amount > 0 ? 'ferida' : 'escudo');
        renderUnits(ev.snap);
        await sleep(230);
        break;
      case 'playerBlock':
        renderUnits(ev.snap);
        spawnFloatingText(heroi, `+${ev.amount}`, 'escudo');
        break;
      case 'playerHeal':
        sound.play('heal');
        spawnElementFx(heroi, 'heal');
        renderUnits(ev.snap);
        spawnFloatingText(heroi, `+${ev.amount}`, 'cura');
        break;
      case 'playerEnergy':
        spawnFloatingText($('mana'), `+${ev.amount}`, 'escudo');
        break;
      case 'playerCleanse':
        spawnFloatingText(heroi, 'Purificado', 'cura', -18);
        break;
      case 'enemyBlock':
        sound.play('shield');
        renderUnits(ev.snap);
        spawnFloatingText(alvo, `+${ev.amount}`, 'escudo');
        if (turnoInimigo) await sleep(170);
        break;
      case 'enemyHeal':
        renderUnits(ev.snap);
        spawnFloatingText(alvo, `+${ev.amount}`, 'cura');
        break;
      case 'enemyStatus':
      case 'playerStatus': {
        const m = STATUS_META[ev.status];
        if (!m || !(ev.amount > 0)) break;
        const noJogador = ev.kind === 'playerStatus';
        renderUnits(ev.snap);
        spawnFloatingText(noJogador ? heroi : alvo, `${m.label} +${ev.amount}`, `miudo ${noJogador === Boolean(m.pos) ? 'cura' : 'ferida'}`, -18);
        if (turnoInimigo) await sleep(150);
        break;
      }
      case 'enemyRecover':
        renderUnits(ev.snap);
        spawnFloatingText(alvo, 'Se recompôs', 'miudo', -14);
        await sleep(260);
        break;
      case 'limitDrain':
        renderUnits(ev.snap);
        spawnFloatingText(heroi, `-${ev.amount} Limite`, 'miudo ferida', -30);
        await sleep(160);
        break;
      case 'cardCurse':
        sound.play('error');
        spawnFloatingText($('pilha-descarte'), `+${ev.amount} Cinzas`, 'miudo ferida', -20);
        await sleep(240);
        break;
      default:
    }
  }
}

/** Teclado da batalha. */
export function teclaBatalha(e) {
  if (modalAberto() || e.repeat) return;
  const k = e.key.toLowerCase();
  const noBotao = Boolean(e.target.closest?.('button')); // Enter e Espaço são do botão em foco
  if (k === 'enter' && tutorialAberto() && !noBotao) {
    e.preventDefault();
    fecharTutorial();
  } else if (k >= '1' && k <= '9') {
    const card = state.combat?.hand[Number(k) - 1];
    if (card) jogarCarta(card);
  } else if (k === 'tab') {
    // Com um inimigo só, ou com Shift, o Tab anda pelos botões.
    if (e.shiftKey || state.combat.enemies.filter((x) => x.hp > 0).length < 2) return;
    e.preventDefault();
    trocarAlvo();
  } else if (TECLAS_POCAO.includes(k)) usarPocao(TECLAS_POCAO.indexOf(k));
  else if (k === 'e' || (k === ' ' && !noBotao)) {
    e.preventDefault();
    encerrarTurno();
  } else if (k === 'q') usarLimite();
}
