# Audio engine — plano de integração

Esta branch parte da versão consolidada da `main` após a integração das caveiras. O áudio será desenvolvido aqui, sem alterar a versão publicada até revisão e merge.

## Objetivo

Integrar a trilha adaptativa sintetizada por Web Audio API e os efeitos do protótipo fornecido, preservando o desempenho e a jogabilidade do 2048 Impact Edition.

## Arquitetura prevista

- Módulo independente: `game-audio.js`.
- Sem MP3/WAV, bibliotecas externas ou dependências de build.
- Inicialização somente após gesto explícito do jogador: `GameAudio.init()`.
- Música e efeitos em barramentos separados, com controles de volume independentes e volume geral.
- Agendador baseado em `AudioContext.currentTime`, com recuperação após suspensão/retorno da aba.
- Fade-in, fade-out e transições suaves de intensidade.
- Encerramento limpo de timers e nós de áudio ao pausar ou terminar a partida.

## Contrato de API proposto

```js
GameAudio.init();                    // primeiro gesto do jogador
GameAudio.startMusic();
GameAudio.stopMusic();
GameAudio.setIntensity(0);           // 0..3
GameAudio.setCombo(0);                // intensidade dinâmica do combo
GameAudio.setVolume({ master, music, sfx });
GameAudio.sfx("merge", { level: 3 });
GameAudio.destroy();
```

A API poderá ser ajustada durante a implementação, mas o motor continuará isolado da lógica do jogo.

## Mapeamento dos eventos

| Evento no jogo | Chamada prevista |
| --- | --- |
| Primeiro toque / clique para iniciar | `init()` e, se áudio habilitado, `startMusic()` |
| Movimento válido | `sfx("move")` |
| Peça criada | `sfx("spawn")` |
| Fusão | `sfx("merge", { level })` |
| Mais de uma fusão na jogada | `sfx("combo", { count })` |
| Peça 256, 512 ou 1024 | `sfx("big", { level })` |
| Evento de impacto especial | `sfx("impact")` |
| Botões / menus | `sfx("click")` |
| Novo recorde | `sfx("best")` |
| Vitória em 2048 | `sfx("win")` |
| Game over | `sfx("lose")` e encerramento gradual |

## Intensidade adaptativa

A intensidade musical será derivada de dois sinais:

1. Maior peça no tabuleiro (camadas base 0–3).
2. Combo atual (reforço temporário de ritmo/arranjo).

O combo deve aumentar a energia sem reiniciar a música, alterar o BPM abruptamente ou criar saltos de volume. Ao terminar o combo, a trilha retorna suavemente à intensidade determinada pelo tabuleiro.

## Cuidados obrigatórios

- Não iniciar áudio automaticamente antes da autorização do jogador.
- Não criar um `setInterval` ou loop de áudio duplicado ao reiniciar.
- Limitar sons repetidos de movimento/spawn e evitar rajadas após suspensão da aba.
- Não deixar nós de áudio ou timers ativos depois de `stopMusic()` / `destroy()`.
- Não deixar SFX comuns encobrirem merges, combos e eventos especiais.
- Respeitar `prefers-reduced-motion` não é suficiente para áudio: oferecer também opção de desligar/ajustar áudio.
- Manter áudio desligável e volumes persistentes apenas se a implementação atual de preferências permitir sem acoplar o motor ao jogo.
- Testar em desktop e mobile, incluindo primeiro toque, pausa, retorno da aba, game over e reinício.

## Próximas etapas

- [x] Implementar o motor em `game-audio.js` a partir do protótipo de Web Audio.
- [x] Separar barramentos e controles de volume.
- [x] Corrigir sincronização, suspensão e transições.
- [x] Conectar eventos do jogo por uma camada fina, sem reescrever a lógica do tabuleiro.
- [ ] Criar testes automatizados de API e inicialização sem áudio automático.
- [ ] Validar manualmente a mixagem em desktop e celular.
