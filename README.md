<div align="center">

<img src="docs/screenshots/title.png" alt="Tela inicial do Abyss Deck" width="100%" />

</div>

# Abyss Deck

Roguelike de cartas em pixel art. Você desce dez fases, monta o baralho no caminho e tenta chegar vivo em Kael'Vorth, que espera na última. Roda no Linux, no Windows ou no navegador, sem internet.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/map.png" alt="Mapa da descida" /></td>
    <td width="50%"><img src="docs/screenshots/combat.png" alt="Batalha" /></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/reward.png" alt="Prêmio com uma carta lendária" /></td>
  </tr>
</table>

## A descida

- **Dez fases, com fim.** Os chefes estão na 4, na 7 e na 10. Os encontros mudam a cada partida.
- **Entre uma fase e outra, uma parada.** Você escolhe uma de duas: fogueira, mercador, baú ou encontro.
- **Rota de elite** nas fases 3, 6 e 9: luta mais dura, relíquia garantida.
- **Dificuldade sob medida:** o abismo afrouxa quando a descida dói e aperta quando fica fácil, só entre uma luta e outra. Quem prefere regra fixa tem Aprendiz, Aventureiro e Abissal.
- **Cartas com raridade à vista:** molduras de metal, lendárias em chamas e edições que recolorem a própria ilustração.
- **30 conquistas**, com aviso só depois da luta. O que você já tinha feito e dá para comprovar entra sozinho.
- **Tempo de jogo** no menu, na pausa e no fim da descida. Na tela da partida, nada de relógio.
- A partida é salva sozinha. Se fechar no meio de uma luta, ela recomeça do início da fase.

## Heróis

| Herói | Como joga | Relíquia | Limite |
| :--- | :--- | :--- | :--- |
| **Kael** | Muitos golpes pequenos e Sangramento | Insígnia Carmesim | Aurora Carmesim |
| **Lyra** | Um elemento para cada fraqueza | Lente Astral | Supernova |
| **Bram** | Escudo que vira dano, e Espinhos | Coração de Ferro | Trovão Eterno |

## Como lutar

O balão sobre o inimigo mostra o próximo golpe dele. Bata com o elemento da fraqueza para esvaziar a Postura: em zero é **BREAK**, ele perde o turno e leva 50% mais dano.

| Ação | Atalho |
| :--- | :--- |
| Jogar carta | Clicar, arrastar ou `1` a `9` |
| Trocar o alvo | Clicar no inimigo ou `Tab` (com um inimigo só, `Tab` anda pelos botões) |
| Beber poção | Clicar ou `Z`, `X`, `C` |
| Usar o Limite | `Q` |
| Encerrar o turno | `E` ou `Espaço` |
| Ver o baralho | `D` |
| Ver o mapa | `M` |
| Opções | `Esc` |
| Tela cheia ou janela (app) | `F11` ou `Alt+Enter` |

## Rodar

No Windows, dois cliques em `jogar.cmd`. Em qualquer sistema:

```bash
python jogar.py   # sobe o jogo e abre o navegador (precisa de Python 3)
```

Como app:

```bash
npm install
npm start
```

No Linux, se o processador for antigo (sem AVX2) e o Electron morrer com "instrução ilegal" ao instalar, rode `npm run electron:cpu-antiga` e depois `npm start`.

Gerar os executáveis em `dist/`:

```bash
npm run build:linux   # .AppImage e .tar.gz (no .tar.gz, abra pelo jogar.sh)
npm run build:win     # .exe portátil e .zip
```

No Linux, `npm run install:linux` cria o atalho no menu e `npm run uninstall:linux` remove, mantendo os saves. No Windows, `npm run install:win` instala em `%LOCALAPPDATA%\Programs\Abyss Deck` com atalho no Menu Iniciar e na Área de Trabalho.

## Por dentro

JavaScript puro em módulos, sem etapa de build. O motor roda 100% headless, com PRNG determinístico, replay por `seed + actionLog` e CLI JSON para agentes de IA (veja [AGENTS.md](AGENTS.md)).

```text
src/data/     heróis, cartas, inimigos, relíquias, poções, eventos e as 10 fases
src/engine/   combate, efeitos, status, inimigos, eventos, recompensas, mapa, rng, validador, som e save
src/ui/       telas, cartas, ícones e efeitos
assets/       sprites, cenários, fontes e sons prontos para o jogo
arte/         imagens originais e os scripts que geram os sprites e as fontes
electron/     janela do app
scripts/      CLI headless para agentes e scripts de instalação
tests/        testes do motor e um bot que mede o equilíbrio
```

Toda a arte fica numa grade só: um pixel do desenho é uma unidade da tela (`src/ui/tela.js`).

```bash
npm run check                          # valida catálogo, registros e arquivos de arte
npm test                               # testes do motor, replay, eventos e mapa
npm run smoke                          # smoke test da janela Electron
npm run agent -- balance --runs=200    # balanceamento determinístico em JSON
node tests/balance.mjs todos 400 adaptive casual  # 400 partidas por herói; perfis: esperto, bom, casual, novato
python arte/ferramentas/fontes.py      # refaz as fontes
python arte/ferramentas/pixelar.py     # refaz sprites e cenários (precisa de numpy e ImageMagick)
python arte/ferramentas/sons.py <pasta>  # refaz assets/som a partir dos pacotes
```

Para testar uma fase direto: `index.html?fase=7&hero=guardian&seed=42` (ou `npx electron . --janela --fase=7 --hero=guardian --seed=42`).

## Licença

Código e fontes (Cripta e Abismo) sob [MIT](LICENSE). Sons e músicas são CC0, com os [autores aqui](assets/som/CREDITOS.md). O app usa Electron e electron-builder, também MIT.
