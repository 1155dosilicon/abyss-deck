// A descida: 10 fases, sempre as mesmas 10, com encontros que variam a cada run.
// O chefe de cada bioma fecha o trecho: fases 4, 7 e 10.

export const BIOMES = {
  forest: { id: 'forest', name: 'Floresta Crepuscular', bg: 'assets/img/bg_forest.png', particleStyle: 'fireflies' },
  forge: { id: 'forge', name: 'Forja dos Anões', bg: 'assets/img/bg_forge.png', particleStyle: 'embers' },
  abyss: { id: 'abyss', name: 'Cidadela Abissal', bg: 'assets/img/bg_abyss.png', particleStyle: 'abyss' },
};

export const AFFIXES = {
  enraged: { id: 'enraged', name: 'Enraivecido', icon: 'fury', dmgMult: 1.2, desc: 'Causa 20% mais dano.' },
  armored: { id: 'armored', name: 'Blindado', icon: 'shield', startBlock: 12, desc: 'Começa com 12 de Escudo.' },
  resilient: { id: 'resilient', name: 'Resiliente', icon: 'posture', extraPosture: 1, desc: 'Tem 1 de Postura a mais.' },
  overcharged: { id: 'overcharged', name: 'Sobrecarregado', icon: 'lightning', startStrength: 2, desc: 'Começa com 2 de Força.' },
};

/**
 * encontros: sorteados a cada run.
 * elite: rota opcional na mesma fase. Luta mais dura, Relíquia garantida.
 */
export const FASES = [
  {
    n: 1, name: 'Portão da Vila', biome: 'forest', type: 'combat', hp: 1.3, dmg: 1.35,
    encontros: [['goblin_scout'], ['goblin_bomber']],
    intro: 'O portão ficou aberto a noite toda. Alguém já entrou.',
  },
  {
    n: 2, name: 'Clareira dos Goblins', biome: 'forest', type: 'combat', hp: 1.3, dmg: 1.35,
    encontros: [['goblin_scout', 'goblin_scout'], ['goblin_bomber', 'goblin_scout']],
    intro: 'Fogueira acesa, dois pratos na mesa. Eles não esperavam visita.',
  },
  {
    n: 3, name: 'Totem Sombrio', biome: 'forest', type: 'combat', hp: 1.5, dmg: 1.4,
    encontros: [['goblin_scout', 'goblin_shaman'], ['goblin_shaman', 'goblin_bomber']],
    elite: { encontros: [['goblin_brute']], intro: 'As pegadas aqui têm o tamanho de um escudo.' },
    intro: 'O tambor para quando você chega. O xamã dá força aos outros: comece por ele.',
  },
  {
    n: 4, name: 'Trono de Madeira', biome: 'forest', type: 'boss', hp: 1.6, dmg: 1.25,
    encontros: [['goblin_king']],
    intro: 'Grul não se levanta do trono. Ele espera você chegar perto.',
  },
  {
    n: 5, name: 'Túneis da Forja', biome: 'forge', type: 'combat', hp: 1.8, dmg: 1.6,
    encontros: [['dwarf_berserker'], ['dwarf_runner', 'goblin_bomber'], ['stone_golem']],
    intro: 'O calor sobe pelas botas. Lá embaixo, alguém canta e bate ferro.',
  },
  {
    n: 6, name: 'Galeria das Runas', biome: 'forge', type: 'combat', hp: 1.8, dmg: 1.6,
    encontros: [['dwarf_berserker', 'dwarf_runner'], ['stone_golem', 'dwarf_runner']],
    elite: { encontros: [['obsidian_golem'], ['dwarf_berserker', 'dwarf_berserker']], intro: 'Uma das estátuas respira.' },
    intro: 'As runas da parede acendem uma a uma, no ritmo dos seus passos.',
  },
  {
    n: 7, name: 'Bigorna Ancestral', biome: 'forge', type: 'boss', hp: 2.1, dmg: 1.35,
    encontros: [['dwarf_smith']],
    intro: 'Mestre Borin olha para a sua arma, depois para o martelo. Ri.',
  },
  {
    n: 8, name: 'Limiar Abissal', biome: 'abyss', type: 'combat', hp: 2.2, dmg: 1.75,
    encontros: [['fire_imp', 'fire_imp'], ['ash_specter', 'fire_imp']],
    intro: 'Aqui o céu fica embaixo. Não olhe por muito tempo.',
  },
  {
    n: 9, name: 'Catedral Carmesim', biome: 'abyss', type: 'combat', hp: 2.3, dmg: 1.65,
    encontros: [['ash_specter', 'ash_specter'], ['fire_imp', 'ash_specter', 'fire_imp']],
    elite: { encontros: [['demon_sorceress', 'fire_imp'], ['void_knight']], intro: 'A porta lateral está destrancada. Isso nunca é bom sinal.' },
    intro: 'Os bancos estão ocupados. Ninguém se vira.',
  },
  {
    n: 10, name: 'Trono das Cinzas', biome: 'abyss', type: 'boss', hp: 2.25, dmg: 1.35,
    encontros: [['archdemon_boss']],
    intro: "Kael'Vorth. Última porta.",
  },
];

export const TOTAL_FASES = FASES.length;

const AFIXOS_ELITE = ['enraged', 'armored', 'overcharged', 'resilient'];
const AFIXOS_CHEFE = ['armored', 'overcharged', 'resilient']; // Grul e Borin mudam a cada descida; Kael'Vorth é sempre o mesmo

/** Monta a fase `n` (1 a 10). `opts.elite` usa a rota de elite; `opts.sorteio` (0 a 1) escolhe o encontro. */
export function buildStage(n, { elite = false, sorteio = 0 } = {}) {
  const base = FASES[Math.min(TOTAL_FASES, Math.max(1, Math.floor(n) || 1)) - 1];
  const rota = elite && base.elite ? base.elite : base;
  const ehElite = rota !== base;
  const afixos = ehElite ? AFIXOS_ELITE : base.type === 'boss' && base.n < TOTAL_FASES ? AFIXOS_CHEFE : [];
  const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
  return {
    floor: base.n,
    name: base.name,
    biome: base.biome,
    type: ehElite ? 'elite' : base.type,
    enemies: [...pick(rota.encontros, sorteio)],
    affixes: afixos.length ? [pick(afixos, (sorteio * 7.3) % 1)] : [],
    hpScale: base.hp * (ehElite ? 1.1 : 1),
    dmgScale: base.dmg,
    intro: rota.intro,
  };
}
