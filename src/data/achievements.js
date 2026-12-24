// Conquistas. Cada uma aponta para uma `regra` de REGRAS (src/engine/achievements.js) e sai quando o valor chega à `meta`.
// O `id` fica gravado no save de quem joga: nunca mude nem reaproveite.

export const GRUPOS_CONQUISTA = [
  { id: 'descida', name: 'A descida' },
  { id: 'herois', name: 'Heróis' },
  { id: 'luta', name: 'Façanhas de luta' },
  { id: 'desafio', name: 'Desafios' },
  { id: 'secreta', name: 'Secretas' },
];

export const CONQUISTAS = [
  { id: 'primeira_luta', grupo: 'descida', name: 'Portão aberto', icon: 'combat', desc: 'Vença a fase 1.', regra: 'fasesVencidas', meta: 1 },
  { id: 'chefe_grul', grupo: 'descida', name: 'Trono vago', icon: 'crown', desc: 'Derrote Grul, na fase 4.', regra: 'fasesVencidas', meta: 4 },
  { id: 'chefe_borin', grupo: 'descida', name: 'Bigorna fria', icon: 'anvil', desc: 'Derrote Mestre Borin, na fase 7.', regra: 'fasesVencidas', meta: 7 },
  { id: 'chefe_final', grupo: 'descida', name: 'Fundo do abismo', icon: 'skull', desc: "Derrote Kael'Vorth, na fase 10.", regra: 'fasesVencidas', meta: 10 },
  { id: 'cinco_vitorias', grupo: 'descida', name: 'Caminho conhecido', icon: 'map', desc: 'Vença 5 descidas.', regra: 'total', stat: 'prototypeClears', meta: 5 },
  { id: 'cem_abates', grupo: 'descida', name: 'Coveiro', icon: 'elite', desc: 'Derrote 100 inimigos, somando todas as descidas.', regra: 'total', stat: 'totalKills', meta: 100 },
  { id: 'cem_breaks', grupo: 'descida', name: 'Quebra-guarda', icon: 'posture', desc: 'Cause 100 BREAKs, somando todas as descidas.', regra: 'total', stat: 'totalBreaks', meta: 100 },

  { id: 'vitoria_kael', grupo: 'herois', name: 'Aurora', icon: 'relic_crimson', desc: 'Vença uma descida com Kael.', regra: 'vitoriasCom', heroi: 'swordsman', meta: 1 },
  { id: 'vitoria_lyra', grupo: 'herois', name: 'Céu limpo', icon: 'relic_astral', desc: 'Vença uma descida com Lyra.', regra: 'vitoriasCom', heroi: 'arcanist', meta: 1 },
  { id: 'vitoria_bram', grupo: 'herois', name: 'Muralha', icon: 'relic_iron', desc: 'Vença uma descida com Bram.', regra: 'vitoriasCom', heroi: 'guardian', meta: 1 },
  { id: 'tres_herois', grupo: 'herois', name: 'Os três voltaram', icon: 'camp', desc: 'Vença com Kael, com Lyra e com Bram.', regra: 'heroisVencedores', meta: 3 },
  { id: 'kael_sangria', grupo: 'herois', name: 'Rio carmesim', icon: 'bleed', desc: 'Com Kael, deixe um inimigo com 20 de Sangramento.', regra: 'sangramento', heroi: 'swordsman', meta: 20 },
  { id: 'lyra_elementos', grupo: 'herois', name: 'Tempestade completa', icon: 'arcane', desc: 'Com Lyra, jogue Fogo, Gelo e Raio no mesmo turno.', regra: 'elementosNoTurno', heroi: 'arcanist', meta: 3 },
  { id: 'bram_escudo', grupo: 'herois', name: 'Porta fechada', icon: 'shield', desc: 'Com Bram, junte 80 de Escudo.', regra: 'escudo', heroi: 'guardian', meta: 80 },

  { id: 'chefe_sem_dano', grupo: 'luta', name: 'Intocável', icon: 'fortify', desc: 'Vença um chefe sem levar dano dos inimigos.', regra: 'chefeSemDano', meta: 1 },
  { id: 'luta_rapida', grupo: 'luta', name: 'Sem conversa', icon: 'lightning', desc: 'Vença uma luta no primeiro turno.', regra: 'primeiroTurno', meta: 1 },
  { id: 'dez_cartas', grupo: 'luta', name: 'Mãos rápidas', icon: 'deck', desc: 'Jogue 10 cartas no mesmo turno.', regra: 'cartasNoTurno', meta: 10 },
  { id: 'golpe_60', grupo: 'luta', name: 'Pancada', icon: 'slash', desc: 'Cause 60 de dano em um golpe só.', regra: 'golpe', meta: 60 },
  { id: 'golpe_120', grupo: 'luta', name: 'O chão tremeu', icon: 'fury', desc: 'Cause 120 de dano em um golpe só.', regra: 'golpe', meta: 120 },
  { id: 'limite_final', grupo: 'luta', name: 'Palavra final', icon: 'limit', desc: 'Encerre uma luta com o Limite.', regra: 'limiteFinal', meta: 1 },
  { id: 'dois_de_uma_vez', grupo: 'luta', name: 'Dois pelo preço de um', icon: 'relic_fang', desc: 'Derrote 2 inimigos com uma carta só.', regra: 'abatesNaCarta', meta: 2 },
  { id: 'tres_breaks', grupo: 'luta', name: 'Sem guarda', icon: 'relic_gauntlet', desc: 'Cause 3 BREAKs na mesma luta.', regra: 'breaksNaLuta', meta: 3 },
  { id: 'por_um_fio', grupo: 'luta', name: 'Por um fio', icon: 'heart', desc: 'Vença uma luta com 5 HP ou menos.', regra: 'porUmFio', meta: 1 },
  { id: 'sem_ataque', grupo: 'luta', name: 'Mãos limpas', icon: 'thorns', desc: 'Vença uma luta sem jogar nenhuma carta de Ataque.', regra: 'semAtaque', meta: 1 },

  { id: 'tres_elites', grupo: 'desafio', name: 'Porta lateral', icon: 'relic_horn', desc: 'Vença as 3 rotas de elite na mesma descida.', regra: 'elitesNaDescida', meta: 3 },
  { id: 'baralho_leve', grupo: 'desafio', name: 'Bagagem leve', icon: 'purge', desc: 'Vença uma descida com 14 cartas ou menos.', regra: 'baralhoLeve', limite: 14, meta: 1 },
  { id: 'vitoria_abissal', grupo: 'desafio', name: 'Abissal', icon: 'eclipse', desc: 'Vença uma descida na dificuldade Abissal.', regra: 'vitoriaNaDificuldade', dificuldade: 'hard', meta: 1 },
  { id: 'queda_livre', grupo: 'desafio', name: 'Queda livre', icon: 'relic_ampulheta', desc: 'Vença uma descida em até 30 minutos de jogo.', regra: 'descidaEmMinutos', limite: 30, meta: 1 },

  { id: 'primeira_queda', grupo: 'secreta', name: 'O chão chegou primeiro', icon: 'relic_phoenix', desc: 'Caia em batalha pela primeira vez.', dica: 'Acontece com todo mundo.', regra: 'queda', meta: 1, secreta: true },
  { id: 'so_pelo_calor', grupo: 'secreta', name: 'Só pelo calor', icon: 'fire', desc: 'Descanse na fogueira com a vida cheia.', dica: 'Nem todo descanso é por necessidade.', regra: 'descansoAToa', meta: 1, secreta: true },
];

export const CONQUISTA_MAP = Object.fromEntries(CONQUISTAS.map((c) => [c.id, c]));
