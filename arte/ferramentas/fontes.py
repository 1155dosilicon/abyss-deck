"""Gera as duas fontes do jogo a partir dos desenhos abaixo. Só usa a biblioteca padrão.

    python arte/ferramentas/fontes.py

Cripta: texto corrido (normal e negrito). Maiúsculas com 7 pixels, minúsculas com 5.
Abismo: títulos. Só maiúsculas, 10 pixels, hastes de 2.
1rem = 8 pixels da fonte, então use tamanhos múltiplos de 1rem para manter a grade.
"""
import struct, sys
from pathlib import Path

# Linhas separadas por espaço; "*n" repete a linha. Prefixo: x = altura de minúscula,
# p = minúscula com descendente, j = altura total com descendente, sem prefixo = até o topo.
CRIPTA = {
 'a':'x .##. ...# .### #..# .###','b':'#...*2 ###. #..#*3 ###.','c':'x .### #...*3 .###','d':'...#*2 .### #..#*3 .###',
 'e':'x .##. #..# #### #... .###','f':'.## #.. ### #..*4','g':'p .### #..#*3 .### ...# ###.','h':'#...*2 ###. #..#*4',
 'i':'# . #*5','j':'j .# .. .#*6 #.','k':'#...*2 #..# #.#. ##.. #.#. #..#','l':'#.*6 .#','m':'x ####. #.#.#*4','n':'x ###. #..#*4',
 'o':'x .##. #..#*3 .##.','p':'p ###. #..#*3 ###. #...*2','q':'p .### #..#*3 .### ...#*2','r':'x #.# ##. #..*3','s':'x .### #... .##. ...# ###.',
 't':'.#.*2 ### .#.*3 ..#','u':'x #..#*4 .###','v':'x #...#*2 .#.#.*2 ..#..','w':'x #.#.#*4 .#.#.','x':'x #..#*2 .##. #..#*2',
 'y':'p #..#*4 .### ...# ###.','z':'x #### ...# .##. #... ####','ı':'x #*5',
 'A':'.##. #..#*2 #### #..#*3','B':'###. #..#*2 ###. #..#*2 ###.','C':'.##. #..# #...*3 #..# .##.','D':'###. #..#*5 ###.',
 'E':'#### #...*2 ###. #...*2 ####','F':'#### #...*2 ###. #...*3','G':'.### #...*2 #.## #..#*2 .###','H':'#..#*3 #### #..#*3',
 'I':'### .#.*5 ###','J':'..## ...#*4 #..# .##.','K':'#..#*2 #.#. ##.. #.#. #..#*2','L':'#...*6 ####','M':'#...# ##.## #.#.#*2 #...#*3',
 'N':'#...# ##..#*2 #.#.# #..##*2 #...#','O':'.##. #..#*5 .##.','P':'###. #..#*2 ###. #...*3','Q':'.##. #..#*4 #.#. .#.#',
 'R':'###. #..#*2 ###. #.#. #..#*2','S':'.### #...*2 .##. ...#*2 ###.','T':'##### ..#..*6','U':'#..#*6 .##.','V':'#...#*4 .#.#.*2 ..#..',
 'W':'#...#*3 #.#.#*2 ##.## #...#','X':'#...#*2 .#.#. ..#.. .#.#. #...#*2','Y':'#...#*2 .#.#. ..#..*4','Z':'#### ...#*2 .##. #...*2 ####',
 '0':'.##. #..#*5 .##.','1':'.#. ##. .#.*4 ###','2':'.##. #..# ...# ..#. .#.. #... ####','3':'###. ...#*2 .##. ...#*2 ###.',
 '4':'#..#*3 #### ...#*3','5':'#### #... ###. ...#*2 #..# .##.','6':'.##. #...*2 ###. #..#*2 .##.','7':'#### ...#*2 ..#.*2 .#..*2',
 '8':'.##. #..#*2 .##. #..#*2 .##.','9':'.##. #..#*2 .### ...#*2 .##.',
 '.':'x .*4 #','…':'x .....*4 #.#.#','!':'#*5 . #','?':'.##. #..# ...# ..#. .#.. .... .#..','\'':'# # .*5','’':'# # .*5','‘':'# # .*5',
 '"':'#.# #.# ...*5','“':'#.# #.# ...*5','”':'#.# #.# ...*5',':':'x # .*3 #','(':'.# #.*5 .#',')':'#. .#*5 #.','[':'## #.*5 ##',']':'## .#*5 ##',
 '+':'x ..... ..#.. ##### ..#.. .....','-':'x ... ... ### ... ...','−':'x ... ... ### ... ...','–':'x ....*2 #### ....*2','—':'x ......*2 ###### ......*2',
 '×':'x ..... #...# .#.#. ..#.. .#.#. '.strip(),'/':'...# ...# ..#. ..#. .#.. .#.. #...','%':'##..# ##..# ...#. ..#.. .#... #..## #..##',
 '=':'x ... ### ... ### ...','*':'#.# .#. #.# ...*4','&':'.#... #.#.. #.#.. .#..# #.#.# #..#. .##.#','·':'x .*2 # .*2','•':'x .. ## ## .. ..',
 '→':'x ..#.. ...#. ##### ...#. ..#..','←':'x ..#.. .#... ##### .#... ..#..','°':'### #.# ### ...*4','_':'x ....*4 ####',
 '<':'x ..# .#. #.. .#. ..#','>':'x #.. .#. ..# .#. #..','#':'.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
 ',':'p .. .. .. .. .# .# #.',';':'p .. .# .. .. .# .# #.',
}
NEGRITO = {
 'm':'x #######. ##.##.##*4','w':'x ##.##.##*4 .######.','v':'x ##..##*3 .####. ..##..','M':'##...## ###.### ####### ##.#.## ##...##*3',
 'W':'##...##*3 ##.#.## ####### ###.### ##...##','N':'##..## ###.## ###### ##.### ##..##*3','%':'##..## ##..## ...##. ..##.. .##... ##..## ##..##',
 '#':'.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.','…':'x ........*3 ##.##.## ##.##.##','.':'x ..*3 ## ##','!':'##*4 .. ##*2',
 '×':'x ##..## .####. ..##.. .####. ##..##','&':'.##... #.##.. #.##.. .###.# ##.### ##..#. .###.#',
}
ABISMO = {
 'A':'..###.. .##.##. ##...##*3 ####### ##...##*3 #.....#','B':'######. .##..##*3 .#####. .##..##*4 ######.',
 'C':'..####. .##..## ##...#. ##.....*4 ##...#. .##..## ..####.','D':'#####.. .##.##. .##..##*6 .##.##. #####..',
 'E':'####### .##..## .##...# .##.#.. .####.. .##.#.. .##.... .##...# .##..## #######','F':'####### .##..## .##...# .##.#.. .####.. .##.#.. .##....*3 ####...',
 'G':'..####. .##..## ##...#. ##.....*2 ##.#### ##..##.*2 .##.##. ..####.','H':'###..### .##..##.*3 .######. .##..##.*4 ###..###',
 'I':'#### .##.*8 ####','J':'..#### ...##.*6 ##.##.*2 .###..','K':'###..## .##.##. .##.#.. .####.. .###... .####.. .##.#.. .##.##. .##..## ###...#',
 'L':'####... .##....*6 .##...# .##..## #######','M':'##.....## ###...### ####.#### ##.###.## ##..#..## ##.....##*4 #.......#',
 'N':'##...### ###...#. ####..#. ##.##.#. ##..###. ##...##. ##....#.*3 ###...#.','O':'..###.. .##.##. ##...##*6 .##.##. ..###..',
 'P':'######. .##..##*4 .#####. .##....*3 ####...','Q':'..###.. .##.##. ##...##*5 ##.#.## .##.##. ..###.#',
 'R':'######. .##..##*3 .#####. .####.. .##.##.*2 .##..## ###...#','S':'.#####. ##...## ##....# ###.... .####.. ..####. ....### #....## ##...## .#####.',
 'T':'######## ##.##.## #..##..# ...##...*6 ..####..','U':'###..### .##..##.*8 ..####..','V':'###..### .##..##.*6 ..####.. ..####.. ...##...',
 'W':'#.......# ##.....##*4 ##..#..## ##.###.## ####.#### ###...### ##.....##','X':'##...##*2 .##.##.*2 ..###..*2 .##.##.*2 ##...##*2',
 'Y':'##..##*4 .####. ..##..*4 .####.','Z':'####### ##...## #...##. ....##. ...##.. ..##... .##.... .##...# ##...## #######',
 '0':'.####. ##..##*8 .####.','1':'..## .### #### ..##*6 ####','2':'.####. ##..##*2 ....## ...##. ..##.. .##... ##.... ##...# ######',
 '3':'.####. ##..## ....##*2 ..###. ....##*3 ##..## .####.','4':'...##. ..###. .####. ##.##.*3 ###### ...##.*2 ..####',
 '5':'###### ##....*2 #####. ....##*4 ##..## .####.','6':'..###. .##... ##....*2 #####. ##..##*4 .####.','7':'###### ##..## ....## ...##.*2 ..##..*2 .##...*3',
 '8':'.####. ##..##*3 .####. ##..##*4 .####.','9':'.####. ##..##*4 .##### ....##*2 ...##. .###..',
 '.':'..*8 ##*2','!':'##*7 .. ##*2','?':'.####. ##..##*2 ....## ...##. ..##..*2 ...... ..##..*2','\'':'## ## .# #. ..*6','’':'## ## .# #. ..*6',
 '-':'.....*4 ##### #####  .....*4','—':'........*4 ######## ######## ........*4','–':'......*4 ###### ###### ......*4',':':'..*2 ##*2 ..*3 ##*2 ..',
 '/':'....## ....## ...##. ...##. ..##.. ..##.. .##... .##... ##.... ##....','+':'......*2 ..##..*2 ######*2 ..##..*2 ......*2',
 '×':'......*3 ##..## .####. ..##.. .####. ##..## ......*2','%':'##..## ##..## ....## ...##. ...##. ..##.. ..##.. .##... ##..## ##..##',
 '(':'.## ##.*8 .##',')':'##. .##*8 ##.','·':'..*4 ##*2 ..*4',',':'j ..*8 ## ## .# #.',
}
ACENTOS = {'agudo':['..#','.#.'],'grave':['#..','.#.'],'circ':['.#.','#.#'],'til':['.#.#','#.#.'],'trema':['#.#','...']}
ACENTOS2 = {'agudo':['..##','.##.'],'grave':['##..','.##.'],'circ':['.##.','##.##'[:4]],'til':['.##.#','#.##.'],'trema':['##.##','##.##']}
COMPOSTAS = {'á':'a agudo','à':'a grave','â':'a circ','ã':'a til','é':'e agudo','ê':'e circ','í':'ı agudo','ó':'o agudo','ô':'o circ','õ':'o til','ú':'u agudo','ü':'u trema','ñ':'n til'}
COMPOSTAS.update({k.upper():v[0].upper().replace('I','I')+v[1:] if v[0]!='ı' else 'I'+v[1:] for k,v in list(COMPOSTAS.items())})

def ler(txt):
    """-> conjunto de pixels (x, y) com y=0 na linha de base, e largura."""
    partes = txt.split(); topo = None; modo = ''
    if partes[0] in ('x','p','j'): modo = partes.pop(0)
    linhas = []
    for p in partes:
        if '*' in p and p[-1].isdigit(): d,n = p.rsplit('*',1); linhas += [d]*int(n)
        else: linhas.append(p)
    return linhas, modo

def montar(tab, alt, negrito=False):
    g = {}
    for ch, txt in tab.items():
        linhas, modo = ler(txt)
        topo = {'x':5,'p':5,'j':alt,'':alt}[modo]
        px = {(x, topo-1-i) for i,l in enumerate(linhas) for x,c in enumerate(l) if c=='#'}
        larg = max(len(l) for l in linhas)
        if negrito and ch not in NEGRITO: px |= {(x+1,y) for x,y in px}; larg += 1
        g[ch] = (px, larg)
    return g

def acentuar(g, alt, tab, passo):
    for ch, d in COMPOSTAS.items():
        base, nome = d.split()
        if base not in g: continue
        px, larg = g[base]; px = set(px); ac = tab[nome]; w = len(ac[0])
        y0 = (5 if base.islower() or base=='ı' else alt) + 1
        extra = max(0, w-larg); px = {(x+extra//2,y) for x,y in px}; larg2 = max(larg,w)
        x0 = (larg2-w+(1 if nome in('agudo',) else 0))//2
        px |= {(x0+x, y0+1-i) for i,l in enumerate(ac) for x,c in enumerate(l) if c=='#'}
        g[ch] = (px, larg2)
    for c in 'cC':
        if c in g:
            px, larg = g[c]; m = larg//2
            ced = {(m,-1),(m-1,-2)} if passo==1 else {(m,-1),(m+1,-1),(m-1,-2),(m,-2)}
            g['ç' if c=='c' else 'Ç'] = (set(px)|ced, larg)

def retangulos(px):
    """Faixas horizontais e verticais sobrepostas: sem emendas visíveis entre pixels."""
    out = set()
    for (dx,dy) in ((1,0),(0,1)):
        for (x,y) in px:
            if (x-dx,y-dy) in px: continue
            n = 1
            while (x+dx*n,y+dy*n) in px: n += 1
            out.add((x,y,x+(n if dx else 1),y+(n if dy else 1)))
    return sorted(r for r in out if not any(o!=r and o[0]<=r[0] and o[1]<=r[1] and o[2]>=r[2] and o[3]>=r[3] for o in out))

U = 100
def ttf(g, nome, peso, asc, desc, saida):
    chars = sorted(g); ordem = [None,' ']+[c for c in chars]
    g = dict(g); g[' '] = (set(), 2 if asc<11 else 3)
    glyf=b''; loca=[0]; hmtx=b''; maxp_pts=maxp_c=0; xs=[]; ys=[]; advs=[]
    for c in ordem:
        px, larg = g[c] if c else ({(x,y) for x in range(4) for y in range(6) if x in(0,3) or y in(0,5)},4)
        adv=(larg+1)*U; advs.append(adv); rs=retangulos(px)
        if rs:
            x0=min(r[0] for r in rs)*U;y0=min(r[1] for r in rs)*U;x1=max(r[2] for r in rs)*U;y1=max(r[3] for r in rs)*U
            pts=[]; fins=[]
            for a,b,c2,d in rs: pts+=[(a*U,b*U),(a*U,d*U),(c2*U,d*U),(c2*U,b*U)]; fins.append(len(pts)-1)
            dado=struct.pack('>hhhhh',len(rs),x0,y0,x1,y1)+b''.join(struct.pack('>H',f) for f in fins)+struct.pack('>H',0)
            dado+=bytes([0x41]+[0x01]*(len(pts)-1))
            for eixo in (0,1):
                ant=0
                for p in pts: dado+=struct.pack('>h',p[eixo]-ant); ant=p[eixo]
            dado+=b'\0'*(-len(dado)%4); glyf+=dado; maxp_pts=max(maxp_pts,len(pts)); maxp_c=max(maxp_c,len(rs)); xs+=[x0,x1]; ys+=[y0,y1]; lsb=x0
        else: lsb=0
        hmtx+=struct.pack('>Hh',adv,lsb); loca.append(len(glyf))
    n=len(ordem); cps=sorted((ord(c),i) for i,c in enumerate(ordem) if c)
    if 0xA0 not in dict(cps): cps=sorted(cps+[(0xA0,1)])
    segs=[(cp,cp,(gi-cp)%65536) for cp,gi in cps]+[(0xFFFF,0xFFFF,1)]
    s=len(segs); e=s.bit_length()-1; sr=2*2**e
    sub=struct.pack('>HHHHHHH',4,16+8*s,0,2*s,sr,e,2*s-sr)+b''.join(struct.pack('>H',x[1]) for x in segs)+b'\0\0'+b''.join(struct.pack('>H',x[0]) for x in segs)+b''.join(struct.pack('>H',x[2]) for x in segs)+b'\0\0'*s
    cmap=struct.pack('>HHHHI',0,1,3,1,12)+sub
    A,D=asc*U,desc*U; bbox=(min(xs),min(ys),max(xs),max(ys)); neg=peso>=700
    head=struct.pack('>IIIIHHQQhhhhHHhhh',0x10000,0x10000,0,0x5F0F3CF5,3,800,0,0,*bbox,1 if neg else 0,8,2,1,0)
    hhea=struct.pack('>IhhhHhhhhhhhhhhhH',0x10000,A,-D,0,max(advs),0,0,bbox[2],1,0,0,0,0,0,0,0,n)
    maxp=struct.pack('>IHHHHHHHHHHHHHH',0x10000,n,maxp_pts,maxp_c,0,0,1,0,0,0,0,0,0,0,0)
    os2=struct.pack('>HhHHHhhhhhhhhhhh10sIIII4sHHHhhhHHIIhhHHH',4,sum(advs)//n,peso,5,0,400,400,0,100,400,400,0,300,100,250,0,b'\0'*10,3,0,0,0,b'ABYS',0x20 if neg else 0x40,32,min(0xFFFF,cps[-1][0]),A,-D,0,A,D,1,0,500,700,0,32,1)
    est='Bold' if neg else 'Regular'; recs=b'';txt=b''
    for i,t in {0:'Desenhada para o jogo Abyss Deck. Licença MIT.',1:nome,2:est,3:f'{nome}-{est}-2.0',4:f'{nome} {est}',5:'Version 2.000',6:f'{nome}-{est}'}.items():
        b=t.encode('utf-16-be'); recs+=struct.pack('>HHHHHH',3,1,0x409,i,len(b),len(txt)); txt+=b
    name=struct.pack('>HHH',0,7,6+len(recs))+recs+txt
    post=struct.pack('>IIhhIIIII',0x30000,0,-100,100,0,0,0,0,0)
    tabs={b'OS/2':os2,b'cmap':cmap,b'glyf':glyf,b'head':head,b'hhea':hhea,b'hmtx':hmtx,b'loca':b''.join(struct.pack('>I',x) for x in loca),b'maxp':maxp,b'name':name,b'post':post}
    soma=lambda b:sum(struct.unpack(f'>{len(b)//4}I',b))&0xFFFFFFFF
    pad=lambda b:b+b'\0'*(-len(b)%4)
    k=len(tabs); e=k.bit_length()-1; off=12+16*k; dir_=struct.pack('>IHHHH',0x10000,k,16*2**e,e,16*k-16*2**e); corpo=b''
    for t in sorted(tabs): b=pad(tabs[t]); dir_+=struct.pack('>4sIII',t,soma(b),off+len(corpo),len(tabs[t])); corpo+=b
    arq=bytearray(dir_+corpo); adj=(0xB1B0AFBA-soma(bytes(arq)))&0xFFFFFFFF
    i=sorted(tabs).index(b'head'); o=struct.unpack('>I',arq[12+16*i+8:12+16*i+12])[0]; arq[o+8:o+12]=struct.pack('>I',adj)
    Path(saida).write_bytes(arq); print(saida,len(arq),'bytes',n,'glifos')

raiz=Path(__file__).resolve().parents[2]/'assets/fonts'
n=montar(CRIPTA,7); acentuar(n,7,ACENTOS,1); ttf(n,'Cripta',400,10,3,raiz/'cripta.ttf')
b=montar({**CRIPTA,**NEGRITO},7,True); acentuar(b,7,ACENTOS,1); ttf(b,'Cripta',700,10,3,raiz/'cripta-negrito.ttf')
d=montar(ABISMO,10); acentuar(d,10,ACENTOS2,2)
for c in list(d):
    if c.isalpha() and c.lower() not in d: d[c.lower()]=d[c]
ttf(d,'Abismo',400,13,3,raiz/'abismo.ttf')
