// Fonte única de verdade para todos os status de combate (motor + UI + validador).

export const STATUS_DEFS = {
  strength: { icon: 'strength', label: 'Força', desc: 'Soma +1 de dano por acúmulo a cada golpe.', pos: true },
  vulnerable: { icon: 'vulnerable', label: 'Vulnerável', desc: 'Recebe 50% mais dano.', debuff: true, decay: true },
  weak: { icon: 'weak', label: 'Fraqueza', desc: 'Causa 25% menos dano.', debuff: true, decay: true },
  burn: { icon: 'burn', label: 'Queimadura', desc: 'Causa dano de fogo por turno e cai 1 por turno.', debuff: true, dot: true },
  bleed: { icon: 'bleed', label: 'Sangramento', desc: 'Causa dano por turno e cai 1 por turno.', debuff: true, dot: true },
  plated: { icon: 'plated', label: 'Armadura', desc: 'Ganha Escudo no fim de cada turno.', pos: true },
  thorns: { icon: 'thorns', label: 'Espinhos', desc: 'Devolve dano a quem ataca.', pos: true },
  fortify: { icon: 'fortify', label: 'Bastião', desc: 'O Escudo não some no próximo turno.', pos: true },
  comboMaster: { icon: 'comboMaster', label: 'Tigre', desc: 'A cada 3 ataques no turno: +1 Mana e +1 Força.', pos: true },
  arcaneFlow: { icon: 'arcaneFlow', label: 'Fluxo', desc: 'No início de cada turno: +1 carta e +10 Limite.', pos: true },
};

export const VALID_STATUSES = Object.keys(STATUS_DEFS);
export const DOT_STATUSES = VALID_STATUSES.filter((k) => STATUS_DEFS[k].dot);
export const DEBUFF_STATUSES = VALID_STATUSES.filter((k) => STATUS_DEFS[k].debuff);

export function emptyStatus(overrides = null) {
  const base = Object.fromEntries(VALID_STATUSES.map((k) => [k, 0]));
  return overrides ? { ...base, ...overrides } : base;
}
