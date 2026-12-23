"""Separa os sons usados no jogo a partir dos pacotes CC0 (links em assets/som/CREDITOS.md).

Uso: python arte/ferramentas/sons.py <pasta com os pacotes extraídos>
"""
import array
import shutil
import sys
import wave
from pathlib import Path

SONS = {
    'carta': ['casino/x/Audio/card-slide-%d.ogg' % n for n in (2, 4, 5, 6)],
    'mesa': ['casino/x/Audio/card-place-%d.ogg' % n for n in (1, 2, 3, 4)],
    'passa': ['casino/x/Audio/card-shove-1.ogg'],
    'embaralha': ['casino/x/Audio/card-shuffle.ogg'],
    'clique': ['casino/x/Audio/chip-lay-1.ogg', 'casino/x/Audio/chip-lay-2.ogg'],
    'conta': ['casino/x/Audio/chips-stack-2.ogg', 'casino/x/Audio/chips-stack-5.ogg'],
    'mult': ['casino/x/Audio/chips-collide-1.ogg', 'casino/x/Audio/chips-collide-3.ogg'],
    'passo': ['rpg50/x/OGG/footstep0%d.ogg' % n for n in (0, 1, 3, 7)],
    'moeda': ['rpg80/x/item_coins_0%d.ogg' % n for n in (1, 2, 3)],
    'moedas': ['rpg80/x/item_coins_04.ogg'],
    'grito': ['rpg80/x/creature_hurt_01.ogg', 'rpg80/x/creature_hurt_02.ogg'],
    'rugido': ['rpg80/x/creature_roar_02.ogg'],
    'pocao': ['sfx100/x/plop_01.ogg', 'sfx100/x/plop_02.ogg'],
    'nega': ['sfx100/x/wooden_01.ogg'],
    'bau': ['sfx100/x/wooded_box_open.ogg'],
    'escudo': ['sfx100/x/metal_%s.ogg' % n for n in ('06', '07', '10')],
    'pancada': ['sfx100/x/hit_03.ogg', 'sfx100/x/hit_04.ogg', 'sfx100/x/slam_03.ogg'],
    'estilhaco': ['sfx100/x/glass_04.ogg'],
    'baque': ['sfx100/x/slam_02.ogg'],
    'explosao': ['sfx100/x/explosion.ogg'],
    'gongo': ['sfx100/x/gong_01.ogg', 'sfx100/x/gong_02.ogg'],
    'sino': ['sfx100/x/bell_01.ogg'],
    'espada': ['espada/x/sword - StarNinjas/sword.%d.ogg' % n for n in (3, 4, 6, 7)],
    'arcano': ['magia/magical_%d.ogg' % n for n in (2, 3, 5)],
    'cura': ['magia/magical_1.ogg'],
    'forca': ['magia/magical_7.ogg'],
    'fogo': ['spell/x/Fire Spell Impacts/Fire Spell Impact %d.wav' % n for n in (3, 4, 5)],
    'gelo': ['spell/x/Ice Spell Impacts/Ice Spell Impact %d.wav' % n for n in (3, 4, 5)],
    'raio': ['spell/x/Lightning Spell Impacts/Lightning Spell Impact %d.wav' % n for n in (1, 3, 4)],
    'musica-mapa': ['musica/dungeon002.ogg'],
    'musica-luta': ['musica/battleThemeA.mp3'],
    'musica-chefe': ['musica/basilisk_boss_battle_in_game.ogg'],
    'musica-final': ['musica/heavy_boss_battle_1_bpm200.ogg'],
}
DURA = 1.5  # segundos que sobram de cada magia


def encurtar(origem, destino):
    """WAV de 24 bits estéreo → 16 bits mono, começando logo antes do impacto e sumindo no fim."""
    with wave.open(str(origem)) as w:
        canais, largura, taxa, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        dados = w.readframes(n)
    assert largura == 3, origem
    passo = 3 * canais
    mono = [sum(int.from_bytes(dados[i + 3 * c:i + 3 * c + 3], 'little', signed=True) for c in range(canais)) / canais / 256
            for i in range(0, len(dados), passo)]
    janela = taxa // 20
    pico = max(range(0, len(mono) - janela, janela), key=lambda i: sum(v * v for v in mono[i:i + janela]))
    ini = max(0, pico - int(taxa * .09))
    trecho = mono[ini:ini + int(taxa * DURA)]
    entra, sai = int(taxa * .008), int(taxa * .5)
    for i in range(min(entra, len(trecho))):
        trecho[i] *= i / entra
    for i in range(min(sai, len(trecho))):
        trecho[-1 - i] *= i / sai
    with wave.open(str(destino), 'wb') as w:
        w.setparams((1, 2, taxa, 0, 'NONE', ''))
        w.writeframes(array.array('h', (max(-32768, min(32767, round(v))) for v in trecho)).tobytes())


origem = Path(sys.argv[1])
destino = Path(__file__).resolve().parents[2] / 'assets' / 'som'
destino.mkdir(parents=True, exist_ok=True)
for nome, arquivos in SONS.items():
    for i, arq in enumerate(arquivos, 1):
        fonte = origem / arq
        saida = destino / f'{nome}{f"-{i}" if len(arquivos) > 1 else ""}{fonte.suffix}'
        encurtar(fonte, saida) if fonte.suffix == '.wav' else shutil.copyfile(fonte, saida)
