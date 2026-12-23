"""Converte as artes de arte/originais em pixel art com paleta fixa (saída em assets/img).

    python arte/ferramentas/pixelar.py      precisa de numpy e do ImageMagick no PATH

1 pixel da arte = 1 unidade da interface (var --u no CSS).
"""
from pathlib import Path
import numpy as np, subprocess
PAL="""0d0b14 1b1726 2f2a3d 4d4658 78707e aaa19f d8cdb8 f4ead0
2a0f16 5a1a20 9a2a2a d0463a ec7f5a f6b48a
3a1d14 6b3a20 a5622e d99a3e f5cf6a
10221f 1e4034 3b6b3f 7a9a48 c0cc74
121d38 20406b 3372a0 62aecb b4e2e2
2a1740 54296a 8f4590 cf7fae
c98a62 8a5238""".split()
def lab(rgb):
    c=np.asarray(rgb,float)/255; c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
    M1=np.array([[.4122214708,.5363325363,.0514459929],[.2119034982,.6806995451,.1073969566],[.0883024619,.2817188376,.6299787005]])
    M2=np.array([[.2104542553,.793617785,-.0040720468],[1.9779984951,-2.428592205,.4505937099],[.0259040371,.7827717662,-.808675766]])
    return np.cbrt(c@M1.T)@M2.T
hx=lambda s:[int(s[i:i+2],16) for i in(0,2,4)]
def load(path,args):
    p=subprocess.run(['magick',path,*args,'-depth','8','RGBA:-'],capture_output=True,check=True).stdout
    return p
def size(path,args):
    return [int(x) for x in subprocess.run(['magick',path,*args,'-format','%w %h','info:'],capture_output=True,check=True,text=True).stdout.split()]
def read(path,args):
    w,h=size(path,args); return np.frombuffer(load(path,args),np.uint8).reshape(h,w,4)
def write(a,out):
    h,w=a.shape[:2]
    subprocess.run(['magick','-size',f'{w}x{h}','-depth','8','RGBA:-','-strip',out],input=a.tobytes(),check=True)
def quant(rgb,pal,dither=0,cw=1.0):
    p=np.array([hx(c) for c in pal]);L=lab(rgb);W=np.array([1,cw*1.6,cw*1.6])
    if dither:
        B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16-.47
        h,w=L.shape[:2]; L=L.copy(); L[...,0]+=np.tile(B,(h//4+1,w//4+1))[:h,:w]*dither
    d=((L[...,None,:]*W-lab(p)*W)**2).sum(-1)
    return p[d.argmin(-1)].astype(np.uint8)
def sprite(src,out,H,pal=PAL,extra=()):
    a=read(src,['-trim','+repage',*extra,'-filter','Box','-resize',f'x{H}','-modulate','104,112','-unsharp','0x0.7+0.7+0'])
    A=a[...,3]>120
    # remove ilhas de 1px
    n=sum(np.roll(A,s,ax) for s in(1,-1) for ax in(0,1)); A&=n>1
    q=quant(a[...,:3],pal)
    A=np.pad(A,1);q=np.pad(q,((1,1),(1,1),(0,0)))
    edge=~A&(np.roll(A,1,0)|np.roll(A,-1,0)|np.roll(A,1,1)|np.roll(A,-1,1))
    o=np.zeros((*A.shape,4),np.uint8);o[A,:3]=q[A];o[A,3]=255;o[edge]=[13,11,20,255]
    write(o,out)
def bg(src,out,pal,W=640,H=360,d=.09,mod='100,100'):
    a=read(src,['-resize',f'{W}x{H}^','-gravity','South','-extent',f'{W}x{H}','-modulate',mod])
    q=quant(a[...,:3],pal,d,.6); write(np.dstack([q,np.full(q.shape[:2],255,np.uint8)]),out)

RAIZ=Path(__file__).resolve().parents[2]; ORIG=RAIZ/'arte/originais'; IMG=RAIZ/'assets/img'
# nome de saída: (original, altura em pixels, "brilho,saturação,matiz")
SPRITES={
 'hero_swordsman':('hero_swordsman',116,''),'hero_arcanist':('hero_arcanist',116,''),'hero_guardian':('hero_guardian',112,''),
 'goblin_scout':('enemy_goblin',92,''),'goblin_bomber':('enemy_goblin',88,'104,120,20'),'goblin_shaman':('enemy_goblin_shaman',100,''),
 'goblin_brute':('enemy_goblin_king',116,'92,105,135'),'goblin_king':('enemy_goblin_king',136,''),
 'dwarf_berserker':('enemy_dwarf',96,''),'dwarf_runner':('enemy_dwarf',92,'78,45,190'),'dwarf_smith':('enemy_dwarf_boss',134,''),
 'stone_golem':('enemy_golem',116,''),'obsidian_golem':('enemy_golem',124,'62,130,150'),
 'demon_sorceress':('enemy_demoness',122,''),'void_knight':('enemy_demon_boss',122,'95,100,5'),'archdemon_boss':('enemy_demon_boss',146,''),
}
CENARIOS={
 'bg_forest':("0a1016 10201f 18332f 24493c 3d6340 6f7f42 b99b50 e6cf86".split(),'82,95'),
 'bg_forge':("120b12 22121a 3b1b20 612a22 8f4428 bd6c30 e8ac4c 382f40".split(),'84,100'),
 'bg_abyss':("0c0916 191129 2a1b3e 472950 703456 a54b58 dc8262 362d4c".split(),'88,100'),
}
def diabrete():
    # goblin vermelho com as asas do Arquidemônio
    b=str(ORIG/'enemy_demon_boss.webp'); tmp=str(IMG/'_tmp.png')
    subprocess.run(['magick','-size','900x640','xc:none',
        '(',b,'-crop','245x225+415+0','+repage','-flop','-resize','135%',')','-geometry','+0+30','-composite',
        '(',b,'-crop','245x225+415+0','+repage','-resize','150%',')','-geometry','+520+0','-composite',
        str(ORIG/'enemy_imp.webp'),'-geometry','+180+100','-composite',tmp],check=True)
    sprite(tmp,'PNG8:'+str(IMG/'fire_imp.png'),100); Path(tmp).unlink()
def espectro():
    # vulto pálido que se desfaz da cintura para baixo
    src=str(ORIG/'enemy_demoness.webp'); out=str(IMG/'ash_specter.png')
    sprite(src,out,116,pal="1b2230 33405a 5a7088 8ea6b0 c4d4cc f0f2dc".split(),extra=('-modulate','118,20,100'))
    a=read(out,[]).copy(); h,w=a.shape[:2]
    B=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16
    y,x=np.mgrid[:h,:w]; some=np.clip((y/h-.55)/.42,0,1)>B[y%4,x%4]; a[some]=0
    write(a,'PNG8:'+out)

if __name__=='__main__':
    IMG.mkdir(parents=True,exist_ok=True)
    for nome,(orig,alt,mod) in SPRITES.items():
        sprite(str(ORIG/f'{orig}.webp'),'PNG8:'+str(IMG/f'{nome}.png'),alt,extra=('-modulate',mod) if mod else ())
    for nome,(pal,mod) in CENARIOS.items():
        bg(str(ORIG/f'{nome}.webp'),'PNG8:'+str(IMG/f'{nome}.png'),pal,d=.07,mod=mod)
    diabrete(); espectro()
    print(len(SPRITES)+2,'sprites,',len(CENARIOS),'cenários')
