// Ícones SVG customizados e Ilustrações Vetoriais de Cartas — Abyss Deck
// Elimina emojis crus de sistema e dá identidade visual coesa de dark-fantasy anime RPG.

const UI_PATHS = {
  // Elementos
  slash: `<path d="M19 4L5 18M15 4h4v4M9 14l4 4M4 20l3-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  fire: `<path d="M12 2c1.5 3 4.5 5 4.5 9a4.5 4.5 0 1 1-9 0c0-1.9.8-3.4 1.8-4.8.2 1.6 1.2 2.4 2 2.4C11.3 6.4 11 4.2 12 2z" fill="currentColor" opacity="0.28"/><path d="M12 2c1.5 3 4.5 5 4.5 9a4.5 4.5 0 1 1-9 0c0-1.9.8-3.4 1.8-4.8.2 1.6 1.2 2.4 2 2.4C11.3 6.4 11 4.2 12 2z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  ice: `<path d="M12 2v20M4.93 7l14.14 10M19.07 7L4.93 17M10 4l2 2 2-2M10 20l2-2 2 2M5 9.5l2.5.5-.5 2.5M19 9.5l-2.5.5.5 2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  lightning: `<path d="M13 2L4.5 13.5H11L9.5 22L19.5 10H13L13 2z" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  arcane: `<path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="11" r="2" fill="currentColor"/>`,
  support: `<path d="M12 3l8 9-8 9-8-9 8-9z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>`,

  // HUD / Controles
  home: `<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  gold: `<circle cx="12" cy="12" r="8.5" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v10M9.5 9.5h3.5a1.5 1.5 0 0 1 0 3h-2a1.5 1.5 0 0 0 0 3H15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  deck: `<rect x="6" y="4" width="12" height="16" rx="2" fill="currentColor" opacity="0.18" stroke="currentColor" stroke-width="1.8"/><path d="M4 7v11a2 2 0 0 0 2 2h9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  draw: `<rect x="5" y="4" width="14" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M12 8v7m0 0l-3-3m3 3l3-3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  discard: `<rect x="5" y="4" width="14" height="16" rx="2" stroke="currentColor" stroke-width="1.8"/><path d="M12 16V9m0 0l-3 3m3-3l3 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  exhaust: `<path d="M12 3c2 2.5 5 5 5 9a5 5 0 1 1-10 0c0-2 .9-3.8 2.2-5.2L12 3z" stroke="currentColor" stroke-width="1.8"/><path d="M9 15l6-6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  modules: `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" fill="currentColor" opacity="0.16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" stroke="currentColor" stroke-width="1.6"/>`,
  sound_on: `<path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  sound_off: `<path d="M4 9v6h4l5 4V5L8 9H4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  music_on: `<path d="M9 18V6l11-2v12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="17.5" cy="16" r="2.5" stroke="currentColor" stroke-width="1.8"/>`,
  music_off: `<path d="M9 18V6l11-2v12M3 3l18 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  speed: `<path d="M4 6l7 6-7 6V6zm9 0l7 6-7 6V6z" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  shield: `<path d="M12 2.5L4.5 5.5v6c0 4.8 3.2 8.7 7.5 10 4.3-1.3 7.5-5.2 7.5-10v-6L12 2.5z" fill="currentColor" opacity="0.24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  heart: `<path d="M12 20.5s-7.5-4.7-9-9.4C1.9 7.7 4.4 4.5 7.7 4.5c2 0 3.4 1 4.3 2.4.9-1.4 2.3-2.4 4.3-2.4 3.3 0 5.8 3.2 4.7 6.6-1.5 4.7-9 9.4-9 9.4z" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  mana: `<path d="M12 2l7 10-7 10-7-10 7-10z" fill="currentColor" opacity="0.26" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6l3.5 6-3.5 6-3.5-6L12 6z" fill="currentColor" opacity="0.6"/>`,
  limit: `<path d="M12 2l2.8 6.2L21 9.5l-4.8 4.2 1.4 6.3L12 16.8 6.4 20l1.4-6.3L3 9.5l6.2-1.3L12 2z" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
  crown: `<path d="M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4L3 18z" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  skull: `<path d="M12 3a7.5 7.5 0 0 0-7.5 7.5c0 2.6 1.3 4.8 3.2 6.1V19a1.5 1.5 0 0 0 1.5 1.5h5.6a1.5 1.5 0 0 0 1.5-1.5v-2.4c1.9-1.3 3.2-3.5 3.2-6.1A7.5 7.5 0 0 0 12 3z" stroke="currentColor" stroke-width="1.8"/><circle cx="9.2" cy="11" r="1.4" fill="currentColor"/><circle cx="14.8" cy="11" r="1.4" fill="currentColor"/>`,
  trophy: `<path d="M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v5M8 20h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  camp: `<path d="M12 3c2 2.8 4.5 5 4.5 8a4.5 4.5 0 0 1-9 0c0-3 2.5-5.2 4.5-8z" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.8"/><path d="M5 19l14-4M5 15l14 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  shop: `<path d="M4 9l1.5-5h13L20 9M5 9v11h14V9M9 20v-6h6v6" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  shrine: `<path d="M12 3l6 6v11H6V9l6-6zM12 8v6M9 11h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  log: `<path d="M5 5h14M5 10h14M5 15h9M5 20h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  posture: `<path d="M12 3l8 9-8 9-8-9 8-9z" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="1.8"/>`,
  fury: `<path d="M4 12l4-4 4 4 4-4 4 4M6 17l6-4 6 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  heal: `<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>`,
  warn: `<path d="M12 3L2.5 19.5h19L12 3z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.5v4.5M12 16.8h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  anvil: `<path d="M4 8h16v3c0 2-2 3.5-4.5 3.5H14l2 5.5H8l2-5.5H8.5C6 14.5 4 13 4 11V8z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  eclipse: `<circle cx="12" cy="12" r="7.5" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="1.8"/><path d="M14.5 5.5a6.5 6.5 0 1 0 0 13 5 5 0 1 1 0-13z" fill="currentColor"/>`,
  fountain: `<path d="M12 3c2 3 4 5.5 4 8a4 4 0 1 1-8 0c0-2.5 2-5 4-8zM5 17h14M7 20h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  purge: `<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v6M14 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  map: `<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" fill="currentColor" opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="1.6"/>`,
  treasure: `<rect x="3" y="9" width="18" height="11" rx="2" fill="currentColor" opacity="0.24" stroke="currentColor" stroke-width="1.8"/><path d="M3 13h18M4 9l2-4h12l2 4M10 13v3h4v-3" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  question: `<path d="M9.2 9a3 3 0 1 1 5.2 2c-.9.9-2.4 1.4-2.4 3M12 18h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  elite: `<path d="M12 3l3 4 5-1-2 5 3 4-5 1-4 5-4-5-5-1 3-4-2-5 5 1 3-4z" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,

  // Status
  strength: `<path d="M6 17l5-5 3 3 5-7M15 8h4v4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`,
  vulnerable: `<circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  weak: `<path d="M6 8l5 5 3-3 5 7M15 17h4v-4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`,
  burn: `<path d="M12 2.5c2 3 5 5.2 5 9a5 5 0 1 1-10 0c0-2 .8-3.6 2-5 .2 1.6 1.2 2.3 2 2.3 0-2.1-.3-4.3 1-6.3z" fill="currentColor" opacity="0.3" stroke="currentColor" stroke-width="1.8"/>`,
  bleed: `<path d="M12 3c3 4.5 6 8 6 11a6 6 0 1 1-12 0c0-3 3-6.5 6-11z" fill="currentColor" opacity="0.35" stroke="currentColor" stroke-width="1.8"/>`,
  plated: `<path d="M12 3l7 3v5c0 4.5-3 8-7 9.5-4-1.5-7-5-7-9.5V6l7-3z" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v9M8.5 11h7" stroke="currentColor" stroke-width="1.8"/>`,
  thorns: `<path d="M4 18l4-10 4 6 4-9 4 13H4z" fill="currentColor" opacity="0.28" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>`,
  fortify: `<path d="M5 6h14v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z" fill="currentColor" opacity="0.25" stroke="currentColor" stroke-width="1.8"/><rect x="9" y="10" width="6" height="5" rx="1" stroke="currentColor" stroke-width="1.6"/>`,
  comboMaster: `<path d="M5 16L19 4M5 10l6-6M13 20l6-6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>`,
  arcaneFlow: `<circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 2"/><path d="M12 7l1.8 3.6L17.5 12l-3.7 1.4L12 17l-1.8-3.6L6.5 12l3.7-1.4L12 7z" fill="currentColor"/>`,

  // Poções
  potion_ruby: `<path d="M9 3h6M10 3v4l-5 8a4 4 0 0 0 3.4 6h7.2a4 4 0 0 0 3.4-6l-5-8V3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.8 14h10.4l1.5 2.5A2.5 2.5 0 0 1 16.5 20h-9a2.5 2.5 0 0 1-2.2-3.5L6.8 14z" fill="currentColor" opacity="0.5"/>`,
  potion_ether: `<path d="M9 3h6M10 3v4l-5 8a4 4 0 0 0 3.4 6h7.2a4 4 0 0 0 3.4-6l-5-8V3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 12l2.5 3.5L12 19l-2.5-3.5L12 12z" fill="currentColor"/>`,
  potion_break: `<path d="M9 3h6M10 3v4l-5 8a4 4 0 0 0 3.4 6h7.2a4 4 0 0 0 3.4-6l-5-8V3" stroke="currentColor" stroke-width="1.8"/><path d="M12.5 11l-3 4.5h3l-1 4 3.5-5h-3l.5-3.5z" fill="currentColor"/>`,
  potion_iron: `<path d="M9 3h6M10 3v4l-5 8a4 4 0 0 0 3.4 6h7.2a4 4 0 0 0 3.4-6l-5-8V3" stroke="currentColor" stroke-width="1.8"/><path d="M12 11.5l3.5 1.5v2.5c0 2-1.4 3.4-3.5 4-2.1-.6-3.5-2-3.5-4V13l3.5-1.5z" fill="currentColor" opacity="0.55"/>`,
  potion_fury: `<path d="M9 3h6M10 3v4l-5 8a4 4 0 0 0 3.4 6h7.2a4 4 0 0 0 3.4-6l-5-8V3" stroke="currentColor" stroke-width="1.8"/><path d="M12 11c1.2 1.8 3 3 3 5a3 3 0 1 1-6 0c0-2 1.8-3.2 3-5z" fill="currentColor" opacity="0.6"/>`,
  potion_astral: `<path d="M9 3h6M10 3v4l-5 8a4 4 0 0 0 3.4 6h7.2a4 4 0 0 0 3.4-6l-5-8V3" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="15.5" r="3.2" fill="currentColor" opacity="0.55"/>`,

  // Relíquias
  relic_crimson: `<path d="M12 3l7 5-3 12H8L5 8l7-5z" fill="#ef4444" opacity="0.28" stroke="#fb7185" stroke-width="1.8"/><path d="M12 7v9M9 11l3-4 3 4" stroke="#fecdd3" stroke-width="1.8" stroke-linecap="round"/>`,
  relic_astral: `<circle cx="12" cy="12" r="7" fill="#38bdf8" opacity="0.2" stroke="#7dd3fc" stroke-width="1.8"/><path d="M12 4v16M4 12h16M7 7l10 10M17 7L7 17" stroke="#bae6fd" stroke-width="1.3"/>`,
  relic_iron: `<path d="M12 3l7.5 3v6c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6L12 3z" fill="#f59e0b" opacity="0.25" stroke="#fbbf24" stroke-width="1.8"/><circle cx="12" cy="11.5" r="2.5" fill="#fde68a"/>`,
  relic_gold: `<path d="M8 4h8l2 9-6 8-6-8 2-9z" fill="#facc15" opacity="0.3" stroke="#fde047" stroke-width="1.8"/>`,
  relic_whetstone: `<path d="M4 17L16 5l4 4L8 21H4v-4z" fill="#cbd5e1" opacity="0.25" stroke="#e2e8f0" stroke-width="1.8"/>`,
  relic_anvil: `<path d="M4 9h16v3c0 2-2 3-4 3h-1l1.5 5H7.5L9 15H8c-2 0-4-1-4-3V9z" fill="#fb923c" opacity="0.3" stroke="#fdba74" stroke-width="1.8"/>`,
  relic_phoenix: `<path d="M18 4C11 5 6 10 5 19c4-1 7-2.5 9.5-5.5C17 10.5 18 7 18 4z" fill="#f97316" opacity="0.3" stroke="#fb923c" stroke-width="1.8"/><path d="M5 19l9-9" stroke="#fde047" stroke-width="1.6"/>`,
  relic_gauntlet: `<path d="M7 10V6a2 2 0 1 1 4 0v3m0-3a2 2 0 1 1 4 0v4m0-2a2 2 0 1 1 3.5 1.5V15a5 5 0 0 1-5 5H10a4 4 0 0 1-4-4v-6h1z" fill="#f59e0b" opacity="0.26" stroke="#fbbf24" stroke-width="1.7"/>`,
  relic_capacitor: `<rect x="6" y="4" width="12" height="16" rx="3" fill="#facc15" opacity="0.2" stroke="#facc15" stroke-width="1.8"/><path d="M13 7l-4 5.5h3.5L11 17l4-5.5h-3.5L13 7z" fill="#fef08a"/>`,
  relic_sun: `<circle cx="12" cy="12" r="4.5" fill="#fde047" opacity="0.45" stroke="#facc15" stroke-width="1.8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>`,
  relic_horn: `<path d="M5 18c2-6 5-10 12-13-1 6-2 11-7 14-2 1-4 1-5-1z" fill="#f43f5e" opacity="0.35" stroke="#fb7185" stroke-width="1.8"/>`,
  relic_fang: `<path d="M7 4l5 16 5-16c-3 2-7 2-10 0z" fill="#e11d48" opacity="0.35" stroke="#fda4af" stroke-width="1.8"/>`,
  relic_mirror: `<ellipse cx="12" cy="11" rx="6" ry="8" fill="#818cf8" opacity="0.28" stroke="#c084fc" stroke-width="1.8"/><path d="M9 8l3-2.5M9 13l5-4" stroke="#e9d5ff" stroke-width="1.5" stroke-linecap="round"/>`,
  relic_chronos: `<circle cx="12" cy="12" r="7.5" fill="#38bdf8" opacity="0.22" stroke="#7dd3fc" stroke-width="1.8"/><path d="M12 8v4.5l3 2" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"/>`,
  relic_crown: `<path d="M3 18h18l-1.5-10-4.5 4-3-6.5L9 12 4.5 8 3 18z" fill="#facc15" opacity="0.35" stroke="#fde047" stroke-width="1.8"/>`,
};

export function uiIcon(name, cls = '') {
  const path = UI_PATHS[name] || UI_PATHS.support;
  return `<svg class="svg-ico ${cls}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${path}</svg>`;
}

// ========== ILUSTRAÇÕES VETORIAIS DAS CARTAS (120×72) ==========
const CARD_ART_BUILDERS = {
  slash_basic: (c) => `
    <path d="M18 62 Q64 12 108 16 Q68 32 28 66 Z" fill="${c}" opacity="0.35"/>
    <path d="M22 60 Q64 18 104 18" stroke="#fff7ed" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M28 58 L88 18 L94 24 L36 62 Z" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.4"/>
    <path d="M20 55 L34 66" stroke="#f59e0b" stroke-width="4" stroke-linecap="round"/>`,

  shield_basic: (c) => `
    <circle cx="60" cy="36" r="28" fill="${c}" opacity="0.16"/>
    <path d="M60 10 L86 20 V38 C86 52 74 61 60 66 C46 61 34 52 34 38 V20 Z" fill="#1e293b" stroke="#7dd3fc" stroke-width="2.4"/>
    <path d="M60 16 L79 23 V37 C79 47 70 55 60 59 C50 55 41 47 41 37 V23 Z" fill="#0284c7" opacity="0.32"/>
    <path d="M60 22 V54 M46 35 H74" stroke="#e0f2fe" stroke-width="2.4" stroke-linecap="round"/>`,

  arcane_bolt: (c) => `
    <circle cx="60" cy="36" r="24" fill="none" stroke="${c}" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.7"/>
    <path d="M60 8 L67 28 L88 36 L67 44 L60 64 L53 44 L32 36 L53 28 Z" fill="${c}" opacity="0.35" stroke="#f5d0fe" stroke-width="1.8"/>
    <circle cx="60" cy="36" r="6" fill="#fff"/>
    <circle cx="28" cy="20" r="2.2" fill="#38bdf8"/><circle cx="94" cy="50" r="2.5" fill="#e879f9"/>`,

  crimson_rend: () => `
    <path d="M16 58 C42 20 82 14 106 24 C80 30 48 40 24 64 Z" fill="#ef4444" opacity="0.45"/>
    <path d="M18 56 C46 22 84 18 104 24" stroke="#fecaca" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M32 62 C56 36 88 28 106 38" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M84 44 C88 52 92 56 92 60 A4 4 0 1 1 84 60 C84 56 86 52 84 44 Z" fill="#ef4444" stroke="#fecdd3" stroke-width="1"/>`,

  rune_bash: () => `
    <path d="M22 36 L44 18 V54 Z" fill="#f59e0b" opacity="0.25"/>
    <path d="M58 10 L86 20 V38 C86 52 73 61 58 65 C43 61 32 52 32 38 V20 Z" fill="#1e293b" stroke="#f59e0b" stroke-width="2.4"/>
    <path d="M58 20 L68 35 L58 50 L48 35 Z" fill="#38bdf8" opacity="0.65" stroke="#fef08a" stroke-width="1.5"/>
    <path d="M86 26 L104 18 M88 38 L108 38 M86 50 L104 58" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>`,

  twin_fang: () => `
    <path d="M20 56 L82 12 L88 18 L30 62 Z" fill="#e2e8f0" stroke="#f97316" stroke-width="1.5"/>
    <path d="M36 62 L98 18 L104 24 L46 68 Z" fill="#fff7ed" stroke="#ef4444" stroke-width="1.5"/>
    <path d="M16 42 Q58 20 104 28" stroke="#f97316" stroke-width="2" fill="none" opacity="0.8"/>`,

  whirlwind: (c) => `
    <ellipse cx="60" cy="36" rx="44" ry="18" fill="none" stroke="${c}" stroke-width="3" opacity="0.8"/>
    <ellipse cx="60" cy="36" rx="30" ry="11" fill="none" stroke="#fff7ed" stroke-width="2" transform="rotate(-14 60 36)"/>
    <ellipse cx="60" cy="36" rx="46" ry="16" fill="none" stroke="#facc15" stroke-width="1.5" stroke-dasharray="10 6" transform="rotate(14 60 36)"/>
    <circle cx="60" cy="36" r="5" fill="#fff"/>`,

  phantom_step: () => `
    <path d="M24 58 Q46 22 68 18 Q54 42 48 60 Z" fill="#38bdf8" opacity="0.25"/>
    <path d="M46 58 Q68 20 92 14 Q76 42 68 62 Z" fill="#94a3b8" opacity="0.45" stroke="#e2e8f0" stroke-width="1.6"/>
    <path d="M18 32 H44 M14 44 H38 M80 28 H104" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>`,

  iaijutsu: () => `
    <path d="M8 40 L112 32" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <path d="M8 40 L112 32" stroke="#facc15" stroke-width="10" stroke-linecap="round" opacity="0.25"/>
    <path d="M60 10 L65 34 L88 36 L65 39 L60 62 L55 39 L32 36 L55 34 Z" fill="#fef08a" opacity="0.85"/>`,

  blood_detonate: () => `
    <circle cx="60" cy="36" r="24" fill="#be123c" opacity="0.35"/>
    <path d="M60 8 L68 26 L88 18 L74 36 L94 48 L70 48 L64 66 L54 48 L30 50 L46 36 L34 18 L52 26 Z" fill="#f43f5e" stroke="#fecdd3" stroke-width="1.5"/>
    <circle cx="60" cy="36" r="7" fill="#fff1f2"/>`,

  blade_storm: () => `
    <g stroke="#fed7aa" stroke-width="2" stroke-linecap="round">
      <line x1="22" y1="14" x2="42" y2="54"/><line x1="42" y1="10" x2="58" y2="58"/>
      <line x1="62" y1="12" x2="78" y2="60"/><line x1="82" y1="14" x2="98" y2="56"/>
    </g>
    <path d="M14 54 Q60 32 106 54" stroke="#f97316" stroke-width="2.5" fill="none"/>`,

  fury_aura: () => `
    <path d="M60 10 C74 22 86 34 80 54 C74 44 68 42 60 62 C52 42 46 44 40 54 C34 34 46 22 60 10 Z" fill="#ef4444" opacity="0.4" stroke="#fb923c" stroke-width="2"/>
    <path d="M60 22 L66 40 H54 Z" fill="#fef08a"/>`,

  vampiric_edge: () => `
    <path d="M24 62 L88 12 L96 18 L34 66 Z" fill="#9f1239" stroke="#fda4af" stroke-width="1.6"/>
    <path d="M60 30 C65 39 70 44 70 49 A6 6 0 1 1 58 49 C58 44 60 39 60 30 Z" fill="#f43f5e" stroke="#fff" stroke-width="1.2"/>`,

  blood_moon: () => `
    <circle cx="60" cy="34" r="24" fill="#be123c" stroke="#fda4af" stroke-width="2"/>
    <circle cx="70" cy="28" r="18" fill="#180a1c"/>
    <path d="M16 56 Q60 30 104 48" stroke="#fecdd3" stroke-width="3" fill="none" stroke-linecap="round"/>`,

  phantom_combo: () => `
    <path d="M18 18 L102 54 M102 18 L18 54 M26 36 L94 36 M60 10 L60 62" stroke="#fb923c" stroke-width="3" stroke-linecap="round"/>
    <path d="M22 20 L98 52 M98 20 L22 52" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>`,

  tiger_stance: () => `
    <path d="M24 54 C32 22 50 14 60 14 C70 14 88 22 96 54" stroke="#f59e0b" stroke-width="3" fill="none"/>
    <path d="M36 22 L48 54 M60 14 L60 58 M84 22 L72 54" stroke="#fef08a" stroke-width="3.2" stroke-linecap="round"/>`,

  fireball: () => `
    <circle cx="62" cy="36" r="22" fill="#dc2626" opacity="0.45"/>
    <path d="M62 10 C72 20 84 28 80 44 C76 58 48 60 42 46 C36 32 46 22 52 16 C52 24 58 26 62 10 Z" fill="#f97316" stroke="#fef08a" stroke-width="1.8"/>
    <circle cx="60" cy="40" r="8" fill="#fef08a"/>`,

  lightning_twin: () => `
    <path d="M44 8 L30 34 H46 L36 64 L62 30 H45 Z" fill="#facc15" stroke="#fff" stroke-width="1.4"/>
    <path d="M78 8 L64 34 H80 L70 64 L96 30 H79 Z" fill="#fde047" stroke="#fff" stroke-width="1.4"/>`,

  frost_lance: () => `
    <path d="M18 58 L98 14 L82 42 L58 46 Z" fill="#38bdf8" opacity="0.5" stroke="#e0f2fe" stroke-width="2"/>
    <path d="M22 56 L96 16" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M52 24 L56 14 L64 22 M72 48 L82 54 L76 62" stroke="#7dd3fc" stroke-width="1.8" fill="none"/>`,

  cryo_barrier: () => `
    <polygon points="60,8 88,22 88,50 60,64 32,50 32,22" fill="#0284c7" opacity="0.32" stroke="#7dd3fc" stroke-width="2.2"/>
    <path d="M60 16 V56 M40 26 L80 46 M80 26 L40 46" stroke="#e0f2fe" stroke-width="1.8"/>`,

  volt_chain: () => `
    <path d="M10 38 L34 22 L46 46 L68 18 L82 46 L110 26" stroke="#facc15" stroke-width="4" fill="none" stroke-linejoin="round"/>
    <path d="M10 38 L34 22 L46 46 L68 18 L82 46 L110 26" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round"/>`,

  inferno_wave: () => `
    <path d="M10 60 Q28 18 46 46 Q62 10 78 44 Q94 20 110 60 Z" fill="#ef4444" opacity="0.55" stroke="#fde047" stroke-width="2"/>
    <path d="M22 62 Q44 32 60 50 Q78 28 98 62 Z" fill="#f97316" opacity="0.75"/>`,

  thermal_detonation: () => `
    <circle cx="60" cy="36" r="26" fill="#dc2626" opacity="0.35" stroke="#fb923c" stroke-width="2" stroke-dasharray="6 3"/>
    <circle cx="60" cy="36" r="14" fill="#f97316" stroke="#fef08a" stroke-width="2"/>
    <circle cx="60" cy="36" r="6" fill="#fff"/>`,

  frost_nova: () => `
    <circle cx="60" cy="36" r="24" fill="#38bdf8" opacity="0.22" stroke="#7dd3fc" stroke-width="2"/>
    <path d="M60 8 V64 M32 36 H88 M40 16 L80 56 M80 16 L40 56" stroke="#e0f2fe" stroke-width="2.2" stroke-linecap="round"/>`,

  thunder_break: () => `
    <path d="M64 4 L40 36 H60 L48 68 L84 30 H62 Z" fill="#facc15" stroke="#fff" stroke-width="1.8"/>
    <ellipse cx="60" cy="60" rx="34" ry="8" fill="none" stroke="#c084fc" stroke-width="2"/>`,

  mana_surge: () => `
    <path d="M60 8 L78 36 L60 64 L42 36 Z" fill="#38bdf8" opacity="0.4" stroke="#c084fc" stroke-width="2.2"/>
    <path d="M60 18 L70 36 L60 54 L50 36 Z" fill="#e0f2fe"/>
    <circle cx="30" cy="24" r="3" fill="#7dd3fc"/><circle cx="92" cy="48" r="3" fill="#e879f9"/>`,

  prism_barrage: () => `
    <polygon points="60,12 84,56 36,56" fill="#1e1b4b" stroke="#fff" stroke-width="2"/>
    <line x1="12" y1="36" x2="48" y2="36" stroke="#fff" stroke-width="2.6"/>
    <line x1="72" y1="32" x2="110" y2="18" stroke="#ef4444" stroke-width="3"/>
    <line x1="74" y1="38" x2="110" y2="38" stroke="#38bdf8" stroke-width="3"/>
    <line x1="72" y1="44" x2="110" y2="58" stroke="#facc15" stroke-width="3"/>`,

  arcane_flow: () => `
    <circle cx="60" cy="36" r="24" fill="none" stroke="#c084fc" stroke-width="2.4" stroke-dasharray="8 4"/>
    <circle cx="60" cy="36" r="14" fill="none" stroke="#38bdf8" stroke-width="2"/>
    <path d="M60 18 L64 32 L78 36 L64 40 L60 54 L56 40 L42 36 L56 32 Z" fill="#fae8ff"/>`,

  astral_meteor: () => `
    <path d="M18 12 L74 44" stroke="#c084fc" stroke-width="16" stroke-linecap="round" opacity="0.35"/>
    <path d="M24 14 L74 44" stroke="#f43f5e" stroke-width="7" stroke-linecap="round"/>
    <circle cx="78" cy="46" r="14" fill="#f97316" stroke="#fef08a" stroke-width="2.4"/>
    <circle cx="76" cy="44" r="6" fill="#fff"/>`,

  iron_fortress: () => `
    <path d="M24 62 V24 H36 V32 H48 V20 H72 V32 H84 V24 H96 V62 Z" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
    <path d="M52 62 V42 A8 8 0 0 1 68 42 V62" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>`,

  counter_guard: () => `
    <path d="M46 14 L74 22 V38 C74 50 62 58 46 62 C30 58 20 50 20 38 V22 Z" fill="#1e293b" stroke="#38bdf8" stroke-width="2.2"/>
    <path d="M64 44 L102 18 M92 16 L104 17 L100 29" stroke="#fde047" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,

  runic_thorns: () => `
    <path d="M18 60 L34 22 L48 48 L60 12 L72 48 L86 22 L102 60 Z" fill="#f59e0b" opacity="0.35" stroke="#fde047" stroke-width="2" stroke-linejoin="round"/>`,

  shield_slam: () => `
    <path d="M50 12 L82 22 V40 C82 54 68 62 50 66 C34 62 24 54 24 40 V22 Z" fill="#0f172a" stroke="#f59e0b" stroke-width="2.5"/>
    <path d="M84 18 L108 10 M88 36 L112 36 M84 54 L108 62" stroke="#f97316" stroke-width="3" stroke-linecap="round"/>`,

  eternal_bastion: () => `
    <circle cx="60" cy="36" r="27" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5 3"/>
    <path d="M60 12 L84 21 V38 C84 50 73 59 60 63 C47 59 36 50 36 38 V21 Z" fill="#f59e0b" opacity="0.28" stroke="#fef08a" stroke-width="2.4"/>`,

  titan_plate: () => `
    <path d="M36 16 L60 10 L84 16 L90 42 L74 60 H46 L30 42 Z" fill="#334155" stroke="#fbbf24" stroke-width="2.2"/>
    <circle cx="60" cy="36" r="8" fill="#38bdf8" stroke="#fef08a" stroke-width="2"/>`,

  steel_avalanche: () => `
    <polygon points="22,60 44,24 64,60" fill="#475569" stroke="#cbd5e1" stroke-width="2"/>
    <polygon points="48,60 72,16 98,60" fill="#334155" stroke="#f59e0b" stroke-width="2.2"/>
    <path d="M16 54 H104" stroke="#fde047" stroke-width="2.5"/>`,

  aegis_judgment: () => `
    <rect x="56" y="30" width="8" height="34" rx="2" fill="#92400e" stroke="#fde047" stroke-width="1.5"/>
    <rect x="34" y="14" width="52" height="22" rx="4" fill="#1e293b" stroke="#facc15" stroke-width="2.4"/>
    <path d="M20 26 L32 22 M88 22 L100 26 M60 4 L60 12" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/>`,

  guard_breaker: () => `
    <path d="M36 16 L58 10 V62 L36 52 Z" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
    <path d="M64 10 L84 16 V52 L64 62 Z" fill="#334155" stroke="#94a3b8" stroke-width="2"/>
    <path d="M58 10 L52 34 L68 40 L56 64" stroke="#facc15" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,

  tactical_feint: () => `
    <circle cx="60" cy="36" r="22" fill="none" stroke="#f43f5e" stroke-width="2"/>
    <circle cx="60" cy="36" r="10" fill="none" stroke="#fda4af" stroke-width="2"/>
    <line x1="60" y1="8" x2="60" y2="64" stroke="#f43f5e" stroke-width="2"/>
    <line x1="32" y1="36" x2="88" y2="36" stroke="#f43f5e" stroke-width="2"/>`,

  elixir: () => `
    <path d="M52 12 H68 M55 12 V22 L40 46 A12 12 0 0 0 50 62 H70 A12 12 0 0 0 80 46 L65 22 V12" fill="#14532d" opacity="0.45" stroke="#86efac" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M44 44 H76 L78 49 A9 9 0 0 1 70 60 H50 A9 9 0 0 1 42 49 Z" fill="#4ade80" opacity="0.75"/>
    <path d="M60 32 V44 M54 38 H66" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>`,

  purify_light: () => `
    <circle cx="60" cy="36" r="24" fill="#4ade80" opacity="0.22"/>
    <path d="M60 8 L66 30 L88 36 L66 42 L60 64 L54 42 L32 36 L54 30 Z" fill="#dcfce7" stroke="#4ade80" stroke-width="1.8"/>`,

  abyssal_pact: () => `
    <circle cx="60" cy="36" r="25" fill="#4c0519" opacity="0.55" stroke="#f43f5e" stroke-width="2"/>
    <polygon points="60,12 80,50 40,50" fill="none" stroke="#c084fc" stroke-width="2"/>
    <polygon points="60,60 80,22 40,22" fill="none" stroke="#f43f5e" stroke-width="2"/>
    <circle cx="60" cy="36" r="5" fill="#fde047"/>`,

  overdrive: () => `
    <circle cx="60" cy="36" r="24" fill="none" stroke="#facc15" stroke-width="2.4"/>
    <path d="M60 6 L66 28 L90 22 L72 38 L88 58 L64 46 L56 66 L52 44 L28 50 L46 34 L34 14 L54 26 Z" fill="#f59e0b" opacity="0.5" stroke="#fef08a" stroke-width="1.6"/>`,

  execution: () => `
    <path d="M30 58 L92 10 L96 18 L40 64 Z" fill="#cbd5e1" stroke="#f43f5e" stroke-width="2"/>
    <path d="M32 14 L88 58" stroke="#facc15" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="60" cy="36" r="18" fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"/>`,

  eclipse_blade: () => `
    <circle cx="60" cy="36" r="22" fill="#090612" stroke="#f43f5e" stroke-width="3"/>
    <path d="M18 58 L104 12" stroke="#c084fc" stroke-width="5" stroke-linecap="round"/>
    <path d="M18 58 L104 12" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,

  absolute_zero: () => `
    <polygon points="60,6 92,36 60,66 28,36" fill="#0284c7" opacity="0.4" stroke="#e0f2fe" stroke-width="2.2"/>
    <polygon points="60,16 78,36 60,56 42,36" fill="#7dd3fc" opacity="0.55" stroke="#fff" stroke-width="1.6"/>
    <circle cx="60" cy="36" r="5" fill="#fff"/>`,
};

export function cardArtSvg(artId, elColor = '#38bdf8') {
  const builder = CARD_ART_BUILDERS[artId] || CARD_ART_BUILDERS.slash_basic;
  return `<svg class="card-art-svg" viewBox="0 0 120 72" fill="none" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="g-${artId}" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stop-color="${elColor}" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#050814" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="120" height="72" fill="url(#g-${artId})"/>
    ${builder(elColor)}
  </svg>`;
}
