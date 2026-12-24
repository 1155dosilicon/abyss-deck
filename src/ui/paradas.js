// Janelas entre as fases: recompensa, tesouro, fogueira, mercador, eventos e fim de jogo.

import { instantiateCard } from '../data/cards.js';
import { DIFFICULTY_MAP } from '../data/difficulty.js';
import { POTION_MAP } from '../data/potions.js';
import { RELIC_MAP } from '../data/relics.js';
import { TOTAL_FASES } from '../data/stages.js';
import { sound } from '../engine/audio.js';
import { CURA_FOGUEIRA, generateRewards, generateShopInventory, sortearReliquia, usefulEdition } from '../engine/combat.js';
import { canChooseEvent, eventCardPool, pickRoomEvent, resolveEventChoice } from '../engine/events.js';
import { nivelAposRun } from '../engine/adapt.js';
import { rngDaSala } from '../engine/mapgen.js';
import { guardarLoja, reabrirLoja } from '../engine/rewards.js';
import { clearSavedRun, saveActiveRun, saveSettings } from '../engine/storage.js';
import { revelarCarta } from './brilho.js';
import { renderCardEl } from './carta.js';
import { conquistasDaDescida, conquistar } from './conquistas.js';
import { esconderDica } from './dica.js';
import { $, closeModal, nav, openModal, state } from './estado.js';
import { uiIcon } from './icons.js';
import { fecharTempo } from './tempo.js';

const bolsa = () => `<span class="bolsa">${uiIcon('heart')}${state.run.hp}/${state.run.maxHp}${uiIcon('gold')}${state.run.gold}</span>`;
const cabeca = (icone, titulo) => `<header>${uiIcon(icone)}<h2>${titulo}</h2>${bolsa()}<button class="chip" data-parada="baralho" data-tip-title="Baralho (D)" aria-label="Baralho">${uiIcon('deck')}${state.run.deck.length}</button><button class="chip" data-parada="opcoes" data-tip-title="Opções (Esc)" aria-label="Opções">${uiIcon('menu')}</button></header>`;
const temEspacoPocao = () => state.run.potions.length < (state.run.maxPotions || 3);
const aprimoraveis = () => state.run.deck.filter((c) => !c.upgraded && c.upgrade);
const copiaDe = (c, { upgraded = c.upgraded, edition = c.edition || 'base' } = {}) => instantiateCard(c.id, upgraded, state.run.uidCounter, edition);
const trocar = (c, nova) => { state.run.deck = state.run.deck.map((x) => (x.uid === c.uid ? nova : x)); };

function janela(html) {
  $('parada').innerHTML = html;
  $('parada').scrollTop = 0;
  openModal('modal-parada');
}
function sair(aoFim) {
  sound.play('click');
  closeModal('modal-parada');
  aoFim();
}

/** Linha de item com botão. `acao` devolve o novo texto do botão quando dá certo. */
function linhaItem({ icone, nome, desc, botao, desligado = false, acao }) {
  const div = document.createElement('div');
  div.className = 'item';
  div.innerHTML = `${uiIcon(icone)}<div><strong>${nome}</strong><p>${desc}</p></div><button class="botao" ${desligado ? 'disabled' : ''}>${botao}</button>`;
  div.querySelector('button').addEventListener('click', (e) => acao(e.currentTarget, div));
  return div;
}

/** Guarda o prêmio na run antes de mostrar: fechar o jogo aqui não perde nada. */
function guardarPremio(premio) {
  state.run.gold += premio.ouro;
  state.run.premio = premio;
  state.run.pendingNodeId = null;
  saveActiveRun(state.run);
}

export function abrirRecompensa(stage, aoFim, aviso = '') {
  const { gold, cards, relic, potion } = generateRewards(state.run, stage);
  guardarPremio({
    bau: false, aviso, ouro: gold, relic: relic?.id, potion: potion?.id, cards: cards.map(({ id, upgraded, edition }) => ({ id, upgraded, edition })),
  });
  abrirPremio(aoFim);
}

export function abrirTesouro(aoFim) {
  sound.play('chest');
  guardarPremio({ bau: true, ouro: 15 + Math.floor(Math.random() * 16), relic: sortearReliquia(state.run)?.id || null, potion: null, cards: [] });
  abrirPremio(aoFim);
}

/** Mostra o que ainda falta pegar em run.premio. */
export function abrirPremio(aoFim) {
  const r = state.run;
  const { premio } = r;
  const relic = RELIC_MAP[premio.relic];
  const potion = POTION_MAP[premio.potion];
  janela(`${premio.bau ? cabeca('treasure', 'Baú esquecido') : cabeca('crown', 'Vitória')}
    <p class="sub">${premio.bau ? `A fechadura já estava quebrada. Dentro havia ${premio.ouro} de ouro${relic || potion ? ' e mais isto:' : '.'}` : `+${premio.ouro} de ouro.${premio.cards.length ? ' Escolha uma carta para o baralho.' : ''}`}${premio.aviso ? ` <span class="abismo">${premio.aviso}</span>` : ''}</p>
    <div class="cartas" id="premio-cartas"></div>
    <div class="itens" id="premio-itens"></div>
    <footer><button class="botao" id="premio-sair"></button></footer>`);

  const botaoSair = $('premio-sair');
  let saiu = false;
  let ultimoClique = performance.now();
  const fechar = () => {
    if (saiu || !botaoSair.isConnected || $('modal-parada').classList.contains('oculto')) return; // foi para o menu
    saiu = true;
    r.premio = null;
    sair(aoFim);
  };
  const conferir = () => {
    saveActiveRun(r);
    botaoSair.textContent = premio.cards.length ? 'Pular carta' : 'Continuar';
    delete botaoSair.dataset.certeza;
    if (!premio.cards.length && !premio.relic && (!premio.potion || !temEspacoPocao())) setTimeout(fechar, 420);
  };
  const pegar = (btn, div, texto) => {
    btn.disabled = true;
    btn.textContent = texto;
    div.classList.add('pego');
    conferir();
  };
  if (relic) {
    $('premio-itens').appendChild(linhaItem({
      icone: relic.icon, nome: relic.name, desc: relic.desc, botao: 'Pegar',
      acao: (btn, div) => {
        sound.play('buff');
        r.relics.push(relic.id);
        premio.relic = null;
        pegar(btn, div, 'Sua');
      },
    }));
  }
  if (potion) {
    $('premio-itens').appendChild(linhaItem({
      icone: potion.icon, nome: potion.name, desc: potion.desc, botao: temEspacoPocao() ? 'Guardar' : 'Cinto cheio', desligado: !temEspacoPocao(),
      acao: (btn, div) => {
        sound.play('potion');
        r.potions.push(potion.id);
        premio.potion = null;
        pegar(btn, div, 'No cinto');
      },
    }));
  }
  const cartas = premio.cards.map((c) => instantiateCard(c.id, c.upgraded, r.uidCounter, c.edition));
  // Viram da mais comum para a mais rara; clicar numa carta fechada vira todas de uma vez.
  const ORDEM = ['common', 'uncommon', 'rare', 'legendary'];
  const nota = (c) => ORDEM.indexOf(c.rarity) * 10 + (c.edition && c.edition !== 'base' ? 5 : 0);
  const fila = [...cartas].sort((a, b) => nota(a) - nota(b));
  const abrir = [];
  const vistaEm = new Map(); // quando cada carta terminou de virar
  let espera = 260;
  const elementos = new Map(cartas.map((c) => [c, renderCardEl(c, {
    onClick: (_, el) => {
      if (el.classList.contains('fechada')) { abrir.forEach((f) => f()); return; }
      if (!premio.cards.length || performance.now() < (vistaEm.get(el) || 0) + 500) return; // dá tempo de ler
      sound.play('cardSnap');
      r.deck.push(c);
      premio.cards = [];
      [...$('premio-cartas').children].forEach((x) => x.classList.add(x === el ? 'escolhida' : 'apagada'));
      conferir();
    },
  })]));
  cartas.forEach((c) => $('premio-cartas').appendChild(elementos.get(c)));
  fila.forEach((c) => {
    const i = ORDEM.indexOf(c.rarity);
    espera += [240, 280, 620, 900][i] || 240;
    abrir.push(revelarCarta(elementos.get(c), c, espera, () => {
      vistaEm.set(elementos.get(c), performance.now());
      sound.play(['cardSnap', 'buff', 'gold', 'ult'][i] || 'cardSnap');
    }));
  });
  botaoSair.textContent = premio.cards.length ? 'Pular carta' : 'Continuar';
  botaoSair.addEventListener('click', () => {
    // Quem vem clicando rápido da luta não joga o prêmio fora: só vale clique depois de uma pausa.
    const agora = performance.now();
    const rapido = agora - ultimoClique < 500;
    ultimoClique = agora;
    if (rapido) return;
    if (premio.cards.length && !botaoSair.dataset.certeza) {
      sound.play('click');
      botaoSair.dataset.certeza = '1';
      botaoSair.textContent = 'Pular mesmo?';
    } else fechar();
  });
}

export function abrirFogueira(aoFim) {
  const r = state.run;
  const cura = Math.min(r.maxHp - r.hp, Math.round(r.maxHp * CURA_FOGUEIRA));
  const semEdicao = r.deck.filter((c) => (!c.edition || c.edition === 'base') && c.type !== 'status' && usefulEdition(c, 'foil') === 'foil');
  janela(`${cabeca('camp', 'Fogueira')}
    <p class="sub">Dá tempo de fazer uma coisa só.</p>
    <div class="opcoes">
      <button class="opcao" id="fog-cura">${uiIcon('heart')}<strong>Descansar</strong><span>Recupera ${cura} HP.</span></button>
      <button class="opcao" id="fog-forja" ${aprimoraveis().length ? '' : 'disabled'}>${uiIcon('anvil')}<strong>Forjar</strong><span>Aprimora uma carta.</span></button>
      <button class="opcao" id="fog-encanta" ${semEdicao.length ? '' : 'disabled'}>${uiIcon('arcane')}<strong>Encantar</strong><span>Laminada (+4) ou Holográfica (×1.35).</span></button>
    </div>
    <div id="fog-area"></div>
    <footer><button class="botao" id="fog-sair">Ir embora</button></footer>`);
  $('fog-sair').addEventListener('click', () => sair(aoFim));
  $('fog-cura').addEventListener('click', () => {
    sound.play('heal');
    if (cura === 0) conquistar(['so_pelo_calor']);
    r.hp += cura;
    sair(aoFim);
  });
  /** Mostra a grade; ao escolher uma carta, mostra as versões possíveis e confirma. */
  const escolher = (btn, cartas, versoes) => {
    sound.play('click');
    document.querySelectorAll('.opcao').forEach((o) => o.classList.toggle('marcada', o === btn));
    const grade = () => {
      gradeDeCartas($('fog-area'), cartas, (c) => {
        sound.play('click');
        esconderDica();
        $('fog-area').innerHTML = '<div class="cartas comparar"></div><button class="botao" id="fog-volta">Outra carta</button>';
        const fila = $('fog-area').firstElementChild;
        fila.appendChild(renderCardEl(c));
        fila.insertAdjacentHTML('beforeend', uiIcon('seta'));
        versoes(c).forEach(({ nova, texto }) => {
          const col = document.createElement('div');
          col.className = 'venda';
          col.appendChild(renderCardEl(nova));
          const b = document.createElement('button');
          b.className = 'botao forte';
          b.textContent = texto;
          b.addEventListener('click', () => {
            sound.play('buff');
            trocar(c, nova);
            sair(aoFim);
          });
          col.appendChild(b);
          fila.appendChild(col);
        });
        $('fog-volta').addEventListener('click', grade);
        $('fog-area').scrollIntoView({ block: 'end' });
      });
    };
    grade();
  };
  $('fog-forja').addEventListener('click', (e) => escolher(e.currentTarget, aprimoraveis(), (c) => [{ nova: copiaDe(c, { upgraded: true }), texto: 'Forjar' }]));
  $('fog-encanta').addEventListener('click', (e) => escolher(e.currentTarget, semEdicao, (c) => [
    { nova: copiaDe(c, { edition: 'foil' }), texto: 'Laminar' }, { nova: copiaDe(c, { edition: 'holo' }), texto: 'Holografar' },
  ]));
}

export function gradeDeCartas(el, cartas, aoEscolher = null) {
  esconderDica();
  el.innerHTML = '<div class="cartas grade"></div>';
  cartas.forEach((c) => el.firstElementChild.appendChild(renderCardEl(c, { onClick: aoEscolher })));
}

export function abrirLoja(aoFim) {
  const r = state.run;
  const no = r.mapState.currentNodeId;
  const inv = r.loja?.no === no ? reabrirLoja(r, r.loja) : generateShopInventory(r, r.floor, rngDaSala(r.mapState));
  /** Sair no meio e voltar encontra a loja como estava, sem o que já foi vendido. */
  const guardar = () => { r.loja = { no, ...guardarLoja(inv) }; saveActiveRun(r); };
  let removendo = false;
  const comprar = (entrada, preco, som, efeito) => {
    if (entrada.sold || r.gold < preco) return;
    sound.play(som);
    r.gold -= preco;
    efeito();
    entrada.sold = true;
    guardar();
    desenhar();
  };
  const preco = (en) => (en.sold ? 'Vendido' : `${uiIcon('gold')}${en.price}`);

  const desenhar = () => {
    const semRemover = inv.removedThisVisit || r.gold < inv.removePrice || r.deck.length <= 5;
    janela(`${cabeca('shop', 'Mercador')}
      <div class="cartas" id="loja-cartas"></div>
      <div class="itens duas" id="loja-itens"></div>
      <div id="loja-remover"></div>
      <footer><button class="botao" id="loja-sair">Continuar</button></footer>`);
    inv.cards.forEach((en) => {
      const col = document.createElement('div');
      col.className = 'venda';
      col.appendChild(renderCardEl(en.card, { playable: !en.sold && r.gold >= en.price }));
      const b = document.createElement('button');
      b.className = `botao ${en.sale && !en.sold ? 'forte' : ''}`;
      b.innerHTML = `${en.sale && !en.sold ? 'Oferta ' : ''}${preco(en)}`;
      b.disabled = en.sold || r.gold < en.price;
      b.addEventListener('click', () => comprar(en, en.price, 'gold', () => r.deck.push(en.card)));
      col.appendChild(b);
      $('loja-cartas').appendChild(col);
    });
    const itens = $('loja-itens');
    inv.relics.forEach((en) => itens.appendChild(linhaItem({
      icone: en.relic.icon, nome: en.relic.name, desc: en.relic.desc, botao: `${en.sale && !en.sold ? 'Oferta ' : ''}${preco(en)}`, desligado: en.sold || r.gold < en.price,
      acao: () => comprar(en, en.price, 'gold', () => r.relics.push(en.relic.id)),
    })));
    inv.potions.forEach((en) => itens.appendChild(linhaItem({
      icone: en.potion.icon, nome: en.potion.name, desc: en.potion.desc, botao: !en.sold && !temEspacoPocao() ? 'Cinto cheio' : preco(en),
      desligado: en.sold || !temEspacoPocao() || r.gold < en.price,
      acao: () => comprar(en, en.price, 'potion', () => r.potions.push(en.potion.id)),
    })));
    itens.appendChild(linhaItem({
      icone: 'purge', nome: 'Remover uma carta', desc: 'Baralho menor, mão melhor.', desligado: semRemover,
      botao: inv.removedThisVisit ? 'Feito' : `${uiIcon('gold')}${inv.removePrice}`,
      acao: () => {
        sound.play('click');
        removendo = !removendo;
        desenhar();
      },
    }));
    if (removendo && !semRemover) {
      gradeDeCartas($('loja-remover'), r.deck, (c) => {
        sound.play('slash');
        r.gold -= inv.removePrice;
        r.deck = r.deck.filter((x) => x.uid !== c.uid);
        r.cardRemovals = (r.cardRemovals || 0) + 1;
        inv.removedThisVisit = true;
        removendo = false;
        guardar();
        desenhar();
      });
      $('loja-remover').scrollIntoView({ block: 'start' });
    }
    $('loja-sair').addEventListener('click', () => sair(aoFim));
  };
  desenhar();
}

export function abrirEvento(aoFim) {
  const r = state.run;
  const rng = rngDaSala(r.mapState);
  const ev = pickRoomEvent(r, rng);

  const fim = ({ sound: som, title, text }) => {
    sound.play(som);
    r.seenEvents = [...(r.seenEvents || []), ev.id];
    nav.sairDaSala();
    janela(`${cabeca(ev.icon, title)}<p class="historia">${text}</p><footer><button class="botao forte" id="ev-sair">Continuar</button></footer>`);
    $('ev-sair').addEventListener('click', () => sair(aoFim));
  };

  janela(`${cabeca(ev.icon, ev.title)}<p class="historia">${ev.text}</p><div class="opcoes" id="ev-opcoes"></div><div id="ev-cartas"></div>`);
  ev.choices.forEach((ch) => {
    const b = document.createElement('button');
    b.className = `opcao ${ch.risk ? 'risco' : ''}`;
    b.disabled = !canChooseEvent(r, ch);
    b.innerHTML = `<strong>${ch.label}</strong><span>${ch.desc}</span>`;
    b.addEventListener('click', () => {
      const pool = eventCardPool(r, ch.action);
      if (pool) {
        sound.play('click');
        gradeDeCartas($('ev-cartas'), pool, (c) => fim(resolveEventChoice(r, ch.action, { cardUid: c.uid, rng })));
        $('ev-cartas').scrollIntoView({ block: 'start' });
      } else {
        fim(resolveEventChoice(r, ch.action, { rng }));
      }
    });
    $('ev-opcoes').appendChild(b);
  });
}

export function abrirFim(venceu, combat) {
  const r = state.run;
  sound.play(venceu ? 'victory' : 'defeat');
  sound.tema('mapa');
  clearSavedRun();
  const tempo = fecharTempo(venceu);
  const antes = r.nivel;
  if (DIFFICULTY_MAP[r.difficulty]?.adaptavel) saveSettings({ nivel: nivelAposRun(r, venceu) });
  const afrouxou = DIFFICULTY_MAP[r.difficulty]?.adaptavel && !venceu && antes > 0;
  const vivos = combat.enemies.filter((e) => e.hp > 0).map((e) => e.name);
  const nomes = [...new Set(vivos)].map((n) => { const q = vivos.filter((x) => x === n).length; return q > 1 ? `${q}× ${n}` : n; });
  const algoz = `${nomes.length ? new Intl.ListFormat('pt-BR').format(nomes) : 'Um ferimento'} ${vivos.length > 1 ? 'pararam' : 'parou'}`;
  const dif = DIFFICULTY_MAP[r.difficulty]?.name;
  janela(`<div class="fim ${venceu ? 'venceu' : 'perdeu'}">
      <h1>${venceu ? 'Fundo do abismo' : 'Você caiu'}</h1>
      <p>${venceu ? `Kael'Vorth está morto. ${combat.hero.name} desceu as ${TOTAL_FASES} fases e ainda precisa subir tudo de volta.` : `${algoz} ${combat.hero.name} na fase ${r.floor} de ${TOTAL_FASES}.`}${afrouxou ? ' <span class="abismo">O abismo vai pegar mais leve na próxima.</span>' : ''}</p>
      <img src="${combat.hero.sprite}" alt="">
      <dl>
        <div><dt>Fase</dt><dd>${r.floor}/${TOTAL_FASES}</dd></div>
        <div><dt>Abates</dt><dd>${r.kills}</dd></div>
        <div><dt>Maior golpe</dt><dd>${r.bestSingleHit || 0}</dd></div>
        <div><dt>BREAKs</dt><dd>${r.breaks}</dd></div>
        <div><dt>Dificuldade</dt><dd>${dif}</dd></div>
        ${tempo ? `<div><dt>${tempo.recorde && tempo.anterior ? 'Tempo, seu recorde' : 'Tempo'}</dt><dd>${tempo.texto}</dd></div>` : ''}
      </dl>
      ${conquistasDaDescida()}
      <footer><button class="botao forte" id="fim-nova">Nova descida</button><button class="botao" id="fim-menu">Menu</button></footer>
    </div>`);
  $('fim-nova').addEventListener('click', () => sair(nav.novaRun));
  $('fim-menu').addEventListener('click', () => sair(nav.titulo));
}
