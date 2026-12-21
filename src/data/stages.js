// Sistema modular de Fases (0 até ∞)
// Fases 0..9 são artesanais (protótipo de 10 fases)
// Fases 10..∞ são geradas proceduralmente com escala e afixos combináveis!

export const BIOMES = {
  forest: {
    id: 'forest',
    name: 'Floresta Crepuscular',
    bg: 'assets/img/bg_forest.webp',
    tint: 'rgba(16, 185, 129, 0.14)',
    accent: '#34d399',
    particleStyle: 'fireflies',
  },
  forge: {
    id: 'forge',
    name: 'Forja dos Anões',
    bg: 'assets/img/bg_forge.webp',
    tint: 'rgba(249, 115, 22, 0.16)',
    accent: '#fb923c',
    particleStyle: 'embers',
  },
  abyss: {
    id: 'abyss',
    name: 'Cidadela Abissal',
    bg: 'assets/img/bg_abyss.webp',
    tint: 'rgba(225, 29, 72, 0.18)',
    accent: '#fb7185',
    particleStyle: 'abyss',
  },
};

export const AFFIXES = {
  enraged: { id: 'enraged', name: 'Enraivecido', icon: 'fury', dmgMult: 1.25, desc: '+25% de dano inimigo' },
  armored: { id: 'armored', name: 'Blindado', icon: 'shield', startBlock: 12, desc: 'Inimigos começam com +12 Escudo' },
  resilient: { id: 'resilient', name: 'Resiliente', icon: 'posture', extraPosture: 1, desc: '+1 de Postura máxima' },
  regenerating: { id: 'regenerating', name: 'Regenerativo', icon: 'heal', regen: 5, desc: 'Inimigos curam 5 HP por turno' },
  overcharged: { id: 'overcharged', name: 'Sobrecarregado', icon: 'lightning', startStrength: 2, desc: 'Inimigos iniciam com +2 Força' },
};

// As 10 fases de protótipo (0 a 9)
// afterNode: null | 'camp' | 'merchant' | 'shrine' | 'crossroads'
export const PROTOTYPE_STAGES = [
  {
    floor: 0,
    name: 'Portão da Vila',
    biome: 'forest',
    type: 'combat',
    enemies: ['goblin_scout'],
    affixes: [],
    campAfter: false,
    afterNode: null,
    intro: 'Um Goblin Batedor bloqueia a entrada! Acerte sua fraqueza elemental para dar BREAK.',
  },
  {
    floor: 1,
    name: 'Clareira dos Goblins',
    biome: 'forest',
    type: 'combat',
    enemies: ['goblin_scout', 'goblin_scout'],
    affixes: [],
    campAfter: false,
    afterNode: 'shrine',
    intro: 'Dois saqueadores saem dos arbustos! Um santuário antigo aguarda adiante.',
  },
  {
    floor: 2,
    name: 'Totem Sombrio',
    biome: 'forest',
    type: 'combat',
    enemies: ['goblin_scout', 'goblin_shaman'],
    affixes: [],
    campAfter: true,
    afterNode: 'crossroads',
    intro: 'Um Xamã fortalece aliados com magia tribal. Derrube o suporte primeiro!',
  },
  {
    floor: 3,
    name: 'Trono de Madeira',
    biome: 'forest',
    type: 'boss',
    enemies: ['goblin_king'],
    affixes: [],
    campAfter: true,
    afterNode: 'crossroads',
    intro: 'CHEFE DA FLORESTA! O Rei Goblin Grul surge brandindo seu porrete colossal!',
  },
  {
    floor: 4,
    name: 'Túneis da Forja',
    biome: 'forge',
    type: 'combat',
    enemies: ['dwarf_berserker'],
    affixes: ['armored'],
    campAfter: false,
    afterNode: 'shrine',
    intro: 'Os salões subterrâneos dos anões tremem com o rugido de machados.',
  },
  {
    floor: 5,
    name: 'Galeria das Runas',
    biome: 'forge',
    type: 'combat',
    enemies: ['dwarf_berserker', 'stone_golem'],
    affixes: [],
    campAfter: true,
    afterNode: 'crossroads',
    intro: 'Um Berserker e seu Golem de Runas guardam a ponte de lava.',
  },
  {
    floor: 6,
    name: 'Bigorna Ancestral',
    biome: 'forge',
    type: 'boss',
    enemies: ['dwarf_smith'],
    affixes: [],
    campAfter: true,
    afterNode: 'crossroads',
    intro: 'CHEFE DA FORJA! Mestre Ferreiro Borin aquece seu martelo vulcânico!',
  },
  {
    floor: 7,
    name: 'Limiar Abissal',
    biome: 'abyss',
    type: 'combat',
    enemies: ['fire_imp', 'fire_imp'],
    affixes: ['overcharged'],
    campAfter: false,
    afterNode: 'shrine',
    intro: 'As chamas do eclipse anunciam o reino demoníaco.',
  },
  {
    floor: 8,
    name: 'Catedral Carmesim',
    biome: 'abyss',
    type: 'elite',
    enemies: ['demon_sorceress', 'fire_imp'],
    affixes: [],
    campAfter: true,
    afterNode: 'crossroads',
    intro: 'ELITE! A Feiticeira Sombria prepara suas maldições finais.',
  },
  {
    floor: 9,
    name: 'Trono das Cinzas',
    biome: 'abyss',
    type: 'boss',
    enemies: ['archdemon_boss'],
    affixes: [],
    campAfter: true,
    afterNode: 'crossroads',
    intro: "CHEFE DO PROTÓTIPO! Kael'Vorth, o Arquidemônio, desperta!",
  },
];

function seededRand(seed) {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

const ENDLESS_POOLS = {
  forest: ['goblin_scout', 'goblin_shaman', 'goblin_bomber', 'goblin_brute'],
  forge: ['dwarf_berserker', 'stone_golem', 'dwarf_runner', 'obsidian_golem'],
  abyss: ['fire_imp', 'demon_sorceress', 'ash_specter', 'void_knight'],
};

const ENDLESS_BOSSES = ['goblin_king', 'dwarf_smith', 'archdemon_boss'];
const BIOME_KEYS = ['forest', 'forge', 'abyss'];
const AFFIX_KEYS = Object.keys(AFFIXES);

/**
 * Resolve qualquer fase de 0 até ∞ de forma modular.
 */
export function resolveStage(floor, customStages = null) {
  const f = Math.max(0, Math.floor(Number(floor) || 0));

  if (customStages && customStages[f]) {
    return {
      ...customStages[f],
      floor: f,
      isCustom: true,
      hpScale: customStages[f].hpScale ?? 1,
      dmgScale: customStages[f].dmgScale ?? 1,
      afterNode: customStages[f].afterNode ?? (customStages[f].campAfter ? 'crossroads' : null),
    };
  }

  if (f < PROTOTYPE_STAGES.length) {
    // Mesma curva de força dos Atos do mapa (Floresta → Forja → Abismo)
    const st = PROTOTYPE_STAGES[f];
    const [hp, dmg] = { forest: [1.4, 1.35], forge: [2, 1.6], abyss: [2.7, 1.85] }[st.biome];
    return { ...st, hpScale: st.type === 'boss' ? Number((hp * 1.35).toFixed(2)) : hp, dmgScale: dmg, endless: false };
  }

  const depth = f - PROTOTYPE_STAGES.length + 1;
  const biome = BIOME_KEYS[Math.floor((f / 3) % BIOME_KEYS.length)];
  const isBoss = (f + 1) % 3 === 0;
  const pool = ENDLESS_POOLS[biome];
  const r1 = seededRand(f * 13 + 7);
  const r2 = seededRand(f * 29 + 3);
  const r3 = seededRand(f * 41 + 19);

  let enemies = [];
  if (isBoss) {
    const boss = ENDLESS_BOSSES[Math.floor(r1 * ENDLESS_BOSSES.length)];
    enemies = [boss];
    if (f >= 15 && r2 > 0.45) {
      enemies.push(pool[Math.floor(r3 * pool.length)]);
    }
  } else {
    const e1 = pool[Math.floor(r1 * pool.length)];
    const e2 = pool[Math.floor(r2 * pool.length)];
    enemies = r3 > 0.25 ? [e1, e2] : [e1];
  }

  const affixes = [];
  affixes.push(AFFIX_KEYS[Math.floor(seededRand(f * 53 + 11) * AFFIX_KEYS.length)]);
  if (f >= 14 && (f % 2 === 0 || isBoss)) {
    const second = AFFIX_KEYS[Math.floor(seededRand(f * 71 + 5) * AFFIX_KEYS.length)];
    if (!affixes.includes(second)) affixes.push(second);
  }

  const hpScale = Number((2.7 + depth * 0.2).toFixed(2));
  const dmgScale = Number((1.85 + depth * 0.1).toFixed(2));

  const titlePrefix = isBoss
    ? 'Eco do Chefe'
    : biome === 'forest'
      ? 'Fenda Silvestre'
      : biome === 'forge'
        ? 'Abismo da Forja'
        : 'Vórtice Demoníaco';

  const campAfter = isBoss || f % 2 === 0;

  return {
    floor: f,
    name: `${titlePrefix} #${f}`,
    biome,
    type: isBoss ? 'boss' : f % 5 === 0 ? 'elite' : 'combat',
    enemies,
    affixes,
    campAfter,
    afterNode: campAfter ? 'crossroads' : f % 3 === 1 ? 'shrine' : null,
    hpScale,
    dmgScale,
    endless: true,
    intro: `Fase infinita ${f}! Escala: HP ×${hpScale} / Dano ×${dmgScale}.`,
  };
}
