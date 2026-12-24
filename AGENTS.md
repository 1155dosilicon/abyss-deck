# AGENTS.md — Guia de Engenharia para Agentes (Abyss Deck)

**Princípio central:** o jogo é feito para humanos jogarem; o código, os dados e a verificação são projetados para serem compactos, determinísticos e fáceis de operar por agentes de IA, **sem engine externa e sem etapa de build**.

## 1. Mapa rápido da arquitetura

```text
src/data/              Catálogo declarativo puro (sem lógica de motor)
  cards.js             Cartas, ELEMENT_META, RARITY_META, EDITION_META, KEYWORD_GLOSSARY
  enemies.js           Inimigos, intenções, fraquezas, fase 2
  heroes.js            Heróis, baralho inicial (10 cartas), relíquia/poção inicial, Limite
  relics.js            Relíquias e tabela declarativa `hook`
  potions.js           Poções táticas (efeitos via EFFECT_HANDLERS)
  events.js            Eventos de parada (ações via EVENT_ACTIONS)
  stages.js            10 fases, biomas, rotas de elite, afixos
  achievements.js      Conquistas (cada uma aponta para uma `regra` de REGRAS)
  difficulty.js        Escalas de HP/dano por dificuldade (`adaptavel: true` usa engine/adapt.js)

src/engine/            Motor puro (100% Node.js / headless, ZERO acesso a DOM)
  rng.js               PRNG determinístico LCG (`createRng`, `seedFrom`, `combatRng`, `shuffle`, `pick`)
  status.js            Fonte única de verdade de status (`STATUS_DEFS`, `VALID_STATUSES`)
  enemy.js             Instanciação, intenções e estimativa de dano inimigo
  adapt.js             Dificuldade Sob medida: `run.nivel` (0 a 13), `escalaDaRun`, `ajustarAposLuta`, `nivelAposRun`
  effects.js           `EFFECT_HANDLERS`, cálculo de dano/postura, `VALID_RELIC_HOOKS`
  rewards.js           Recompensas pós-combate e estoque de loja
  events.js            Regras puras dos eventos de parada (`EVENT_ACTIONS`, `resolveEventChoice`)
  achievements.js      `REGRAS`, `observar` (anota os eventos da luta) e `avaliar` das conquistas
  tempo.js             Relógio por diferença, soma, recorde e formatos do tempo de jogo
  mapgen.js            Geração determinística de mapa por seed (`generateRunMap`, `rngDaSala`)
  combat.js            Orquestrador de run/combate + `dispatchAction` + `replayCombat` + re-exports
  validate.js          Validador estático de catálogo, registros e arquivos em disco
  audio.js             Web Audio API (somente browser/Electron)
  storage.js           Persistência em localStorage (somente browser/Electron)

src/ui/                Apresentação DOM + Canvas (consome snapshots do motor)
  app.js               Telas, teclado, querystring de cena (`?fase=&hero=&seed=&elite=&diff=`), `window.__abyss`
  batalha.js           Renderização de combate e animações orientadas a eventos (`ev.snap`)
  paradas.js           Modais de recompensa, fogueira, loja, evento e fim de run
  conquistas.js        Grava, avisa (só fora da luta) e lista as conquistas
  tempo.js             Liga o relógio à tela; nada aparece durante a partida
  brilho.js            Pele das cartas em canvas: moldura por raridade, edições, chamas e revelação do prêmio
  carta.js / dica.js / effects.js / estado.js / fx-canvas.js / icons.js / card-art.js / tela.js

scripts/agent-cli.mjs  CLI JSON headless para inspeção, validação, simulação e balanceamento
tests/engine.test.mjs  Testes unitários, regressões, replay determinístico e validação do catálogo
tests/balance.mjs      Simulador de runs completas (saída legível para humanos)
electron/main.cjs      Casca desktop + `--smoke-test` + flags `--fase= --hero= --seed= --elite= --diff=`
```

## 2. Invariantes invioláveis

1. **Motor 100% puro e determinístico:** nada em `src/engine/` (exceto `audio.js` e `storage.js`) pode acessar `window`, `document` ou `Math.random()` sem receber/usar PRNG. Todo combate deve ser reproduzível por `seed + actionLog` via `replayCombat()`.
2. **Estado serializável:** `combat` e `run` não devem conter funções nem referências circulares — `previewCardImpact` e `previewIncomingDamage` dependem de `structuredClone`.
3. **Sem combos infinitos:** toda carta com efeito `{ kind: 'energy' }` (base ou `+`) **precisa** ter `exhaust: true`. O mesmo vale para carta de custo 0 com `{ kind: 'draw' }`, e a edição Rúnica nunca sai em carta que compra sem Esgotar (`usefulEdition`).
4. **Sem pulo de alvo:** golpes que matam o inimigo no meio da carta não saltam para o vizinho.
5. **10 fases fechadas:** chefes nas fases 4, 7 e 10; todo inimigo definido em `enemies.js` deve aparecer em pelo menos uma fase.
6. **Fonte única de verdade:**
   * Status novos entram em `src/engine/status.js` (motor e UI leem de lá).
   * Efeitos novos entram em `EFFECT_HANDLERS` em `src/engine/effects.js`.
   * Ações novas de evento entram em `EVENT_ACTIONS` em `src/engine/events.js`.
   * Ícones novos entram em `src/ui/icons.js`; artes de carta em `src/ui/card-art.js`.
7. **Sem etapa de build para jogar:** ES Modules nativos em `src/`, compatíveis direto com navegador e Electron.

8. **Dificuldade só muda entre lutas:** `run.nivel` nunca é alterado durante um combate, e o jogador é avisado quando afrouxa.
9. **Cartas na paleta:** `brilho.js` pinta com as rampas do jogo e dithering de Bayer. Sem `filter`, `mix-blend-mode`, degradê CSS ou rotação 3D.
10. **Tela de jogo sem relógio:** o tempo só aparece no menu, na pausa, no fim da descida e na janela dele. Aviso de conquista nunca aparece no meio da luta.
11. **`id` de conquista é permanente:** está no save de quem joga. Cenas de teste (`?fase=`, `run.cena`) não contam para recordes, conquistas nem tempo.

## 3. Receitas rápidas para adicionar conteúdo

* **Nova carta:** adicione em `src/data/cards.js` (usando `art` de `card-art.js` e `effects` de `EFFECT_HANDLERS`). Se criar efeito novo, adicione 1 entrada em `EFFECT_HANDLERS` (`src/engine/effects.js`).
* **Nova relíquia:** adicione em `src/data/relics.js` com `icon` em `src/ui/icons.js` e `hook` listado em `VALID_RELIC_HOOKS` (`src/engine/effects.js`).
* **Novo inimigo:** adicione sprite em `assets/img/`, entrada em `src/data/enemies.js` e inclua o `id` em pelo menos um encontro em `src/data/stages.js`.
* **Novo evento:** adicione em `src/data/events.js` e, se criar ação nova, adicione em `EVENT_ACTIONS` (`src/engine/events.js`).
* **Novo herói:** adicione sprite em `assets/img/`, entrada em `src/data/heroes.js` com exatamente 10 cartas em `starterDeck`, relíquia inicial e poção inicial válidas.
* **Nova conquista:** adicione em `src/data/achievements.js` usando uma `regra` de `REGRAS` (`src/engine/achievements.js`). Se criar regra nova, diga em `quando` ela é avaliada.

## 4. Fluxo de trabalho do agente (CLI JSON)

Use o CLI antes de ler arquivos grandes de dados — economiza contexto e devolve JSON exato:

```bash
npm run check                                                   # valida catálogo, registros e arquivos no disco
npm run agent -- catalog                                        # resumo compacto de IDs, efeitos, status e hooks
npm run agent -- inspect --type=card --id=crimson_rend          # consulta cirúrgica de 1 item
npm run agent -- sim --hero=swordsman --fase=4 --seed=42        # simula 1 combate determinístico + actionLog
npm run agent -- balance --hero=todos --runs=200 --diff=normal --seed=1  # métricas JSON comparáveis antes/depois
```

Para inspeção visual/UI determinística no Electron:

```bash
npx electron . --janela --fase=7 --hero=guardian --seed=42
```

No console do navegador/Electron, `window.__abyss.snapshot()` expõe o estado atual da tela e do combate.

## 5. Gate obrigatório antes de commit/release

1. `npm run check` — 0 erros no catálogo e assets.
2. `npm test` — todos os testes unitários, replay determinístico e eventos passando.
3. `npm run agent -- balance --runs=200 --seed=1` — conferir `stuck: 0` e winrates saudáveis quando alterar números/mecânicas. Rode também `node tests/balance.mjs todos 480 adaptive novato` (e `casual`, `bom`): metas de vitória de 45 a 65%, 55 a 75% e 70 a 85%. O perfil `esperto` escolhe carta pela força medida (`tests/forca-cartas.json`), com meta de 80 a 90% no `normal`. Um 6º argumento fixa a seed.
4. `npm run smoke` — abre o Electron em modo `--smoke-test` e confirma 0 erros de console, fontes carregadas e `localStorage` funcional.
