// Tempo de jogo: mede por diferença de relógio, nunca contando disparos de timer.
// Puro: o relógio entra por parâmetro (no jogo, performance.now). Quem liga e grava é src/ui/tempo.js.

/** Salto maior que isto entre duas marcas é computador suspenso ou travado, não jogo. */
export const SALTO_MAX = 5000;
/** Sem mouse nem teclado por este tempo, a pessoa saiu de perto. Folgado, porque pensar também é jogar. */
export const OCIOSO_MS = 5 * 60000;

export function criarRelogio(agora) {
  let ultima = null; // null = parado
  return {
    /** Devolve os ms jogados desde a última marca e diz se o relógio segue correndo. */
    marcar(correndo) {
      const t = agora();
      const passou = ultima === null ? 0 : t - ultima;
      ultima = correndo ? t : null;
      return passou > 0 && passou <= SALTO_MAX ? passou : 0;
    },
  };
}

const dois = (n) => String(n).padStart(2, '0');

/** 'menos de 1 min', '23 min', '1 h 05 min' */
export function duracao(ms) {
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'menos de 1 min';
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${dois(min % 60)} min`;
}

/** '32:07', '1:05:09' */
export function cronometro(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${dois(m)}:${dois(s % 60)}` : `${m}:${dois(s % 60)}`;
}

/** Soma um trecho jogado ao total, ao herói e à descida atual, se ela ainda for a desta seed (outra aba pode ter aberto outra). */
export function somar(tempo, heroi, ms, seed) {
  return {
    ...tempo,
    total: tempo.total + ms,
    herois: { ...tempo.herois, [heroi]: (tempo.herois[heroi] || 0) + ms },
    atual: tempo.atual?.seed === seed ? { ...tempo.atual, ms: tempo.atual.ms + ms } : tempo.atual,
  };
}

/** Fecha a descida atual. Só vitória medida do começo ao fim vale recorde. */
export function fechar(tempo, heroi, venceu) {
  const { ms, completo } = tempo.atual || { ms: 0, completo: false };
  const anterior = tempo.recordes[heroi] || null;
  const recorde = Boolean(venceu && completo && (!anterior || ms < anterior));
  return {
    tempo: { ...tempo, atual: null, recordes: recorde ? { ...tempo.recordes, [heroi]: ms } : tempo.recordes },
    resultado: { ms, completo, recorde, anterior },
  };
}
