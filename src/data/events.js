// Eventos & Santuários Dark-Fantasy entre fases

export const SHRINE_EVENTS = [
  {
    id: 'eclipse_altar',
    title: 'Altar do Eclipse',
    icon: 'eclipse',
    text: 'Uma pedra preta, morna. Alguém deixou uma tigela embaixo. A tigela está vazia e a pedra está com sede.',
    choices: [
      {
        id: 'blood_relic',
        label: 'Oferecer Sangue',
        desc: 'Perde 12 HP e ganha 1 Relíquia aleatória.',
        risk: true,
        action: 'sacrificeForRelic',
      },
      {
        id: 'purify_deck',
        label: 'Queimar Memória',
        desc: 'Remove 1 carta do baralho gratuitamente.',
        action: 'freeRemoveCard',
      },
      {
        id: 'take_gold',
        label: 'Recolher Oferendas',
        desc: 'Ganha +35 Ouro sem risco.',
        action: 'gainGold35',
      },
    ],
  },
  {
    id: 'wandering_smith',
    title: 'Bigorna Espectral',
    icon: 'anvil',
    text: 'Um ferreiro transparente martela sem fazer barulho. Ele aponta para a sua arma e balança a cabeça, decepcionado.',
    choices: [
      {
        id: 'double_upgrade',
        label: 'Têmpera Dupla (30 Ouro)',
        desc: 'Aprimora 2 cartas aleatórias do seu baralho.',
        costGold: 30,
        action: 'upgradeTwoRandom',
      },
      {
        id: 'forge_potion',
        label: 'Aceitar Frasco',
        desc: 'Ganha 1 Poção aleatória e +10 HP.',
        action: 'potionAndHeal',
      },
      {
        id: 'max_hp_boon',
        label: 'Reforjar Vigor',
        desc: '+8 HP Máximo permanente e cura +8 HP.',
        action: 'gainMaxHp8',
      },
    ],
  },
  {
    id: 'ash_fountain',
    title: 'Fonte das Cinzas Prateadas',
    icon: 'fountain',
    text: 'A estátua perdeu a cabeça, mas a água ainda corre. No reflexo, você parece mais descansado.',
    choices: [
      {
        id: 'drink_deep',
        label: 'Beber Profundamente',
        desc: 'Recupera metade do HP máximo e +35 Limite na próxima batalha.',
        action: 'heal50AndLimit',
      },
      {
        id: 'legendary_gaze',
        label: 'Contemplar o Abismo',
        desc: 'Perde 8 HP e recebe 1 carta Rara ou Lendária aprimorada (+).',
        risk: true,
        action: 'sacrificeForRareCard',
      },
      {
        id: 'collect_coins',
        label: 'Coletar Moedas do Fundo',
        desc: 'Ganha +45 Ouro.',
        action: 'gainGold45',
      },
    ],
  },
  {
    id: 'bone_gambler', title: 'O Apostador de Ossos', icon: 'skull',
    text: 'Um esqueleto de cartola embaralha três ossos sobre um caixão. "Uma aposta, viajante? Eu quase nunca trapaceio."',
    choices: [
      { id: 'bet', label: 'Apostar 40 Ouro', desc: '50% de chance: ganha 110 Ouro. Senão, perde a aposta.', costGold: 40, risk: true, action: 'gamble' },
      { id: 'soul', label: 'Apostar Sangue', desc: '50%: ganha 1 Relíquia. 50%: perde 16 HP.', costHp: 16, risk: true, action: 'gambleBlood' },
      { id: 'leave', label: 'Recusar', desc: 'Ele dá de ombros e joga 15 Ouro para você.', action: 'gainGold15' },
    ],
  },
  {
    id: 'black_mirror', title: 'Espelho Negro', icon: 'eclipse',
    text: 'Seu reflexo segura uma carta sua, idêntica, e a estende para fora do vidro.',
    choices: [
      { id: 'dup', label: 'Pegar a Carta', desc: 'Perde 7 HP e duplica 1 carta do seu baralho.', costHp: 7, risk: true, action: 'duplicateCard' },
      { id: 'transform', label: 'Trocar com o Reflexo', desc: 'Transforma 1 carta em outra aleatória, já aprimorada.', action: 'transformCard' },
      { id: 'break', label: 'Quebrar o Espelho', desc: 'Vende os cacos por 40 Ouro.', action: 'gainGold40' },
    ],
  },
  {
    id: 'chained_demon', title: 'O Demônio Acorrentado', icon: 'fury',
    text: 'As correntes são grossas como o seu braço. O que está preso nelas também sabe disso. "Solte-me um elo só... e eu lhe dou força."',
    choices: [
      { id: 'pact', label: 'Aceitar o Pacto', desc: 'Perde 10 de HP máximo e ganha 1 Relíquia e 60 Ouro.', risk: true, action: 'demonPact' },
      { id: 'drain', label: 'Drenar o Demônio', desc: 'Próximo combate começa com +60 Limite.', action: 'limit60' },
      { id: 'pray', label: 'Reforçar as Correntes', desc: 'Cura 20 HP.', action: 'heal20' },
    ],
  },
  {
    id: 'lost_library', title: 'Biblioteca Afundada', icon: 'log',
    text: 'Estantes tortas emergem da água escura. Um único livro ainda está seco.',
    choices: [
      { id: 'study', label: 'Estudar', desc: 'Escolha 1 carta do baralho para aprimorar.', action: 'upgradeChosen' },
      { id: 'steal', label: 'Arrancar uma Página', desc: 'Recebe 1 carta aleatória do seu herói com edição Holográfica.', action: 'gainHoloCard' },
      { id: 'burn', label: 'Queimar as Estantes', desc: 'Remove 1 carta do baralho.', action: 'freeRemoveCard' },
    ],
  },
];
