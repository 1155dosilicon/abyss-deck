// Efeitos visuais estilo anime (Canvas VFX + números flutuantes + hitstop + cut-in de Limit Break + falas)

import { canvasFx } from './fx-canvas.js';

export function spawnFloatingText(anchorEl, text, cls = 'dmg', offsetY = 0) {
  if (!anchorEl) return;
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `float-text ${cls}`;
  el.textContent = text;
  const jitterX = (Math.random() - 0.5) * 48;
  el.style.left = `${rect.left + rect.width / 2 + jitterX}px`;
  el.style.top = `${rect.top + rect.height * 0.34 + offsetY}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1020);
}

export function spawnElementFx(anchorEl, fxType = 'slash') {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height * 0.45;
  canvasFx.spawnImpact(cx, cy, fxType);
}

export function triggerShake(heavy = false) {
  const arena = document.getElementById('battle-screen');
  if (!arena) return;
  const cls = heavy ? 'shake-heavy' : 'shake-light';
  arena.classList.remove('shake-light', 'shake-heavy');
  void arena.offsetWidth;
  arena.classList.add(cls);
  setTimeout(() => arena.classList.remove(cls), heavy ? 420 : 240);
}

export function triggerScreenFlash(color = 'rgba(255,255,255,0.22)') {
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const flash = document.createElement('div');
  flash.className = 'fx-screen-flash';
  flash.style.background = color;
  layer.appendChild(flash);
  setTimeout(() => flash.remove(), 220);
}

export function spawnSpeechBubble(anchorEl, text, tone = 'normal') {
  if (!anchorEl || !text) return;
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `speech-bubble tone-${tone}`;
  el.textContent = text;
  el.style.left = `${Math.min(window.innerWidth - 130, Math.max(130, rect.left + rect.width / 2))}px`;
  el.style.top = `${Math.max(76, rect.top - 10)}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

export function triggerBreakBanner(enemyName) {
  const banner = document.getElementById('break-banner');
  if (!banner) return;
  banner.innerHTML = `<div class="break-text">BREAK!!</div><div class="break-sub">${enemyName} atordoado • +50% Dano</div>`;
  banner.classList.remove('show');
  void banner.offsetWidth;
  banner.classList.add('show');
  triggerScreenFlash('rgba(250, 204, 21, 0.25)');
  setTimeout(() => banner.classList.remove('show'), 1200);
}

export function triggerBossPhaseBanner(enemyName, title) {
  const banner = document.getElementById('break-banner');
  if (!banner) return;
  banner.innerHTML = `<div class="break-text phase2">${title}</div><div class="break-sub">${enemyName} entrou em FASE 2!</div>`;
  banner.classList.remove('show');
  void banner.offsetWidth;
  banner.classList.add('show');
  triggerScreenFlash('rgba(244, 63, 94, 0.28)');
  setTimeout(() => banner.classList.remove('show'), 1550);
}

export function triggerLimitCutIn(hero) {
  const overlay = document.getElementById('limit-cutin');
  if (!overlay) return;
  overlay.style.setProperty('--cutin-accent', hero.accent || '#f43f5e');
  overlay.innerHTML = `
    <div class="cutin-speedlines"></div>
    <div class="cutin-strip">
      <img class="cutin-portrait" src="${hero.sprite}" alt="${hero.name}" onerror="this.style.display='none'" />
      <div class="cutin-copy">
        <span class="cutin-kicker">LIMIT BREAK</span>
        <strong class="cutin-title">${hero.limitName}</strong>
      </div>
    </div>
  `;
  overlay.classList.remove('show');
  void overlay.offsetWidth;
  overlay.classList.add('show');
  setTimeout(() => overlay.classList.remove('show'), 1350);
}
