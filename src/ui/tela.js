// Grade de pixels da interface.
// 1 unidade (var --u no CSS) = 1 pixel da arte. A tela de referência tem 640 × 360 unidades.

export const BASE_W = 640;
export const BASE_H = 360;
let unidade = 2;

function ajustar() {
  const dpr = window.devicePixelRatio || 1;
  const bruto = Math.min((window.innerWidth * dpr) / BASE_W, (window.innerHeight * dpr) / BASE_H);
  // Pixels inteiros na tela (com meio passo) mantêm a arte nítida; abaixo de 2 vale caber na janela.
  const passos = bruto >= 2 ? Math.floor(bruto * 2) / 2 : Math.max(0.8, bruto);
  unidade = passos / dpr;
  document.documentElement.style.fontSize = `${unidade * 8}px`;
}

ajustar();
window.addEventListener('resize', ajustar);

/** Tamanho atual de 1 unidade em px do CSS. */
export const u = () => unidade;

/** Mostra a imagem com 1 pixel de arte por unidade, qualquer que seja a escala. */
export function pixelar(img) {
  const aplicar = () => {
    if (img.naturalWidth) img.style.width = `calc(var(--u) * ${img.naturalWidth})`;
  };
  if (img.complete) aplicar();
  img.addEventListener('load', aplicar);
  return img;
}
