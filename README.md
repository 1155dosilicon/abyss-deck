<div align="center">

<img src="build/icon.png" alt="Abyss Deck" width="128" />

# ⚔️ Abyss Deck — Crônicas Infinitas

**Roguelike Deckbuilder RPG dark-fantasy estilo anime — 100% offline, modular e com fases de 0 até ∞.**

[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg?style=for-the-badge)](LICENSE)
[![Platform: Linux & Windows](https://img.shields.io/badge/Platform-Linux%20%7C%20Windows-e11d48.svg?style=for-the-badge)](#-download-e-instalação)
[![Engine: ES Modules + WebGL](https://img.shields.io/badge/Engine-ES%20Modules%20%2B%20WebGL-6366f1.svg?style=for-the-badge)](#%EF%B8%8F-arquitetura-e-desenvolvimento)
[![Offline](https://img.shields.io/badge/100%25-Offline-10b981.svg?style=for-the-badge)](#-download-e-instalação)

<br />

<img src="docs/screenshots/title.png" alt="Tela inicial — Seleção de Heróis" width="100%" />

</div>

---

## ✨ Visão Geral

**Abyss Deck** combina combate estratégico por turnos com quebra de postura elemental (**BREAK!**), mapa ramificado de torre estilo *Slay the Spire*, cartas com edições especiais (como **Laminada / Holo**), física tátil de cartas, shaders WebGL reativos ao calor do combo e áudio procedural via Web Audio API — tudo empacotado como um **jogo desktop standalone** para Linux e Windows (ou executável direto no navegador, sem bundler).

### 📸 Capturas de Tela

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/map.png" alt="Mapa Ramificado da Torre" />
      <p align="center"><sub><b>Mapa Ramificado da Torre</b> — Combates, Elites, Santuários, Tesouros, Mercadores, Fogueiras e Chefes</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/combat.png" alt="Combate Tático com Cartas e Quebra de Postura" />
      <p align="center"><sub><b>Combate Tático</b> — Fraquezas elementais, Postura (BREAK!), Edições especiais e Limit Break</sub></p>
    </td>
  </tr>
</table>

---

## 🧙 Heróis Jogáveis

Cada classe possui baralho inicial exclusivo, relíquia com passiva própria, poção inicial e **Limit Break** com *cut-in* animado:

| Herói | Classe | Estilo de Jogo | Relíquia Inicial | Limit Break |
| :--- | :--- | :--- | :--- | :--- |
| **Kael** | *Espadachim Carmesim* | Combos rápidos, Sangramento letal e rajadas *multi-hit* | Insígnia Carmesim | **Lâmina da Aurora Carmesim** |
| **Lyra** | *Arcanista Astral* | Fogo, Gelo, Raio, Fluxo Arcano e quebra acelerada de postura | Lente Astral | **Supernova Astral** |
| **Bram** | *Guardião Rúnico* | Escudos colossais, Bastião (retém escudo) e Espinhos | Coração de Ferro | **Bastião do Trovão Eterno** |

---

## 🔥 Principais Sistemas

- **Quebra de Postura (`BREAK!`) + Prévia Tática:** passe o mouse ou arraste uma carta para ver a seta Bézier de mira, o corte exato na barra de HP, fraquezas brilhando e alertas de **`BREAK!`** ou **`LETAL`**. A cada quebra, a postura do inimigo escala para impedir *stunlock* infinito.
- **Chefes com Fase 2:** abaixo de 50% de HP, chefes despertam com diálogo, escudo e padrões enfurecidos.
- **50+ Cartas & Edições Especiais:** arte vetorial própria, upgrades (`+`) com prévia **Antes → Depois**, edições especiais (**Laminada / Holo**), **20 Relíquias** e **6 Poções Táticas** no cinto (sem custo de Mana).
- **15 Inimigos com Mecânicas Únicas:** pavio explosivo, fúria contra habilidades, espinhos, dreno de LIMIT e cartas de maldição.
- **3 Dificuldades:** *Aprendiz*, *Aventureiro* e *Abissal*.
- **Progressão Roguelike Completa:** Fogueira & Bigorna, Mercador do Abismo (ofertas e **Purga de Cartas**) e Santuários dark-fantasy de risco/recompensa.
- **Fases 0 → 9 Artesanais + Modo Infinito (10 → ∞):** geração procedural de biomas, afixos e escalas + **Editor Modular JSON** para criar ou sobrescrever fases customizadas.
- **Audio & Visuais 100% Locais:** sintetizador procedural Web Audio API, shaders WebGL2/WebGL com fallback 2D, partículas HTML5 Canvas 60fps e fontes embutidas localmente.
- **Save Automático:** sua run fica salva automaticamente e pode ser retomada a qualquer momento.

---

## 📦 Download e Instalação

Baixe os binários prontos na aba **[Releases](https://github.com/1155dosilicon/abyss-deck/releases)** ou compile localmente:

### 🐧 Linux
- **Executável único:** baixe `abyss-deck-1.0.0-linux-x86_64.AppImage`, marque como executável (`chmod +x`) e dê duplo clique.
- **Instalação nativa no sistema (menu Iniciar + Área de Trabalho + comando `abyss-deck` sem prender terminal):**
  ```bash
  git clone https://github.com/1155dosilicon/abyss-deck.git
  cd abyss-deck
  npm install
  npm run build:linux
  npm run install:linux
  ```
  > Para desinstalar mantendo seus saves: `npm run uninstall:linux`

### 🪟 Windows
- **Executável portátil único:** baixe e execute `abyss-deck-1.0.0-win-x64.exe` (não precisa instalar).
- **Versão ZIP portátil:** extraia `abyss-deck-1.0.0-win-x64.zip` e abra `Abyss Deck.exe`.

### 🌐 Rodar em modo desenvolvimento (Desktop ou Navegador)
```bash
npm start          # abre em janela standalone (Electron)
npm run start:web  # abre servidor HTTP local em http://localhost:8765 (ou ./play.sh)
```

---

## 🎮 Controles

| Ação | Atalho |
| :--- | :--- |
| Jogar carta | Arrastar até o alvo, clicar ou teclas **`1`–`9`** |
| Alternar alvo | Clique no inimigo ou **`Tab`** |
| Disparar **Limit Break** (100%) | **`Q`** |
| Encerrar turno | **`E`** ou **`Espaço`** |
| Inspecionar baralho / pilhas | **`D`** (ou clique em Compra / Descarte / Esgotadas) |
| Alternar tela cheia (app desktop) | **`F11`** ou **`Alt+Enter`** |

---

## 🏗️ Arquitetura e Desenvolvimento

O núcleo do jogo é escrito em **ES Modules puros** (zero build step para o motor do jogo), empacotado com **Electron** via protocolo privilegiado `app://abyss-deck` para manter a origem de save permanente e funcionamento 100% offline.

```text
abyss-deck/
├── index.html & styles.css      # Interface e estilos dark-fantasy
├── electron/main.cjs            # Wrapper desktop standalone (protocolo app://, tela cheia, instância única)
├── src/
│   ├── data/                    # Heróis, cartas, inimigos, relíquias, poções, eventos, fases e dificuldades
│   ├── engine/                  # Motor de combate, gerador de mapa, áudio procedural e persistência
│   └── ui/                      # Renderização, física de cartas, partículas Canvas e shader WebGL
├── assets/
│   ├── img/                     # Sprites e cenários (.webp)
│   └── fonts/                   # Fontes Cinzel e Rajdhani embutidas offline (.woff2)
├── scripts/                     # Instalador/desinstalador Linux (menu, ícone, Área de Trabalho e PATH)
└── tests/                       # Suíte de testes unitários e simulador de balanceamento por bot
```

### Scripts disponíveis
```bash
npm test             # executa as 13 suítes de testes do motor, mapa e edições
npm run balance      # bot joga runs completas e exibe taxas de vitória por herói
npm run build:linux  # gera .AppImage e .tar.gz em dist/
npm run build:win    # gera .exe portátil e .zip em dist/
npm run build:all    # gera binários para Linux e Windows
```

---

## 📄 Licença e Créditos de Terceiros

- **Código-fonte:** distribuído sob a licença **[MIT](LICENSE)**.
- **Fontes embutidas (`assets/fonts/`):** **Cinzel** (Natanael Gama) e **Rajdhani** (Indian Type Foundry), licenciadas sob a **SIL Open Font License 1.1 (OFL-1.1)** — detalhes em [assets/fonts/THIRD_PARTY_LICENSES.md](assets/fonts/THIRD_PARTY_LICENSES.md).
- **Empacotamento Desktop:** **Electron** (MIT) e **electron-builder** (MIT).
