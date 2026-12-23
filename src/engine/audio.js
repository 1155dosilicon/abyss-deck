// Som do jogo: gravações CC0 em assets/som (autores em CREDITOS.md), tocadas pela Web Audio API.

const PASTA = 'assets/som/';
const vars = (nome, n, ext = 'ogg') => Array.from({ length: n }, (_, i) => `${nome}-${i + 1}.${ext}`);

const AMOSTRAS = {
  carta: vars('carta', 4),
  mesa: vars('mesa', 4),
  passa: ['passa.ogg'],
  embaralha: ['embaralha.ogg'],
  clique: vars('clique', 2),
  conta: vars('conta', 2),
  mult: vars('mult', 2),
  passo: vars('passo', 4),
  moeda: vars('moeda', 3),
  moedas: ['moedas.ogg'],
  grito: vars('grito', 2),
  rugido: ['rugido.ogg'],
  pocao: vars('pocao', 2),
  nega: ['nega.ogg'],
  bau: ['bau.ogg'],
  escudo: vars('escudo', 3),
  pancada: vars('pancada', 3),
  estilhaco: ['estilhaco.ogg'],
  baque: ['baque.ogg'],
  explosao: ['explosao.ogg'],
  gongo: ['gongo-1.ogg'],
  gongoGrave: ['gongo-2.ogg'],
  sino: ['sino.ogg'],
  espada: vars('espada', 4),
  arcano: vars('arcano', 3),
  cura: ['cura.ogg'],
  forca: ['forca.ogg'],
  fogo: vars('fogo', 3, 'wav'),
  gelo: vars('gelo', 3, 'wav'),
  raio: vars('raio', 3, 'wav'),
};

// Cada momento do jogo: [amostra, volume, atraso em segundos, duração máxima]
const MOMENTOS = {
  hover: [['passa', 0.16, 0, 0.16]],
  click: [['clique', 0.4]],
  error: [['nega', 0.5]],
  cardDraw: [['carta', 0.5]],
  cardSnap: [['mesa', 0.65]],
  shuffle: [['embaralha', 0.4, 0, 1.1]],
  mapStep: [['passo', 0.6], ['passo', 0.5, 0.26]],
  gold: [['moeda', 0.6]],
  chest: [['bau', 0.7], ['moedas', 0.5, 0.18]],
  potion: [['pocao', 0.6], ['cura', 0.35, 0.1]],
  slash: [['espada', 0.75]],
  fire: [['fogo', 0.8]],
  ice: [['gelo', 0.75]],
  lightning: [['raio', 0.75]],
  arcane: [['arcano', 0.7]],
  shield: [['escudo', 0.6]],
  heal: [['cura', 0.6]],
  buff: [['forca', 0.6]],
  break: [['baque', 1], ['estilhaco', 0.8, 0.04]],
  bossPhase2: [['rugido', 1], ['gongoGrave', 0.7, 0.1]],
  limit: [['gongo', 0.8]],
  ult: [['explosao', 1], ['raio', 0.5, 0.03, 0.9]],
  enemyHit: [['pancada', 0.8]],
  enemyDie: [['grito', 0.6, 0.05]],
  victory: [['sino', 0.6], ['moedas', 0.4, 0.35]],
  defeat: [['gongoGrave', 0.9]],
};

// Trecho que repete, em segundos (sem o silêncio das pontas)
const TEMAS = {
  mapa: { arquivo: 'musica-mapa.ogg', volume: 2, ini: 1.4, fim: 202.3 },
  luta: { arquivo: 'musica-luta.mp3', volume: 0.2, ini: 0.36, fim: 94.37 },
  chefe: { arquivo: 'musica-chefe.ogg', volume: 0.24 },
  final: { arquivo: 'musica-final.ogg', volume: 0.2 },
};

const ALVO = 0.16; // volume (RMS) do trecho mais forte depois de nivelado

/** Onde o som começa de verdade e quanto falta para ficar no mesmo volume dos outros. */
function medir(buffer) {
  const d = buffer.getChannelData(0);
  const janela = Math.floor(buffer.sampleRate / 20);
  let pico = 0;
  for (const v of d) pico = Math.max(pico, Math.abs(v));
  let ini = 0;
  while (ini < d.length && Math.abs(d[ini]) < pico * 0.05) ini++;
  let forte = 0;
  for (let i = 0; i < d.length; i += janela) {
    let s = 0;
    for (let j = i; j < Math.min(d.length, i + janela); j++) s += d[j] * d[j];
    forte = Math.max(forte, Math.sqrt(s / janela));
  }
  return { buffer, ini: Math.max(0, ini / buffer.sampleRate - 0.004), ganho: Math.min(10, ALVO / (forte || 1)) };
}

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicEnabled = true;
    this.amostras = {};
    this.ultima = {};
    this.temaAtual = null;
    this.faixa = null; // { nome, fonte, ganho, desde }
    this.posicao = {};
  }

  /** O navegador só libera som depois do primeiro toque do jogador. */
  iniciar() {
    if (this.ctx || !window.AudioContext) return;
    this.ctx = new AudioContext();
    this.saida = this.ctx.createGain();
    this.saida.gain.value = this.muted ? 0 : 0.7;
    const limite = this.ctx.createDynamicsCompressor();
    limite.threshold.value = -10;
    limite.ratio.value = 8;
    this.saida.connect(limite).connect(this.ctx.destination);
    for (const [nome, arquivos] of Object.entries(AMOSTRAS)) {
      this.amostras[nome] = [];
      arquivos.forEach((a) => this.carregar(a).then((b) => this.amostras[nome].push(medir(b))).catch((e) => console.warn(`Som ${a}: ${e.message}`)));
    }
    const acordar = () => {
      this.ctx.resume().then(() => {
        removeEventListener('pointerdown', acordar, true);
        removeEventListener('keydown', acordar, true);
        this.trocarFaixa();
      }).catch(() => {});
    };
    addEventListener('pointerdown', acordar, true);
    addEventListener('keydown', acordar, true);
    if (this.ctx.state === 'running') this.trocarFaixa();
  }

  async carregar(arquivo) {
    const r = await fetch(PASTA + arquivo);
    if (!r.ok) throw new Error(r.status);
    return this.ctx.decodeAudioData(await r.arrayBuffer());
  }

  setMuted(val) {
    this.muted = Boolean(val);
    if (this.ctx) this.saida.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.02);
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  setMusic(val) {
    this.musicEnabled = Boolean(val);
    this.trocarFaixa();
    return this.musicEnabled;
  }

  toggleMusic() {
    return this.setMusic(!this.musicEnabled);
  }

  /** Música da tela: 'mapa', 'luta', 'chefe' ou 'final'. */
  tema(nome) {
    this.temaAtual = nome;
    this.trocarFaixa();
  }

  async trocarFaixa() {
    if (this.ctx?.state !== 'running') return;
    const nome = this.musicEnabled ? this.temaAtual : null;
    if ((this.faixa?.nome ?? null) === nome) return;
    const agora = this.ctx.currentTime;
    if (this.faixa?.fonte) {
      const { nome: antiga, fonte, ganho, desde } = this.faixa;
      const t = TEMAS[antiga];
      const ini = t.ini || 0;
      this.posicao[antiga] = ini + ((agora - desde - ini) % ((t.fim || fonte.buffer.duration) - ini)); // volta de onde parou
      ganho.gain.setTargetAtTime(0, agora, 0.25);
      fonte.stop(agora + 1.5);
    }
    const faixa = nome ? { nome } : null;
    this.faixa = faixa;
    if (!faixa) return;
    const t = TEMAS[nome];
    try {
      const buffer = await this.carregar(t.arquivo);
      if (this.faixa !== faixa) return; // trocou de tela enquanto carregava
      const pos = nome === 'mapa' ? this.posicao[nome] || t.ini : t.ini || 0;
      faixa.fonte = this.ctx.createBufferSource();
      Object.assign(faixa.fonte, { buffer, loop: true, loopStart: t.ini || 0, loopEnd: t.fim || buffer.duration });
      faixa.ganho = this.ctx.createGain();
      faixa.ganho.gain.setValueAtTime(0, this.ctx.currentTime);
      faixa.ganho.gain.setTargetAtTime(t.volume, this.ctx.currentTime, 0.4);
      faixa.fonte.connect(faixa.ganho).connect(this.saida);
      faixa.fonte.start(0, pos);
      faixa.desde = this.ctx.currentTime - pos;
    } catch (e) {
      console.warn(`Música ${t.arquivo}: ${e.message}`);
      if (this.faixa === faixa) this.faixa = null;
    }
  }

  tocar(nome, volume, atraso = 0, dura = null, tom = 1) {
    const opcoes = this.amostras[nome];
    if (!opcoes?.length) return;
    const agora = this.ctx.currentTime + atraso;
    let i = Math.floor(Math.random() * opcoes.length);
    if (i === this.ultima[nome] && opcoes.length > 1) i = (i + 1) % opcoes.length; // nunca a mesma gravação seguida
    this.ultima[nome] = i;
    const { buffer, ini, ganho } = opcoes[i];
    const fonte = this.ctx.createBufferSource();
    fonte.buffer = buffer;
    fonte.playbackRate.value = tom * (0.96 + Math.random() * 0.08);
    const g = this.ctx.createGain();
    g.gain.value = volume * ganho;
    fonte.connect(g).connect(this.saida);
    fonte.start(agora, ini);
    if (dura) {
      g.gain.setTargetAtTime(0, agora + dura * 0.7, dura * 0.1);
      fonte.stop(agora + dura);
    }
  }

  // A conta do dano soa como fichas empilhando, cada vez mais agudas
  playChipTick(step = 0) {
    if (this.pronto()) this.tocar('conta', 0.45, 0, null, 1.06 ** Math.min(step, 10));
  }

  playMultHit(step = 0) {
    if (this.pronto()) this.tocar('mult', 0.6, 0, null, 1.07 ** Math.min(step, 10));
  }

  pronto() {
    return !this.muted && this.ctx?.state === 'running';
  }

  play(momento, combo = 0) {
    if (!this.pronto() || !MOMENTOS[momento]) return;
    for (const [nome, volume, atraso, dura] of MOMENTOS[momento]) this.tocar(nome, volume, atraso, dura, 1.03 ** Math.min(combo, 6));
  }
}

export const sound = new SoundEngine();
