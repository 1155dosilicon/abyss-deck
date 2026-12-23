// Ícones em pixel. Cada letra é uma cor da paleta; "#" usa a cor do texto e "." é vazio.

export const CORES = {
  k: '#0d0b14', S: '#4d4658', s: '#aaa19f', w: '#f4ead0', R: '#5a1a20', r: '#d0463a', o: '#ec7f5a', Y: '#a5622e', y: '#f5cf6a',
  n: '#6b3a20', G: '#3b6b3f', g: '#c0cc74', B: '#20406b', b: '#62aecb', c: '#b4e2e2', P: '#54296a', p: '#cf7fae',
};

const DESENHOS = {
  slash: '.........ww/........wsw/.......wsw./......wsw../.....wsw.../....wsw..../.y.wsw...../..yyw....../..Yyy....../.nY..y...../nn.........',
  fire: '.....r...../....rr...../....rrr..../..r.ryr.r../..rrryrrr../.rrryyyrr../.rryyyyyrr./.rryywyyrr./.rryywwyrr./..rryywyr../...rrrrr...',
  ice: '.....b...../...b.c.b.../....bcb..../.b...c...b./..b.bcb.b../bcccccccccb/..b.bcb.b../.b...c...b./....bcb..../...b.c.b.../.....b.....',
  lightning: '......yyy../.....yyy.../....yyy..../...yyy...../..yyyyyyy../....yyyy.../....yyy..../...yyy...../...yy....../..yy......./..y........',
  arcane: '.....p...../.....p...../....pwp..../....pwp..../..ppwwwpp../ppwwwwwwwpp/..ppwwwpp../....pwp..../....pwp..../.....p...../.....p.....',
  support: '.....s...../....sss..../...ssSss.../..ssSSSss../.ssSSSSSss./..ssSSSss../...ssSss.../....sss..../.....s.....',
  menu: '###########/###########/.........../.........../###########/###########/.........../.........../###########/###########',
  gold: '...YYYY..../..YyyyyY.../.YyywwyyY../.YywYYyyY../.YywYYyyY../.YyyYYyyY../.YyyYYyyY../.YyyyyyyY../..YyyyyY.../...YYYY....',
  deck: '..ssssssss./..s......s./ssssssss.s./swwwwwws.s./swrrrrws.s./swrwwrws.s./swrwwrws.s./swrrrrws.s./swwwwwwsss./ssssssss...',
  draw: 'ssssssss.../sBBBBBBs.../sBbBBbBs.../sBBbbBBs..#/sBBbbBBs..#/sBbBBbBs###/sBBBBBBs.#./ssssssss...',
  discard: '...ssssssss/...sRRRRRRs/...sRrRRrRs/#..sRRrrRRs/#..sRRrrRRs/###sRrRRrRs/.#.sRRRRRRs/...ssssssss',
  exhaust: '..S..S...../.S..S......./..S..S...../.ssssssss../.sPPPPPPs../.sPpPPpPs../.sPPppPPs../.sPpPPpPs../.ssssssss..',
  shield: 'bbbbbbbbbbb/bccccBBBBBb/bccccBBBBBb/bccccBBBBBb/bccccBBBBBb/bccccBBBBBb/.bcccBBBBb./.bcccBBBBb./..bccBBBb../...bcBBb.../....bbb....',
  heart: '..rr...rr../.rorr.rrrr./rowrrrrrrrr/rorrrrrrrrr/rrrrrrrrrrr/.rrrrrrrrr./..rrrrrrr../...rrrrr.../....rrr..../.....r.....',
  mana: '.....b...../....bcb..../....bcb..../...bccBb.../..bccbBBb../.bccbbBBBb./.bcbbBBBBb./.bbbBBBBBb./..bBBBBBb../...bbbbb...',
  limit: '.....y...../.....y...../....yyy..../yyyyywyyyyy/.yyywwwyyy./..yywwwyy../..yyyyyyy../..yyyYyyy../.yyY...Yyy./.yY.....Yy.',
  crown: 'y....y....y/yy..yyy..yy/yyy.ywy.yyy/yyyyywyyyyy/yyryyyyyryy/yyyyyryyyyy/YYYYYYYYYYY/YyyyyyyyyyY/YYYYYYYYYYY',
  skull: '..wwwwwww../.wwwwwwwww./wwwwwwwwwww/wkkkwwwkkkw/wkkkwwwkkkw/wwkwwkwwkww/.wwwwkwwww./..wwwwwww../..wswswsw../..wswswsw..',
  camp: '.....r...../....rr...../....ryr..../...ryyrr.../...ryyyr.../..rrywyrr../..rywwyyr../...ryyyr.../nnn.rrr.nnn/..nnnnnnn../nnn.....nnn',
  shop: '....YY...../...Y..Y..../....YY...../...nnnn..../..nyyyyn.../.nyyYYyyn../.nyyYyyyn../.nyyyYyyn../.nyyYYyyn../..nyyyyn.../...nnnn....',
  question: '...ppppp.../..pp...pp../..p.....p../........p../......ppp../.....pp..../.....p...../.........../.....p...../.....p.....',
  treasure: '.nnnnnnnnn./nYYYYYYYYYn/nYnYYYYYnYn/nYnYYYYYnYn/yyyyywyyyyy/nnnnywynnnn/nYnYYyYYnYn/nYnYYYYYnYn/nYnYYYYYnYn/nnnnnnnnnnn',
  elite: 's.........s/ss.......ss/sSs.....sSs/sSSs...sSSs/.sSSrrrSSs./..rrrrrrr../..rkkrkkr../..rkyrykr../..rrrrrrr../...rRRRr.../....rrr....',
  combat: 'ws.......sw/wws.....sww/.wws...sww./..wws.sww../...wwsww.../....www..../...swwws.../yysw...wsyy/.yY.....Yy./n.Yy...yY.n/nn.......nn',
  posture: '...y.../..yyy../.yywyy./yywwwyy/.yywyy./..yyy../...y...',
  posture_off: '...S.../..S.S../.S...S./S.....S/.S...S./..S.S../...S...',
  fury: 'r....r....r/rr..rrr..rr/.rrrr.rrrr./..rr...rr../.........../o....o....o/oo..ooo..oo/.oooo.oooo./..oo...oo..',
  warn: '.....r...../....rrr..../....rwr..../...rrwrr.../...rrwrr.../..rrrwrrr../..rrrrrrr../.rrrrwrrrr./.rrrrrrrrr./rrrrrrrrrrr',
  anvil: 'sssssssss../sssssssssss/.sssssssss./...sssss.../....SSS..../....SSS..../....SSS..../...SSSSS.../..SSSSSSS..',
  eclipse: '...ooooo.../..okkkkko../.okkkkkkko./okkkkkkkkko/okkkkkkkkko/okkkkkkkkko/okkkkkkkkko/.okkkkkkko./..okkkkko../...ooooo...',
  fountain: '....b.b..../...b...b.../.....c...../..b..c..b../.....c...../...ccccc.../.sssssssss./..sSSSSSs../....sSs..../....sSs..../...sssss...',
  log: 'wwwwwwww.../wSSSSwww.../wwwwwwww.../wSSSSSSw.../wwwwwwww.../wSSSSSww.../wwwwwwww.../wSSSwwww.../wwwwwwww...',
  purge: '...sssss.../.sssssssss./.........../..sssssss../..sSsSsSs../..sSsSsSs../..sSsSsSs../..sSsSsSs../..sssssss..',
  map: 'wwwww.wwww./wGwwwwwwrw./wwGwwwwrwr./wwGwwGwwrw./wwwGGwGwww./wwwwwwwGww./wwwwwwwwGw./wwwww.wwww.',
  arcane_star: '..p../.pwp./pwwwp/.pwp./..p..',
  heal: '....ggg..../....ggg..../....ggg..../ggggggggggg/ggggggggggg/ggggggggggg/....ggg..../....ggg..../....ggg....',
  strength: '.....r...../....rrr..../...rrrrr.../..rrrrrrr../.rrrrrrrrr./....rrr..../....rrr..../....rrr..../....rrr....',
  weak: '....sss..../....sss..../....sss..../....sss..../.sssssssss./..sssssss../...sssss.../....sss..../.....s.....',
  vulnerable: 'bbbb..bbbbb/bBBb..bBBBb/bBBBb..bBBb/bBBb..bBBBb/bBBBb..bBBb/.bBb..bBBb./.bBBb..bBb./..bb..bBb../...bb..b...',
  burn: '....r....../...rr....../...ryr...../..rryrr..../.rryyyrr.../.ryywyyr.../.ryywwyr.../..ryyyr..../...rrr.....',
  bleed: '.....r...../....rrr..../....rrr..../...rrrrr.../..rorrrrr../..rorrrrr../..rrrrrrr../...rrrrr.../....rrr....',
  plated: '.sssssssss./.swwsSSSSs./.swwsSSSSs./.sssssssss./.sSSSSswws./.sSSSSswws./..sssssss../...sSSSs.../....sss....',
  thorns: '.....g...../.g...g...g./.gg..g..gg./..gg.g.gg../...ggggg.../ggggGGGgggg/...ggggg.../..gg.g.gg../.gg..g..gg./.g...g...g./.....g.....',
  fortify: 's.s.s.s.s../sssssssss../.sSSSSSs.../.sSsSsSs.../.sSSSSSs.../.sSskSSs.../.sSkkkSs.../sssssssss..',
  comboMaster: 'o...o...o../o...o...o../.o...o...o./.o...o...o./.oo..oo..oo/..o...o...o/..oo..oo..o/...oo..oo..',
  arcaneFlow: '..ppppp..../.p.....p.../p..ppp..p../p.p...p.p../p.p.w.p.p../p.p..pp.p../p..p....p../.p.....p.../..ppppp....',
  seta: '....#..../....##.../########./#########/########./....##.../....#....',
  check: '.........g/........gg/.......gg./g.....gg../gg...gg.../.gg.gg..../..ggg...../...g......',
  // Relíquias
  relic_crimson: '....yyyy..../...yrrrry.../..yrrrrrry../..yrwrrwry../..yrrwwrry../..yrrwwrry../..yrwrrwry../...yrrrry.../....yyyy..../....R..R..../...RR..RR.../...R....R...',
  relic_astral: '...yyyyyy.../..ybbbbbby../.ybcwbbbbby./.ybwwbbbbby./.ybbbbbbbBy./.ybbbbbbBBy./.ybbbbbBBBy./..ybbBBBBy../...yyyyyy.../.....YY...../.....YY...../.....YY.....',
  relic_iron: '.sss....sss./sswss..sssss/swsssssssSSs/ssssyyyyssSs/ssssywyyssSs/.sssyyyysSs./..sssssssS../...ssssSS.../....ssSS..../.....sS.....',
  relic_gold: '...wwwwwww../..wyyyyyyyw./..wywyyyyYw./..wyyyyyyYw./..wyyyyyyYw./..wyyyyyYYw./...wyyyYYw../...wyyyYw.../....wyyYw.../....wyYw..../.....ww.....',
  relic_whetstone: '........ss../......sswws./....sswwwsSs/..sswwwssSS./sswwwssSSS../swwssSSSS.../ssssSSS...../.SSSS......./..S.........',
  relic_anvil: '.yyyyyyyyy../yssssssssssy/.ysssssssyy./...yssssy.../....ySSy..../....ySSy..../...ySSSSy.../..yyyyyyyy..',
  relic_phoenix: '.........rr./.......rroo./.....rrooy../....rooyyr../...rooywyr../..rooywyr.../..royyyr..../.rroyrr...../.r.rr......./.n........../n...........',
  relic_gauntlet: '..ss.ss.ss../..sS.sS.sSss/..sS.sS.sSsS/..sSssSssSsS/s.sssssssssS/sssssssssssS/.sssyyyyssS./..sssssssS../...sssssS.../..yyyyyyyy../..yYYYYYYy..',
  relic_capacitor: '....ssss..../....sSSs..../..ssssssss../..sBBByyBs../..sBByyBBs../..sByyyyBs../..sBByyBBs../..sByyBBBs../..sByBBBBs../..ssssssss../....sSSs....',
  relic_sun: '.....y....../.y...y...y../..y.yyy.y.../...yyyyy..../..yywwwyy.../yyyywwwyyyy./..yywwwyy.../...yyyyy..../..y.yyy.y.../.y...y...y../.....y......',
  relic_horn: '..........ww/.........wws/........wss./.......wsss./......rsss../....rrrss.../...rrRRr..../..rrRRr...../.yyyRr....../.yYyy......./..yy........',
  relic_fang: '.wwwwwwwww../wwwwwwwwwww./.wwwwwwwwss./..wwwwwwss../..wwwwwsss../...wwwwss.../...wwwss..../....wrss..../....rrs...../.....r....../.....r......',
  relic_mirror: '...yyyyyy.../..yPPPPPwy../.yPPPPPwwPy./.yPPPPwwPPy./.yPPPwwPPPy./.yPPwwPPPPy./.yPwwPPPPPy./..ywPPPPPy../...yyyyyy.../.....yy...../....yyyy....',
  relic_chronos: '.nnnnnnnnnn./..ycccccy.../..yyyyyyy.../...yyyyy..../....yyy...../.....y....../....cyc...../...ccycc..../..cyyyyyc.../..yyyyyyy.../.nnnnnnnnnn.',
  relic_crown: 'b....r....b./yy..yyy..yy./yyyyywyyyyy./yywyyyyywyy./yyyyyryyyyy./YYYYYYYYYYY./YywywywywyY./YYYYYYYYYYY.',
  relic_ampulheta: 'nnnnnnnnn.../.cyyyyyc..../.cyyyyyc..../..cyyyk...../...cykc...../....y......./...c.yc..../..c.yy.c..../.cyyyyyc..../nnnnnnnnn...',
  relic_amuleto: '.y.......y../..y.....y.../...y...y..../....y.y...../.....y....../....rrr...../...rorrr..../..rorrrrr.../..rrrrrRr.../...rrrRr..../....rrr.....',
  relic_lanterna: '....yyy...../...y...y..../..YYYYYYY.../..Y.ror.Y.../..Yrroyr.Y../..YroywoY.../..YroywoY.../..Y.royoY.../..YYYYYYY.../..YYYYYYY...',
  relic_escama: '.....r....../....rrr...../...roorr..../..rooorrr.../.rooorrrRr../.roorrrrRr../.rrrrrrRRr../..rrrrRRr.../...rrRRr..../....rrr...../.....r......',
  relic_olho: '...pppppp.../.ppwwwwwwpp./pwwwPPPPwwwp/pwwPPkkPPwwp/pwwPkkykPwwp/pwwPPkkPPwwp/pwwwPPPPwwwp/.ppwwwwwwpp./...pppppp...',
};

const frasco = (cor, luz) => `....nnn..../....nnn..../...s...s.../...s...s.../..s.....s../.s.......s./s${cor.repeat(9)}s/s${cor}${luz}${cor.repeat(7)}s/s${cor}${luz}${cor.repeat(7)}s/.s${cor.repeat(7)}s./..sssssss..`;
Object.assign(DESENHOS, {
  potion_ruby: frasco('r', 'o'), potion_ether: frasco('b', 'c'), potion_break: frasco('y', 'w'),
  potion_iron: frasco('s', 'w'), potion_fury: frasco('o', 'y'), potion_astral: frasco('p', 'w'),
});

const cache = new Map();

export function uiIcon(nome, cls = '') {
  if (!cache.has(nome)) {
    const linhas = (DESENHOS[nome] || DESENHOS.support).split('/');
    const w = Math.max(...linhas.map((l) => l.length));
    const h = linhas.length;
    const caminhos = {};
    linhas.forEach((l, y) => {
      for (let x = 0; x < l.length; x++) {
        const ch = l[x];
        if (ch === '.') continue;
        let n = 1;
        while (l[x + n] === ch) n++;
        caminhos[ch] = `${caminhos[ch] || ''}M${x} ${y}h${n}v1h-${n}z`;
        x += n - 1;
      }
    });
    const corpo = Object.entries(caminhos).map(([ch, d]) => `<path fill="${CORES[ch] || 'currentColor'}" d="${d}"/>`).join('');
    cache.set(nome, { w, h, corpo });
  }
  const { w, h, corpo } = cache.get(nome);
  return `<svg class="ico ${cls}" style="--iw:${w};--ih:${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" aria-hidden="true">${corpo}</svg>`;
}

export const TEM_ICONE = (nome) => Boolean(DESENHOS[nome]);
