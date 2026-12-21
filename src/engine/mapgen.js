// Gerador Procedural de Mapa Ramificado estilo Slay the Spire — Abyss Deck
// Inspirado no algoritmo original (6 random walks em grade, sem arestas cruzadas, regras de salas por andar).

const ACT_CONFIGS = [
  {
    act: 1,
    name: 'Ato I — Floresta Crepuscular',
    biome: 'forest',
    hpMult: 1.4, dmgMult: 1.35, bossHpMult: 1.35,
    bossId: 'goblin_king',
    bossName: 'Rei Goblin Grul',
    normalPools: [
      ['goblin_scout'],
      ['goblin_bomber'],
      ['goblin_shaman'],
      ['goblin_scout', 'goblin_scout'],
      ['goblin_scout', 'goblin_shaman'],
      ['goblin_bomber', 'goblin_scout'],
      ['goblin_shaman', 'goblin_bomber'],
    ],
    elitePools: [
      ['goblin_brute'],
      ['goblin_shaman', 'goblin_scout', 'goblin_scout'],
    ],
  },
  {
    act: 2,
    name: 'Ato II — Forja dos Anões',
    biome: 'forge',
    hpMult: 2, dmgMult: 1.6, bossHpMult: 1.35,
    bossId: 'dwarf_smith',
    bossName: 'Mestre Ferreiro Borin',
    normalPools: [
      ['dwarf_berserker'],
      ['dwarf_runner'],
      ['stone_golem'],
      ['dwarf_berserker', 'dwarf_runner'],
      ['stone_golem', 'dwarf_runner'],
      ['dwarf_berserker', 'goblin_bomber'],
      ['dwarf_berserker', 'stone_golem'],
    ],
    elitePools: [
      ['obsidian_golem'],
      ['dwarf_berserker', 'dwarf_berserker'],
      ['obsidian_golem'],
    ],
  },
  {
    act: 3,
    name: 'Ato III — Cidadela Abissal',
    biome: 'abyss',
    hpMult: 2.7, dmgMult: 1.85, bossHpMult: 1.35,
    bossId: 'archdemon_boss',
    bossName: "Kael'Vorth, Arquidemônio",
    normalPools: [
      ['fire_imp'],
      ['ash_specter'],
      ['fire_imp', 'fire_imp'],
      ['ash_specter', 'fire_imp'],
      ['ash_specter', 'ash_specter'],
      ['ash_specter', 'stone_golem'],
      ['fire_imp', 'dwarf_runner', 'ash_specter'],
    ],
    elitePools: [
      ['void_knight'],
      ['demon_sorceress', 'fire_imp'],
      ['demon_sorceress', 'ash_specter'],
    ],
  },
];

function makeRng(seed) {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getActConfig(act = 1) {
  const idx = Math.max(0, (act - 1) % ACT_CONFIGS.length);
  const base = ACT_CONFIGS[idx];
  const loop = Math.floor((act - 1) / ACT_CONFIGS.length);
  return {
    ...base,
    act,
    loop,
    name: loop > 0 ? `Ato ${act} (∞) — ${base.name.split('— ')[1]}` : base.name,
  };
}

/**
 * Gera um mapa ramificado estilo Slay the Spire (7 colunas × 8 linhas + Chefe no topo).
 * Garante múltiplos caminhos convergentes, ZERO arestas cruzadas, Baú no meio, Fogueira antes do Chefe.
 */
export function generateActMap(act = 1, seed = Date.now()) {
  const rng = makeRng(seed + act * 7919);
  const cols = 7;
  const rows = 8; // Linhas 0..7 + Linha 8 (Boss único central)
  const cfg = getActConfig(act);

  const grid = Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (_, x) => ({
      id: `a${act}_r${y}_c${x}`,
      x,
      y,
      jx: (rng() - 0.5) * 0.34,
      jy: (rng() - 0.5) * 0.24,
      active: false,
      type: 'combat',
      edges: [], // lista de x na linha y+1
      visited: false,
    }))
  );

  // 6 caminhadas aleatórias de baixo para cima sem cruzar arestas
  const usedStarts = new Set();
  for (let p = 0; p < 6; p++) {
    let curX = Math.floor(rng() * cols);
    if (p < 3) {
      let guard = 0;
      while (usedStarts.has(curX) && guard++ < 15) curX = Math.floor(rng() * cols);
    }
    usedStarts.add(curX);
    grid[0][curX].active = true;

    for (let y = 0; y < rows - 1; y++) {
      const candidates = [];
      for (const dx of [-1, 0, 1]) {
        const nx = curX + dx;
        if (nx < 0 || nx >= cols) continue;
        // Evita cruzamento de arestas (regra clássica do Slay the Spire!)
        let crosses = false;
        if (dx === 1 && curX + 1 < cols && grid[y][curX + 1].edges.includes(curX)) crosses = true;
        if (dx === -1 && curX - 1 >= 0 && grid[y][curX - 1].edges.includes(curX)) crosses = true;
        if (!crosses) candidates.push(nx);
      }
      const nextX = candidates.length > 0 ? candidates[Math.floor(rng() * candidates.length)] : curX;
      if (!grid[y][curX].edges.includes(nextX)) {
        grid[y][curX].edges.push(nextX);
      }
      grid[y + 1][nextX].active = true;
      curX = nextX;
    }
  }

  // Atribui tipos de sala seguindo regras equilibradas do Spire
  const parentTypesOf = (y, x) => {
    if (y === 0) return [];
    const res = [];
    for (let px = 0; px < cols; px++) {
      if (grid[y - 1][px].active && grid[y - 1][px].edges.includes(x)) {
        res.push(grid[y - 1][px].type);
      }
    }
    return res;
  };

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const node = grid[y][x];
      if (!node.active) continue;

      if (y === 0) {
        node.type = 'combat';
      } else if (y === 4) {
        node.type = 'treasure';
      } else if (y === rows - 1) {
        node.type = 'rest';
      } else {
        const parents = parentTypesOf(y, x);
        const roll = rng();
        let picked = 'combat';
        if (y >= 2 && roll < 0.19 && !parents.includes('elite')) {
          picked = 'elite';
        } else if (roll < 0.37 && !parents.includes('event')) {
          picked = 'event';
        } else if (y >= 2 && y <= rows - 2 && roll < 0.5 && !parents.includes('shop')) {
          picked = 'shop';
        } else if (y >= 2 && y < rows - 2 && roll < 0.63 && !parents.includes('rest')) {
          picked = 'rest';
        } else {
          picked = 'combat';
        }
        node.type = picked;
      }
    }
  }

  // Garante pelo menos 1 Loja e 1 Elite acessíveis no Ato
  const activeMid = [];
  for (let y = 2; y <= rows - 2; y++) {
    for (let x = 0; x < cols; x++) {
      if (grid[y][x].active && y !== 4 && y !== rows - 1) activeMid.push(grid[y][x]);
    }
  }
  if (!activeMid.some((n) => n.type === 'shop') && activeMid.length > 0) {
    activeMid[Math.floor(activeMid.length / 2)].type = 'shop';
  }
  if (!activeMid.some((n) => n.type === 'elite') && activeMid.length > 1) {
    activeMid[0].type = 'elite';
  }

  const bossNode = {
    id: `a${act}_boss`,
    x: 3,
    y: rows,
    jx: 0,
    jy: 0,
    active: true,
    type: 'boss',
    bossId: cfg.bossId,
    bossName: cfg.bossName,
    edges: [],
    visited: false,
  };

  // Todas as fogueiras finais conectam ao Boss
  for (let x = 0; x < cols; x++) {
    if (grid[rows - 1][x].active) {
      grid[rows - 1][x].edges = [3];
    }
  }

  return {
    act,
    name: cfg.name,
    biome: cfg.biome,
    cols,
    rows,
    seed,
    grid,
    bossNode,
    currentNodeId: null, // null = início do ato (pode escolher qualquer nó ativo da linha 0)
    visitedIds: [],
  };
}

export function getNodeById(map, nodeId) {
  if (!map || !nodeId) return null;
  if (map.bossNode.id === nodeId) return map.bossNode;
  for (const row of map.grid) {
    for (const node of row) {
      if (node.id === nodeId) return node;
    }
  }
  return null;
}

export function getReachableNodeIds(map) {
  if (!map) return [];
  if (!map.currentNodeId) {
    return map.grid[0].filter((n) => n.active).map((n) => n.id);
  }
  const cur = getNodeById(map, map.currentNodeId);
  if (!cur) return [];
  if (cur.type === 'boss') return [];
  if (cur.y === map.rows - 1) return [map.bossNode.id];
  const nextRow = map.grid[cur.y + 1];
  return cur.edges.map((nx) => nextRow[nx]?.id).filter(Boolean);
}

/**
 * Converte um nó do mapa em um Stage compatível com startCombat().
 */
export function buildStageFromMapNode(map, node, globalFloor) {
  const cfg = getActConfig(map.act);
  const rng = makeRng((map.seed || 42) + globalFloor * 131 + node.x * 17 + node.y * 53);
  const loopScale = cfg.loop > 0 ? 1 + cfg.loop * 0.45 : 1;
  const rowHpScale = Number(((1 + node.y * 0.055) * loopScale * cfg.hpMult).toFixed(2));
  const rowDmgScale = Number(((1 + node.y * 0.035) * (1 + cfg.loop * 0.25) * cfg.dmgMult).toFixed(2));

  if (node.type === 'boss') {
    const affixes = cfg.loop > 0 ? ['overcharged', 'resilient'] : [];
    return {
      floor: globalFloor,
      name: cfg.bossName,
      biome: cfg.biome,
      type: 'boss',
      enemies: [cfg.bossId],
      affixes,
      hpScale: Number((loopScale * cfg.hpMult * cfg.bossHpMult).toFixed(2)),
      dmgScale: Number(((1 + cfg.loop * 0.22) * cfg.dmgMult).toFixed(2)),
      endless: cfg.loop > 0,
      fromMap: true,
      intro: `CHEFE DO ATO ${map.act}! ${cfg.bossName} bloqueia a ascensão!`,
    };
  }

  if (node.type === 'elite') {
    const pool = cfg.elitePools;
    const enemies = [...pool[Math.floor(rng() * pool.length)]];
    const affixList = ['enraged', 'armored', 'overcharged', 'resilient'];
    const affixes = [affixList[Math.floor(rng() * affixList.length)]];
    return {
      floor: globalFloor,
      name: `Guarda de Elite — ${cfg.name.split('— ')[1]}`,
      biome: cfg.biome,
      type: 'elite',
      enemies,
      affixes,
      hpScale: Number((rowHpScale * 1.12).toFixed(2)),
      dmgScale: rowDmgScale,
      endless: cfg.loop > 0,
      fromMap: true,
      intro: 'COMBATE ELITE! Inimigos reforçados — Relíquia garantida na vitória!',
    };
  }

  const pool = cfg.normalPools;
  // Primeiras linhas: lutas solo (3 primeiros grupos). Depois do Baú, só os grupos difíceis.
  const idx = node.y <= 1 ? Math.floor(rng() * 3) : node.y <= 3 ? 1 + Math.floor(rng() * 4) : 3 + Math.floor(rng() * (pool.length - 3));
  const enemies = [...pool[idx]];
  const affixes = cfg.loop > 0 || node.y >= 5 ? (rng() < 0.45 ? [['armored', 'enraged', 'regenerating'][Math.floor(rng() * 3)]] : []) : [];

  const roomNames = {
    forest: ['Trilha Sombria', 'Clareira Musgosa', 'Ruínas do Portão', 'Bosque Uivante'],
    forge: ['Túnel das Brasas', 'Ponte de Escória', 'Salão das Runas', 'Fornalha Antiga'],
    abyss: ['Átrio do Eclipse', 'Corredor Carmesim', 'Nave das Cinzas', 'Altar Profano'],
  };
  const names = roomNames[cfg.biome] || roomNames.forest;

  return {
    floor: globalFloor,
    name: names[Math.floor(rng() * names.length)],
    biome: cfg.biome,
    type: 'combat',
    enemies,
    affixes,
    hpScale: rowHpScale,
    dmgScale: rowDmgScale,
    endless: cfg.loop > 0,
    fromMap: true,
    intro: 'Acerte as fraquezas elementais para quebrar a postura inimiga!',
  };
}
