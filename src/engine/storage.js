// Persistência em localStorage: recordes, run salva e ajustes

const KEY_STATS = 'abyss_deck_stats_v1';
const KEY_SAVED_RUN = 'abyss_deck_saved_run_v3';
const KEY_SETTINGS = 'abyss_deck_settings_v1';

const DEFAULT_STATS = {
  bestFase: 0,
  runs: 0,
  prototypeClears: 0,
  totalBreaks: 0,
  totalKills: 0,
};

const DEFAULT_SETTINGS = {
  muted: false,
  musica: true,
  fastMode: false,
  modo: null, // dificuldade escolhida; null = Sob medida
  nivel: null, // ajuste aprendido da dificuldade Sob medida
  tutorialDone: false,
};

export function loadStats() {
  try {
    const raw = localStorage.getItem(KEY_STATS);
    return raw ? { ...DEFAULT_STATS, ...JSON.parse(raw) } : { ...DEFAULT_STATS };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(partial) {
  const next = { ...loadStats(), ...partial };
  try {
    localStorage.setItem(KEY_STATS, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function recordFloorReached(floor) {
  const s = loadStats();
  if (floor > s.bestFase) {
    saveStats({ bestFase: floor });
  }
}

export function saveActiveRun(run) {
  if (!run) return;
  try {
    const payload = {
      heroId: run.heroId,
      difficulty: run.difficulty || 'normal',
      nivel: run.nivel,
      semRara: run.semRara || 0,
      pendingNodeId: run.pendingNodeId || null,
      seenEvents: run.seenEvents || [],
      premio: run.premio || null,
      floor: run.floor,
      mapSeed: run.mapSeed || 1337,
      mapState: run.mapState || null,
      hp: run.hp,
      maxHp: run.maxHp,
      gold: run.gold,
      limit: run.limit,
      maxLimit: run.maxLimit,
      relics: run.relics || [],
      potions: run.potions || [],
      maxPotions: run.maxPotions || 3,
      cardRemovals: run.cardRemovals || 0,
      nextCombatLimitBonus: run.nextCombatLimitBonus || 0,
      breaks: run.breaks || 0,
      kills: run.kills || 0,
      cardsPlayed: run.cardsPlayed || 0,
      totalDamageDealt: run.totalDamageDealt || 0,
      bestSingleHit: run.bestSingleHit || 0,
      uidN: run.uidCounter?.n || 100,
      deck: (run.deck || []).map((c) => ({ id: c.id, upgraded: Boolean(c.upgraded), edition: c.edition || 'base' })),
      savedAt: Date.now(),
    };
    localStorage.setItem(KEY_SAVED_RUN, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function loadSavedRun() {
  try {
    const raw = localStorage.getItem(KEY_SAVED_RUN);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.heroId || !Array.isArray(parsed.deck) || parsed.deck.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedRun() {
  try {
    localStorage.removeItem(KEY_SAVED_RUN);
  } catch {
    // ignore
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(partial) {
  const next = { ...loadSettings(), ...partial };
  try {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
