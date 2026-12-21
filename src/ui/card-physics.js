// Física 3D com Molas + Reflexo Holográfico/Foil estilo Balatro & simeydotme/pokemon-cards-css

const trackedCards = new Set();
let rafStarted = false;

function ensureLoop() {
  if (rafStarted) return;
  rafStarted = true;
  const tick = () => {
    for (const st of trackedCards) {
      if (!st.el.isConnected) {
        trackedCards.delete(st);
        continue;
      }
      // Integração por mola suave (stiffness + damping estilo Balatro)
      const k = 0.22;
      const damp = 0.72;
      st.vx = (st.vx + (st.tx - st.rx) * k) * damp;
      st.vy = (st.vy + (st.ty - st.ry) * k) * damp;
      st.rx += st.vx;
      st.ry += st.vy;

      st.px += (st.tpx - st.px) * 0.26;
      st.py += (st.tpy - st.py) * 0.26;
      st.op += (st.top - st.op) * 0.22;

      st.el.style.setProperty('--rx', `${st.rx.toFixed(2)}deg`);
      st.el.style.setProperty('--ry', `${st.ry.toFixed(2)}deg`);
      st.el.style.setProperty('--pointer-x', `${st.px.toFixed(1)}%`);
      st.el.style.setProperty('--pointer-y', `${st.py.toFixed(1)}%`);
      st.el.style.setProperty('--card-glare', st.op.toFixed(3));
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * Anexa inclinação 3D com mola, reflexo especular e brilho holográfico a qualquer elemento .card.
 */
export function attachCardPhysics(cardEl, { inHand = false } = {}) {
  const st = {
    el: cardEl,
    rx: 0,
    ry: 0,
    tx: 0,
    ty: 0,
    vx: 0,
    vy: 0,
    px: 50,
    py: 50,
    tpx: 50,
    tpy: 50,
    op: 0,
    top: 0,
  };
  trackedCards.add(st);
  ensureLoop();

  cardEl.addEventListener('pointermove', (e) => {
    const rect = cardEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    // Inclinação 3D tátil (-16deg..+16deg)
    st.ty = (x - 0.5) * 28;
    st.tx = -(y - 0.5) * 24;
    st.tpx = x * 100;
    st.tpy = y * 100;
    st.top = 1;
  });

  cardEl.addEventListener('pointerenter', () => {
    st.top = 1;
    if (inHand) applyHandSpread(cardEl);
  });

  cardEl.addEventListener('pointerleave', () => {
    st.tx = 0;
    st.ty = 0;
    st.tpx = 50;
    st.tpy = 50;
    st.top = 0;
    if (inHand) clearHandSpread(cardEl.parentElement);
  });
}

function applyHandSpread(hoveredCard) {
  const hand = hoveredCard?.parentElement;
  if (!hand) return;
  const cards = Array.from(hand.children);
  const idx = cards.indexOf(hoveredCard);
  if (idx === -1) return;
  cards.forEach((c, i) => {
    if (i === idx) {
      c.style.setProperty('--spread-x', '0px');
    } else {
      const dist = i - idx;
      const push = (dist > 0 ? 1 : -1) * Math.max(12, 34 - Math.abs(dist) * 6);
      c.style.setProperty('--spread-x', `${push}px`);
    }
  });
}

export function clearHandSpread(handEl) {
  if (!handEl) return;
  Array.from(handEl.children).forEach((c) => c.style.setProperty('--spread-x', '0px'));
}
