# 2048 — Impact Edition

<p align="center">
  <strong>Uma releitura cyberpunk do clássico 2048.</strong><br>
  Combinações, combos, impactos visuais e um ranking global em uma experiência responsiva.
</p>

<p align="center">
  <a href="https://2048-game-jucy.netlify.app/"><strong>▶ Jogar agora</strong></a>
  ·
  <a href="https://github.com/coelho-anon/2048-game">Código-fonte</a>
</p>

---

## 📸 Screenshots

As capturas abaixo são geradas automaticamente pelo GitHub Actions usando a versão do código presente no repositório, em resoluções desktop e mobile.

|                  Desktop                   |                  Mobile                  |
| :----------------------------------------: | :--------------------------------------: |
| ![Versão desktop](screenshots/desktop.png) | ![Versão mobile](screenshots/mobile.png) |

## 🎮 Sobre o jogo

O objetivo continua sendo o do 2048: deslizar as peças pelo tabuleiro, combinar valores iguais e alcançar números cada vez maiores. Nesta edição, cada combinação ganha impacto visual e pode alimentar sequências de combos.

O projeto foi desenvolvido como um jogo web independente, usando HTML, CSS e JavaScript sem frameworks de interface. A estrutura foi separada em arquivos por responsabilidade para facilitar leitura e manutenção.


## 🎬 Cutscenes de primeira fusão

Cada marco abaixo dispara uma cutscene **uma única vez por partida** (se o mesmo merge se repetir na run, ela não toca de novo; ao começar uma nova partida tudo reinicia):

| Merge | Cutscene | Arquivo |
| :---: | :--- | :--- |
| 64 | Caveira ASCII | `cutscenes/caveira-64.html` |
| 128 | Escada de Jacó | `cutscenes/escada-de-jacob-128.html` |
| 256 | Ofanim | `cutscenes/ofanim-256.html` |
| 512 | Serafim — o Portão | `cutscenes/serafim-512.html` |

- A tabela `CUTSCENES` no começo de `game.js` define arquivo e duração de cada uma.
- O jogo trava o input enquanto a cena toca; o botão **PULAR** (ou `Esc`) encerra.
- Se dois marcos acontecem na mesma jogada, as cenas tocam em fila (da menor para a maior).
- Não tocam com `prefers-reduced-motion` ativo nem com `?cutscenes=off` na URL.
- Para revisar uma cena: abra o jogo com `?cutscenePreview=64` (ou `128`, `256`, `512`).

## ✨ Recursos

### Jogabilidade

- Tabuleiro clássico de **4 × 4**.
- Peças de mesmo valor se combinam em uma única peça com o dobro do valor.
- Cada peça pode participar de apenas uma combinação por movimento.
- Novas peças surgem após movimentos válidos.
- Detecção de fim de jogo quando não há mais movimentos possíveis.
- Pontuação, recorde pessoal e progresso visual.
- Reinício com confirmação personalizada.

### Combos e efeitos

- Contador de combos por combinações consecutivas.
- Bônus de pontuação e eventos especiais em sequências de combo.
- Animações de movimento, surgimento e combinação das peças.
- Partículas, fragmentos, rachaduras, impactos e pontuação flutuante.
- Efeitos de cenário com estética digital/cyberpunk, chuva de caracteres e eventos visuais.

### Ranking e fim de partida

- Ranking global conectado ao **Supabase**.
- Consulta das melhores pontuações e cálculo da posição estimada.
- Envio de pontuação com apelido (de 2 a 16 caracteres).
- A tela de fim de jogo permanece aberta enquanto a pessoa decide o que fazer com a pontuação.
- O apelido usado é lembrado no próprio navegador.

### Prints e histórico

- Geração automática de um print do resultado ao terminar uma partida.
- Opções para salvar ou compartilhar o print.
- Galeria local com até 12 resultados recentes.
- Recorde, apelido e galeria ficam armazenados no navegador por meio de `localStorage`.

### Experiência responsiva

> **Versão mobile em desenvolvimento:** por enquanto o jogo só suporta PC. Em celulares e tablets aparece um aviso de bloqueio.

- Layout adaptado para desktop e celulares.
- Controles por teclado e gestos de deslizar.
- Efeitos visuais reduzidos em dispositivos móveis para aliviar o processamento.
- Interface e menus personalizados.

## 🕹️ Controles

| Ação           | Desktop                        | Celular                    |
| -------------- | ------------------------------ | -------------------------- |
| Mover as peças | Setas do teclado ou W, A, S, D | Deslizar sobre o tabuleiro |
| Reiniciar      | Botão **NEW GAME**             | Botão **NEW GAME**         |
| Ver ranking    | Botão **RANKING**              | Botão **RANKING**          |

## 🧰 Tecnologias

- **HTML5** — estrutura da aplicação.
- **CSS3** — layout responsivo, identidade visual, efeitos e animações.
- **JavaScript (Vanilla)** — regras do jogo, controles, renderização e efeitos.
- **Canvas 2D** — partículas, efeitos de impacto, pontuação flutuante e cenário animado.
- **Web Storage (`localStorage`)** — recorde, apelido e galeria de prints.
- **Supabase / PostgREST** — armazenamento e consulta do ranking global.
- **Netlify** — hospedagem da versão web.
- **GitHub Actions + Playwright** — capturas automáticas das versões desktop e mobile para este README.

Não há framework JavaScript nem processo de build obrigatório. O HTML, CSS e JavaScript ficam em arquivos separados.

## 🗂️ Estrutura do repositório

```text
2048-game/
├── index.html                         # Estrutura HTML da aplicação
├── styles.css                         # Estilos, animações e responsividade
├── game.js                            # Regras, controles, efeitos e integrações
├── README.md                          # Documentação do projeto
├── screenshots/
│   ├── desktop.png                    # Captura automática em desktop
│   └── mobile.png                     # Captura automática em celular
└── .github/
    └── workflows/
        └── screenshots.yml            # Gera e atualiza as capturas
```

## ▶️ Executar localmente

Não é necessário instalar dependências para jogar.

1. Clone o repositório:
   ```bash
   git clone https://github.com/coelho-anon/2048-game.git
   cd 2048-game
   ```
2. Abra o arquivo `index.html` no navegador.

Se preferir usar um servidor local, execute na pasta do projeto:

```bash
python -m http.server 8000
```

Depois acesse http://localhost:8000.

O jogo pode ser aberto localmente sem backend próprio. O ranking global depende de conexão com a internet e do projeto Supabase configurado na aplicação. As fontes personalizadas também são carregadas do Google Fonts.

## ☁️ Ranking global

O ranking utiliza uma tabela do Supabase chamada `leaderboard`. A aplicação consulta os registros ordenados por pontuação e envia os resultados por meio da API REST do Supabase.

Os dados enviados incluem:

- `nickname` — apelido informado pela pessoa.
- `score` — pontuação da partida.
- `best` — recorde local informado pelo jogo.
- `combo` — combo registrado no momento do envio.
- `created_at` — data de criação gerenciada pelo banco.

A aplicação utiliza uma chave **publishable** no navegador, apropriada para acesso público. A segurança dos dados deve ser aplicada pelas políticas de Row Level Security (RLS) no Supabase. Nunca coloque uma chave `service_role` ou outro segredo administrativo no código do navegador.

## 🖼️ Atualização das screenshots

O workflow `.github/workflows/screenshots.yml` abre a versão publicada com Playwright e gera:

- `screenshots/desktop.png`
- `screenshots/mobile.png`

As imagens são versionadas no próprio repositório. O workflow pode ser executado automaticamente após mudanças relevantes ou manualmente pela aba **Actions**.

## 🚀 Publicação

A versão pública está hospedada na Netlify:

**[https://2048-game-jucy.netlify.app/](https://2048-game-jucy.netlify.app/)**

O código-fonte fica no GitHub:

**[https://github.com/coelho-anon/2048-game](https://github.com/coelho-anon/2048-game)**

Alterações enviadas ao GitHub só aparecem no site depois que o deploy da Netlify for concluído com sucesso.

## 📄 Licença

Nenhuma licença específica foi declarada neste repositório. Consulte o proprietário antes de reutilizar ou redistribuir o projeto.


## Continue with rewarded ad
At game over, the player can request one revive per run. The game rewinds the final move only after `window.ImpactAds.showRewarded({ placement: "continue" })` confirms a completed reward with `{ rewarded: true }`. A real ad SDK and publisher account still need to be connected; no fake reward is granted when the adapter is absent.
