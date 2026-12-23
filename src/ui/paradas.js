// Janelas entre as fases: recompensa, tesouro, fogueira, mercador, eventos e fim de jogo.

import { CARDS, instantiateCard } from '../data/cards.js';
import { DIFFICULTY_MAP } from '../data/difficulty.js';
import { SHRINE_EVENTS } from '../data/events.js';
import { POTIONS, POTION_MAP } from '../data/potions.js';
import { RELICS, RELIC_MAP } from '../data/relics.js';
import { TOTAL_FASES } from '../data/stages.js';
import { sound } from '../engine/audio.js';
import { CURA_FOGUEIRA, generateRewards, generateShopInventory, usefulEdition } from '../engine/combat.js';
import { rngDaSala } from '../engine/mapgen.js';
import { clearSavedRun, saveActiveRun } from '../engine/storage.js';
import { renderCardEl } from './carta.js';
import { esconderDica } from './dica.js';
import { $, closeModal, nav, openModal, sorteia, state } from './estado.js';
import { uiIcon } from './icons.js';

const bolsa = () => `<span class="bolsa">${uiIcon('heart')}${state.run.hp}/${state.run.maxHp}${uiIcon('gold')}${state.run.gold}</span>`;
const cabeca = (icone, titulo) => `<header>${uiIcon(icone)}<h2>${titulo}</h2>${bolsa()}</header>`;
const temEspacoPocao = () => state.run.potions.length < (state.run.maxPotions || 3);
const reliquiasNovas = () => RELICS.filter((r) => r.rarity !== 'starter' && !state.run.relics.includes(r.id));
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

export function abrirRecompensa(stage, aoFim) {
  const { gold, cards, relic, potion } = generateRewards(state.run, stage);
  guardarPremio({
    bau: false, ouro: gold, relic: relic?.id, potion: potion?.id, cards: cards.map(({ id, upgraded, edition }) => ({ id, upgraded, edition })),
  });
  abrirPremio(aoFim);
}

export function abrirTesouro(aoFim) {
  sound.play('chest');
  const novas = reliquiasNovas();
  guardarPremio({ bau: true, ouro: 38 + Math.floor(Math.random() * 22), relic: novas.length ? sorteia(novas).id : null, potion: sorteia(POTIONS).id, cards: [] });
  abrirPremio(aoFim);
}

/** Mostra o que ainda falta pegar em run.premio. */
export function abrirPremio(aoFim) {
  const r = state.run;
  const { premio } = r;
  const relic = RELIC_MAP[premio.relic];
  const potion = POTION_MAP[premio.potion];
  janela(`${premio.bau ? cabeca('treasure', 'Baú esquecido') : cabeca('crown', 'Vitória')}
    <p class="sub">${premio.bau ? `A fechadura já estava quebrada. Dentro havia ${premio.ouro} de ouro e mais isto:` : `+${premio.ouro} de ouro.${premio.cards.length ? ' Escolha uma carta para o baralho.' : ''}`}</p>
    <div class="cartas" id="premio-cartas"></div>
    <div class="itens" id="premio-itens"></div>
    <footer><button class="botao" id="premio-sair"></button></footer>`);

  let saiu = false;
  const fechar = () => {
    if (saiu) return;
    saiu = true;
    r.premio = null;
    sair(aoFim);
  };
  const conferir = () => {
    saveActiveRun(r);
    $('premio-sair').textContent = premio.cards.length ? 'Pular carta' : 'Continuar';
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
  premio.cards.map((c) => instantiateCard(c.id, c.upgraded, r.uidCounter, c.edition)).forEach((c) => $('premio-cartas').appendChild(renderCardEl(c, {
    onClick: (_, el) => {
      if (!premio.cards.length) return;
      sound.play('cardSnap');
      r.deck.push(c);
      premio.cards = [];
      [...$('premio-cartas').children].forEach((x) => x.classList.add(x === el ? 'escolhida' : 'apagada'));
      conferir();
    },
  })));
  $('premio-sair').textContent = premio.cards.length ? 'Pular carta' : 'Continuar';
  $('premio-sair').addEventListener('click', fechar);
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
  const inv = generateShopInventory(r, r.floor, rngDaSala(r.mapState));
  let removendo = false;
  const comprar = (entrada, preco, som, efeito) => {
    if (entrada.sold || r.gold < preco) return;
    sound.play(som);
    r.gold -= preco;
    r.pendingNodeId = null; // reabrir o jogo não refaz o estoque
    efeito();
    entrada.sold = true;
    saveActiveRun(r);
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
      icone: en.relic.icon, nome: en.relic.name, desc: en.relic.desc, botao: preco(en), desligado: en.sold || r.gold < en.price,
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
        r.pendingNodeId = null;
        r.deck = r.deck.filter((x) => x.uid !== c.uid);
        r.cardRemovals = (r.cardRemovals || 0) + 1;
        inv.removedThisVisit = true;
        removendo = false;
        saveActiveRun(r);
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
  let restantes = SHRINE_EVENTS.filter((x) => !(r.seenEvents || []).includes(x.id));
  if (!restantes.length) {
    r.seenEvents = [];
    restantes = SHRINE_EVENTS;
  }
  const ev = restantes[Math.floor(rngDaSala(r.mapState)() * restantes.length)];

  const fim = (som, titulo, texto) => {
    sound.play(som);
    r.seenEvents = [...(r.seenEvents || []), ev.id];
    nav.sairDaSala();
    janela(`${cabeca(ev.icon, titulo)}<p class="historia">${texto}</p><footer><button class="botao forte" id="ev-sair">Continuar</button></footer>`);
    $('ev-sair').addEventListener('click', () => sair(aoFim));
  };
  const perder = (hp) => { r.hp = Math.max(1, r.hp - hp); };
  const curar = (hp) => { r.hp = Math.min(r.maxHp, r.hp + hp); };
  const ganharReliquia = () => {
    const novas = reliquiasNovas();
    if (!novas.length) return null;
    const rel = sorteia(novas);
    r.relics.push(rel.id);
    return rel;
  };
  const ficha = (rel) => `<b>${rel.name}</b>. ${rel.desc}`;
  const cartaDoHeroi = (upgraded, edition) => {
    const c = sorteia(CARDS.filter((x) => x.hero === r.heroId && x.rarity !== 'starter' && usefulEdition(x, edition) === edition));
    return instantiateCard(c.id, upgraded, r.uidCounter, edition);
  };
  const escolher = (cartas, aoPegar) => {
    sound.play('click');
    gradeDeCartas($('ev-cartas'), cartas, aoPegar);
    $('ev-cartas').scrollIntoView({ block: 'start' });
  };

  const acoes = {
    sacrificeForRelic() {
      perder(12);
      const rel = ganharReliquia();
      if (!rel) r.gold += 60;
      fim('ult', 'A pedra bebeu', rel ? `Você perdeu 12 HP e ganhou ${ficha(rel)}` : 'Você perdeu 12 HP. Não havia relíquia nova: ficou com 60 de ouro.');
    },
    freeRemoveCard() {
      escolher(r.deck, (c) => {
        r.deck = r.deck.filter((x) => x.uid !== c.uid);
        fim('fire', 'Virou fumaça', `<b>${c.name}</b> saiu do seu baralho.`);
      });
    },
    upgradeTwoRandom() {
      r.gold -= 30;
      const nomes = [];
      for (let i = 0; i < 2 && aprimoraveis().length; i++) {
        const c = sorteia(aprimoraveis());
        const nova = copiaDe(c, { upgraded: true });
        trocar(c, nova);
        nomes.push(nova.name);
      }
      fim('buff', 'Aço temperado', nomes.length ? `O ferreiro melhorou <b>${nomes.join('</b> e <b>')}</b>.` : 'Não havia o que melhorar. Ele ficou com o ouro mesmo assim.');
    },
    potionAndHeal() {
      const p = sorteia(POTIONS);
      const cabe = temEspacoPocao();
      if (cabe) r.potions.push(p.id);
      curar(10);
      fim('potion', 'Ainda está quente', cabe ? `Você recuperou 10 HP e guardou <b>${p.name}</b>.` : 'Você recuperou 10 HP. O frasco não coube no cinto.');
    },
    gainMaxHp8() {
      r.maxHp += 8;
      r.hp += 8;
      fim('heal', 'Mais resistente', 'Seu HP máximo subiu 8.');
    },
    heal50AndLimit() {
      const h = Math.min(r.maxHp - r.hp, Math.round(r.maxHp * 0.5));
      curar(h);
      r.nextCombatLimitBonus = (r.nextCombatLimitBonus || 0) + 35;
      fim('heal', 'Água limpa', `Você recuperou ${h} HP. O próximo combate começa com +35 de Limite.`);
    },
    sacrificeForRareCard() {
      perder(8);
      const c = sorteia(CARDS.filter((x) => (x.rarity === 'rare' || x.rarity === 'legendary') && (x.hero === 'any' || x.hero === r.heroId)));
      const nova = instantiateCard(c.id, true, r.uidCounter, 'polychrome');
      r.deck.push(nova);
      fim('ult', 'Algo olhou de volta', `Você perdeu 8 HP e aprendeu <b>${nova.name}</b>, em edição Prismática.`);
    },
    gamble() {
      const ganhou = Math.random() < 0.5;
      r.gold += ganhou ? 110 : -40;
      fim(ganhou ? 'gold' : 'error', ganhou ? 'Sorte sua' : 'Azar seu', ganhou ? 'Ele paga 110 de ouro, reclamando.' : 'O esqueleto recolhe seus 40 de ouro e ri sem pulmões.');
    },
    gambleBlood() {
      const rel = Math.random() < 0.5 ? ganharReliquia() : null;
      if (!rel) perder(16);
      fim(rel ? 'buff' : 'enemyHit', rel ? 'Aposta paga' : 'Aposta cobrada', rel ? `Você ganhou ${ficha(rel)}` : 'Você perdeu 16 HP.');
    },
    duplicateCard() {
      escolher(r.deck, (c) => {
        perder(7);
        r.deck.push(copiaDe(c));
        fim('ult', 'Duas iguais', `Você perdeu 7 HP e agora tem mais uma <b>${c.name}</b>.`);
      });
    },
    transformCard() {
      escolher(r.deck, (c) => {
        const nova = cartaDoHeroi(true, 'base');
        trocar(c, nova);
        fim('ult', 'Troca feita', `<b>${c.name}</b> virou <b>${nova.name}</b>.`);
      });
    },
    demonPact() {
      r.maxHp -= 10;
      r.hp = Math.min(r.hp, r.maxHp);
      r.gold += 60;
      const rel = ganharReliquia();
      fim('ult', 'Um elo a menos', `Seu HP máximo caiu 10. Você ganhou 60 de ouro${rel ? ` e ${ficha(rel)}` : '.'}`);
    },
    limit60() {
      r.nextCombatLimitBonus = (r.nextCombatLimitBonus || 0) + 60;
      fim('buff', 'Força emprestada', 'O próximo combate começa com +60 de Limite.');
    },
    heal20() {
      curar(20);
      fim('heal', 'Correntes firmes', 'Você descansou de costas para ele e recuperou 20 HP.');
    },
    upgradeChosen() {
      if (!aprimoraveis().length) {
        fim('click', 'Nada de novo', 'Suas cartas já estão todas aprimoradas.');
        return;
      }
      escolher(aprimoraveis(), (c) => {
        const nova = copiaDe(c, { upgraded: true });
        trocar(c, nova);
        fim('buff', 'Lição aprendida', `Agora você tem <b>${nova.name}</b>.`);
      });
    },
    gainHoloCard() {
      const nova = cartaDoHeroi(false, 'holo');
      r.deck.push(nova);
      fim('cardSnap', 'Página arrancada', `Você aprendeu <b>${nova.name}</b>, em edição Holográfica.`);
    },
  };
  const hpMinimo = { sacrificeForRelic: 13, sacrificeForRareCard: 9 };

  janela(`${cabeca(ev.icon, ev.title)}<p class="historia">${ev.text}</p><div class="opcoes" id="ev-opcoes"></div><div id="ev-cartas"></div>`);
  ev.choices.forEach((ch) => {
    const b = document.createElement('button');
    b.className = `opcao ${ch.risk ? 'risco' : ''}`;
    b.disabled = (ch.costGold && r.gold < ch.costGold) || (ch.costHp && r.hp <= ch.costHp) || r.hp <= (hpMinimo[ch.action] || 0) || (ch.action === 'demonPact' && r.maxHp <= 30);
    b.innerHTML = `<strong>${ch.label}</strong><span>${ch.desc}</span>`;
    b.addEventListener('click', () => {
      const ouro = /^gainGold(\d+)$/.exec(ch.action);
      if (ouro) {
        r.gold += Number(ouro[1]);
        fim('gold', 'Melhor que nada', `Você saiu com ${ouro[1]} de ouro.`);
      } else acoes[ch.action]();
    });
    $('ev-opcoes').appendChild(b);
  });
}

export function abrirFim(venceu, combat) {
  const r = state.run;
  sound.play(venceu ? 'victory' : 'defeat');
  sound.tema('mapa');
  clearSavedRun();
  const algoz = combat.enemies.filter((e) => e.hp > 0).map((e) => e.name).join(' e ');
  const dif = DIFFICULTY_MAP[r.difficulty]?.name;
  janela(`<div class="fim ${venceu ? 'venceu' : 'perdeu'}">
      <h1>${venceu ? 'Fundo do abismo' : 'Você caiu'}</h1>
      <p>${venceu ? `Kael'Vorth está morto. ${combat.hero.name} desceu as ${TOTAL_FASES} fases e ainda precisa subir tudo de volta.` : `${algoz || 'Um ferimento'} parou ${combat.hero.name} na fase ${r.floor} de ${TOTAL_FASES}.`}</p>
      <img src="${combat.hero.sprite}" alt="">
      <dl>
        <div><dt>Fase</dt><dd>${r.floor}/${TOTAL_FASES}</dd></div>
        <div><dt>Abates</dt><dd>${r.kills}</dd></div>
        <div><dt>Maior golpe</dt><dd>${r.bestSingleHit || 0}</dd></div>
        <div><dt>BREAKs</dt><dd>${r.breaks}</dd></div>
        <div><dt>Dificuldade</dt><dd>${dif}</dd></div>
      </dl>
      <footer><button class="botao forte" id="fim-nova">Nova descida</button><button class="botao" id="fim-menu">Menu</button></footer>
    </div>`);
  $('fim-nova').addEventListener('click', () => sair(nav.novaRun));
  $('fim-menu').addEventListener('click', () => sair(nav.titulo));
}
