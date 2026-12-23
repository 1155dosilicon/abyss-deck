// PRNG determinístico (LCG 32-bit) usado por mapa, combate, loja e eventos.

export function stepSeed(state) {
  return (Math.imul(state >>> 0, 1664525) + 1013904223) >>> 0;
}

export function createRng(seed = 1337) {
  let s = (seed >>> 0) || 1337;
  return () => {
    s = stepSeed(s);
    return s / 4294967296;
  };
}

/** Deriva uma seed determinística a partir de números e strings. */
export function seedFrom(...parts) {
  let h = 2166136261 >>> 0;
  for (const part of parts) {
    const str = String(part ?? '');
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
  }
  return h || 1337;
}

/** RNG ligado a `combat.rngState` (inteiro serializável via JSON/structuredClone). */
export function combatRng(combat) {
  return () => {
    combat.rngState = stepSeed(combat.rngState ?? combat.seed ?? 1337);
    return combat.rngState / 4294967296;
  };
}

export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(arr, rng = Math.random) {
  if (!arr.length) return undefined;
  return arr[Math.floor(rng() * arr.length)];
}
