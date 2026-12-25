(function () {
  "use strict";
  // Configuração do tabuleiro, elementos da interface e estado global.
  const N = 4,
    boardEl = document.getElementById("board"),
    stage = document.getElementById("stage"),
    canvas = document.getElementById("fx"),
    ctx = canvas.getContext("2d");
  const spaceCanvas = document.getElementById("spaceFX"),
    spaceCtx = spaceCanvas.getContext("2d");
  // Esta branch é dedicada a celulares: não carrega perfis de desktop/tablet.
  const mobilePerformance = true;
  // Modo leve: liga sozinho em telas de toque. ?lite=1 força; ?lite=0 desliga.
  const liteParam = new URLSearchParams(location.search).get("lite");
  const lite = liteParam === "1" ||
    (liteParam !== "0" && matchMedia("(pointer: coarse)").matches);
  document.documentElement.classList.toggle("lite", lite);
  // Menor resolução interna no mobile reduz o custo dos canvases sem alterar o layout.
  // Mantém a nitidez original; reduzimos trabalho redundante, não a qualidade.
  const renderScale = mobilePerformance
    ? 1
    : Math.min(devicePixelRatio || 1, 2);
  let lastFxFrame = 0,
    spaceGridCanvas = null,
    spaceGridWidth = 0,
    spaceGridHeight = 0,
    spaceGridDpr = 0;
  const shardSpriteCache = new Map();
  const particleSpriteCache = new Map();
  const particleLimit = lite ? 56 : mobilePerformance ? 96 : 280;
  const shardLimit = lite ? 30 : mobilePerformance ? 56 : 144;
  let activeScoreFeeds = 0;
  let ambientEmberCount = 0;
  let lastCameraZoom = 1;
  const scoreEl = document.getElementById("score"),
    bestEl = document.getElementById("best"),
    scoreProgressFill = document.getElementById("scoreProgressFill"),
    comboEl = document.getElementById("comboReadout"),
    statusEl = document.getElementById("status"),
    banner = document.getElementById("comboBanner"),
    comboLabel = document.getElementById("comboLabel"),
    overlay = document.getElementById("overlay"),
    continueOverlay = document.getElementById("continueOverlay"),
    continueButton = document.getElementById("continueWithAd"),
    continueStatus = document.getElementById("continueAdStatus");
  const galleryOverlay = document.getElementById("galleryOverlay"),
    galleryEl = document.getElementById("printGallery"),
    runPreview = document.getElementById("runPreview");
  const rankingOverlay = document.getElementById("rankingOverlay"),
    rankList = document.getElementById("rankList");
  const SUPABASE_URL = "https://dcuikoeqxkuprjaonbdp.supabase.co";
  const SUPABASE_KEY = "sb_publishable_ClyCrw25sd5Iih6jQ7QIqA_QFtv1CgH";
  let scoreSubmitted = false;
  let lastPrint = null;
  const PRINTS_KEY = "impact2048-prints";
  let grid,
    score,
    best,
    combo,
    history = [],
    shards = [],
    particles = [],
    floats = [],
    busy = false,
    turn = 0,
    lastMove = 0,
    animFrame = 0,
    displayedScore = 0,
    scoreAnimFrame = 0;
  let cameraAnimation = null, boardImpactAnimation = null;
  let comboCoolingTimer = 0;
  let initialBootComplete = false;
  let startGlitchTimer = 0;
  let rivalryTargets = [];
  let rivalryFired = new Set();
  let rivalryOverlay = null;
  let rivalryHideTimer = 0;
  let rivalryLastScore = 0;
  let hackerRainTimer = 0;
  let blockedMoveTimer = 0;
  let profanityToastTimer = 0;
  let lastProfanityToastAt = 0;
  let gameStarted = false;
  function ensureRivalryOverlay() {
    if (rivalryOverlay) return rivalryOverlay;
    rivalryOverlay = document.createElement("div");
    rivalryOverlay.className = "rivalry-alert";
    rivalryOverlay.setAttribute("role", "status");
    rivalryOverlay.setAttribute("aria-live", "polite");
    rivalryOverlay.setAttribute("aria-atomic", "true");
    const ext = lite ? ".png" : ".svg"; // PNG já vem com o brilho: nada de desfoque ao vivo
    rivalryOverlay.innerHTML = '<span class="rivalry-kicker">IMPACT RANKING · SCAN</span><span class="rivalry-skull" aria-hidden="true"><img class="skull-art skull-group" src="assets/skulls/war-born' + ext + '" alt=""><img class="skull-art skull-top10" src="assets/skulls/null-saint' + ext + '" alt=""><img class="skull-art skull-top3" src="assets/skulls/the-sovereign' + ext + '" alt=""></span><strong class="rivalry-title"></strong><span class="rivalry-subtitle"></span><strong class="rivalry-ranking"></strong>';
    document.body.appendChild(rivalryOverlay);
    return rivalryOverlay;
  }
  function playHackerRain() {
    let rain = document.getElementById("hackerThreatRain");
    if (!rain) { rain = document.createElement("div"); rain.id = "hackerThreatRain"; rain.className = "hacker-threat-rain"; rain.setAttribute("aria-hidden", "true"); document.body.appendChild(rain); }
    rain.replaceChildren();
    const glyphs = "01アイウエオ<>[]{}#$%";
    for (let i = 0; i < (lite ? 8 : 14); i++) {
      const column = document.createElement("span");
      let stream = "";
      for (let j = 0; j < 7; j++) stream += glyphs[(i * 7 + j * 11) % glyphs.length] + "\n";
      column.textContent = stream; column.style.left = (3 + i * (lite ? 12.5 : 7.1)) + "%";
      column.style.animationDelay = ((i % 5) * -0.13) + "s"; column.style.animationDuration = (1.7 + (i % 4) * .16) + "s";
      rain.appendChild(column);
    }
    rain.classList.remove("is-active"); void rain.offsetWidth; rain.classList.add("is-active");
    if (hackerRainTimer) clearTimeout(hackerRainTimer);
    hackerRainTimer = window.setTimeout(() => { rain.classList.remove("is-active"); rain.replaceChildren(); hackerRainTimer = 0; }, 2500);
  }
  function spawnRankingEmbers() {
    stopRankingEmbers();
    if (!rankingOverlay.classList.contains("open")) return;
    const modal = rankingOverlay.querySelector(".rank-modal");
    if (!modal) return;
    const layer = document.createElement("div");
    layer.className = "ranking-embers";
    layer.setAttribute("aria-hidden", "true");
    const emberCount = 18;
    for (let i = 0; i < emberCount; i++) {
      const ember = document.createElement("i");
      const lane = i % 6;
      ember.style.left = (4 + lane * 18 + (Math.floor(i / 6) % 2) * 7) + "%";
      ember.style.bottom = (3 + (i % 4) * 5) + "%";
      ember.style.animationDelay = (-((i * 0.61) % 4.8)) + "s";
      ember.style.animationDuration = (3.2 + (i % 5) * 0.47) + "s";
      ember.style.setProperty("--ember-size", (3 + (i % 4)) + "px");
      ember.style.setProperty("--ember-rise", (-105 - (i % 5) * 27) + "px");
      ember.style.setProperty("--ember-drift", ((i % 2 ? 1 : -1) * (8 + (i % 4) * 5)) + "px");
      layer.appendChild(ember);
    }
    modal.appendChild(layer);
  }
  function stopRankingEmbers() {
    rankingOverlay.querySelector(".ranking-embers")?.remove();
  }
  function renderRivalryMarkers() {
    const track = document.getElementById("rivalryMarkers"); if (!track) return; track.replaceChildren();
    const upcoming = rivalryTargets.filter((target) => !rivalryFired.has(target.id) && target.trigger > score).slice(0, 6);
    const next = upcoming[0]; const scaleMax = Math.max(best || 0, next ? next.trigger * 1.12 : 1, score || 1);
    scoreProgressFill.style.transform = "scaleX(" + Math.min(1, score / scaleMax) + ")";
    const record = document.querySelector(".record-marker"); if (record) record.style.left = Math.min(100, (best / scaleMax) * 100) + "%";
    upcoming.forEach((target) => { const marker = document.createElement("i"); marker.className = "rivalry-progress-marker marker-" + target.type; marker.style.left = Math.min(99, (target.trigger / scaleMax) * 100) + "%"; marker.title = target.title + " · " + target.trigger.toLocaleString("pt-BR") + " pontos"; marker.dataset.score = target.trigger.toLocaleString("pt-BR"); track.appendChild(marker); });
  }
  function prepareRivalryTargets(rows) {
    const sorted = rows.map((row) => ({ nickname: row.nickname || "PLAYER", score: Number(row.score) || 0 }))
      .filter((row) => row.score > 1000).sort((a, b) => b.score - a.score);
    const targets = [];
    // Agrupa adversários próximos em blocos de pontuação, evitando alertas individuais.
    let group = [];
    const flushGroup = () => {
      if (group.length >= 2) {
        const floor = group[group.length - 1].score;
        targets.push({
          id: "group-" + floor,
          trigger: Math.max(1001, Math.round(floor - Math.max(180, floor * .045))),
          title: "AMEAÇA ENCONTRADA",
          subtitle: group.length + " JOGADORES NO SEU ALCANCE",
          type: "group",
          rating: Math.floor(floor / 100) * 100,
        });
      }
      group = [];
    };
    sorted.slice(10).forEach((row) => {
      if (group.length && group[group.length - 1].score - row.score > Math.max(260, group[0].score * .12)) flushGroup();
      group.push(row);
    });
    flushGroup();
    const special = [
      { index: 9, id: "top10", title: "TOP 10 NO RADAR", subtitle: "VOCÊ ESTÁ PRESTES A INVADIR O TOP 10", type: "top10" },
      { index: 2, id: "top3", title: "O PÓDIO ESTÁ AO ALCANCE", subtitle: "MAIS UM AVANÇO E VOCÊ DISPUTA O TOP 3", type: "top3" },
      { index: 0, id: "top1", title: "O TRONO ESTÁ EM RISCO", subtitle: "O PRIMEIRO LUGAR SENTIU SUA PRESENÇA", type: "top1" },
    ];
    special.forEach((item) => {
      const row = sorted[item.index];
      if (!row) return;
      const windowSize = Math.max(220, row.score * .035);
      targets.push({
        id: item.id,
        trigger: Math.max(1001, Math.round(row.score - windowSize)),
        title: item.title,
        subtitle: item.subtitle,
        type: item.type,
      });
    });
    rivalryTargets = targets.sort((a, b) => a.trigger - b.trigger);
    const info = document.getElementById("bootRivalryInfo");
    renderRivalryMarkers();
    if (info) {
      const top10 = sorted[9];
      info.textContent = sorted.length
        ? (targets.filter((item) => item.type === "group").length + " GRUPOS RIVAIS MAPEADOS" +
          (top10 ? " · TOP 10: " + top10.score.toLocaleString("pt-BR") + " PTS" : ""))
        : "ANÁLISE DE RIVAIS AGUARDANDO DADOS";
    }
  }
  function playRivalryAlert(target) {
    const el = ensureRivalryOverlay();
    if (rivalryHideTimer) clearTimeout(rivalryHideTimer);
    el.className = "rivalry-alert rivalry-" + target.type;
    el.querySelector(".rivalry-title").textContent = target.title;
    el.querySelector(".rivalry-subtitle").textContent = target.subtitle;
    const ranking = el.querySelector(".rivalry-ranking");
    ranking.textContent = target.rating
      ? "RANKING DA FAIXA · " + target.rating.toLocaleString("pt-BR") + " DE RATING"
      : "";
    el.classList.remove("show-ranking", "is-fading");
    void el.offsetWidth;
    el.classList.add("is-visible");
    playHackerRain();
    if (target.type === "group") {
      // Caveira por 2,5 s; classificação da faixa por 0,5 s.
      rivalryHideTimer = window.setTimeout(() => {
        el.classList.add("show-ranking");
        rivalryHideTimer = window.setTimeout(() => {
          el.classList.add("is-fading");
          rivalryHideTimer = window.setTimeout(() => {
            el.classList.remove("is-visible", "show-ranking", "is-fading");
          }, 250);
        }, 500);
      }, 2500);
    } else {
      rivalryHideTimer = window.setTimeout(() => {
        el.classList.remove("is-visible");
      }, 1800);
    }
  }
  function checkRivalryProgress() {
    if (score <= 1000 || !rivalryTargets.length) {
      rivalryLastScore = score;
      return;
    }
    const crossed = rivalryTargets.filter((target) =>
      !rivalryFired.has(target.id) &&
      rivalryLastScore < target.trigger && score >= target.trigger
    );
    if (crossed.length) {
      // Se um movimento ultrapassar vários marcos, exibe apenas o mais importante.
      const priority = { group: 0, top10: 1, top3: 2, top1: 3 };
      const target = crossed.sort((a, b) => priority[b.type] - priority[a.type])[0];
      crossed.forEach((item) => rivalryFired.add(item.id));
      playRivalryAlert(target);
    }
    rivalryLastScore = score;
  }
  function playBlockedMoveGlitch(direction) {
    boardEl.classList.remove("blocked-move-glitch", "blocked-left", "blocked-right", "blocked-up", "blocked-down");
    boardEl.dataset.blockedDirection = direction;
    restartCssAnimation(boardEl, "blocked-move-glitch", "blocked-" + direction);
    const cameraRig = document.getElementById("cameraRig");
    if (cameraRig) {
      restartCssAnimation(cameraRig, "blocked-screen-shake");
      window.setTimeout(() => cameraRig.classList.remove("blocked-screen-shake"), 240);
    }
    if (blockedMoveTimer) clearTimeout(blockedMoveTimer);
    blockedMoveTimer = window.setTimeout(() => {
      boardEl.classList.remove("blocked-move-glitch", "blocked-left", "blocked-right", "blocked-up", "blocked-down");
      blockedMoveTimer = 0;
    }, 420);
  }
  function showProfanityToast() {
    const now = performance.now();
    if (now - lastProfanityToastAt < 850) return;
    lastProfanityToastAt = now;
    let toast = document.getElementById("profanityToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "profanityToast";
      toast.className = "profanity-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      toast.textContent = "palavrão não, danadinho!";
      document.body.appendChild(toast);
    }
    toast.classList.remove("is-visible");
    void toast.offsetWidth;
    toast.classList.add("is-visible");
    if (profanityToastTimer) clearTimeout(profanityToastTimer);
    profanityToastTimer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
      profanityToastTimer = 0;
    }, 3750);
  }
  function playStartGlitch() {
    if (startGlitchTimer) clearTimeout(startGlitchTimer);
    restartCssAnimation(document.body, "start-glitch");
    startGlitchTimer = window.setTimeout(() => {
      document.body.classList.remove("start-glitch");
      startGlitchTimer = 0;
    }, 360);
  }
  let continueUsed = false;
  let comboGraceUsed = false;
  // ---- Cutscenes: cada uma toca só 1x por run (zera em init) ----
  // Para trocar o gatilho ou a duração, edite só esta tabela.
  const CUTSCENES = {
    64: { src: "cutscenes/caveira-64.html", ms: 5200 },
    128: { src: "cutscenes/escada-de-jacob-128.html", ms: 19500 },
    256: { src: "cutscenes/ofanim-256.html", ms: 15500 },
    512: { src: "cutscenes/serafim-512.html", ms: 14000 },
  };
  const cutscenesSeen = new Set(),
    cutsceneQueue = [];
  let cutsceneActive = false,
    cutsceneTimer = 0,
    cutsceneStartTimer = 0,
    cutsceneCleanTimer = 0;
  let cameraHoldTimer = 0;
  best = Number(localStorage.getItem("impact2048-best") || 0);
  bestEl.textContent = best;
  const clone = (o) => o.map((row) => row.slice());
  // Cria uma matriz 4×4 vazia para iniciar ou calcular um movimento.
  function empty() {
    return Array.from(
      {
        length: N,
      },
      () => Array(N).fill(0),
    );
  }
  function addTile() {
    const spaces = [];
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) if (!grid[r][c]) spaces.push([r, c]);
    if (!spaces.length) return;
    const p = spaces[Math.floor(Math.random() * spaces.length)];
    grid[p[0]][p[1]] = Math.random() < 0.9 ? 2 : 4;
  }
  function init() {
    if (initialBootComplete) playStartGlitch();
    overlay.classList.remove("open");
    continueOverlay.classList.remove("open");
    continueUsed = false;
    continueStatus.textContent = "";
    galleryOverlay.classList.remove("open");
    resetCutscenes();
    grid = empty();
    score = 0;
    displayedScore = 0;
    rivalryFired.clear();
    rivalryLastScore = 0;
    if (rivalryHideTimer) clearTimeout(rivalryHideTimer);
    if (hackerRainTimer) clearTimeout(hackerRainTimer);
    document.getElementById("hackerThreatRain")?.remove();
    if (rivalryOverlay) rivalryOverlay.classList.remove("is-visible");
    stopRankingEmbers();
    activeScoreFeeds = 0;
    if (scoreAnimFrame) cancelAnimationFrame(scoreAnimFrame);
    scoreAnimFrame = 0;
    combo = 0;
    if (comboCoolingTimer) clearTimeout(comboCoolingTimer);
    comboCoolingTimer = 0;
    comboGraceUsed = false;
    if (cameraHoldTimer) clearTimeout(cameraHoldTimer);
    cameraHoldTimer = 0;
    stage.style.transform = "";
    turn = 0;
    history = [];
    shards = [];
    particles = [];
    floats = [];
    busy = false;
    overlay.classList.remove("open");
    addTile();
    addTile();
    render();
    updateUI();
    statusEl.textContent = "DESLIZE PARA COMEÇAR";
    stage.classList.remove("frenzy", "combo-state", "combo-electric", "combo-cooling", "merge-flash");
    boardEl.classList.remove("combo-cooling");
    stage.style.setProperty("--camera-zoom", "1");
    stage.style.setProperty("--lens-red", "0");
    stage.style.setProperty("--lens-strength", "0.12");
    stage.style.setProperty("--lens-color", "#ff263f");
    stage.style.setProperty("--electric-intensity", "0");
  }
  // Reinicia animações CSS ligadas a classes SEM forçar layout/estilo síncrono
  // (getAnimations() e void el.offsetWidth obrigam o navegador a recalcular
  // tudo na hora). O add acontece 2 frames depois, o que reinicia a animação.
  function restartCssAnimation(el, ...classNames) {
    const tokens = el.__rt || (el.__rt = {}),
      key = classNames.join(" "),
      token = (tokens[key] = (tokens[key] || 0) + 1);
    el.classList.remove(...classNames);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (tokens[key] === token) el.classList.add(...classNames);
      }),
    );
  }
  function animateScore(target, immediate = false) {
    if (scoreAnimFrame) cancelAnimationFrame(scoreAnimFrame);
    const start = displayedScore,
      delta = target - start;
    if (immediate || !delta) {
      displayedScore = target;
      scoreEl.textContent = target;
      return;
    }
    const duration = Math.min(900, 260 + Math.sqrt(Math.abs(delta)) * 24),
      started = performance.now();
    restartCssAnimation(scoreEl, "score-gaining");
    function tick(now) {
      const t = Math.min(1, (now - started) / duration),
        ease = 1 - Math.pow(1 - t, 3);
      displayedScore = Math.round(start + delta * ease);
      scoreEl.textContent = displayedScore;
      if (t < 1) scoreAnimFrame = requestAnimationFrame(tick);
      else {
        displayedScore = target;
        scoreEl.textContent = target;
        scoreAnimFrame = 0;
      }
    }
    scoreAnimFrame = requestAnimationFrame(tick);
  }
  function updateUI(immediate = false) {
    animateScore(score, immediate);
    if (score > best) {
      best = score;
      localStorage.setItem("impact2048-best", best);
    }
    bestEl.textContent = best;
    checkRivalryProgress();
    renderRivalryMarkers();
    comboEl.textContent = "COMBO ×" + combo;
    const highComboActive = combo >= 3;
    if (highComboActive) {
      if (comboCoolingTimer) clearTimeout(comboCoolingTimer);
      comboCoolingTimer = 0;
      stage.classList.remove("combo-cooling");
      boardEl.classList.remove("combo-cooling");
      stage.classList.add("frenzy", "combo-electric");
    } else if (stage.classList.contains("frenzy") || stage.classList.contains("combo-electric") || stage.classList.contains("combo-cooling")) {
      // O resfriamento permanece visível enquanto o jogador estiver em repouso.
      // A próxima jogada válida encerra a fumaça; não há temporizador automático.
      stage.classList.add("combo-cooling");
      boardEl.classList.add("combo-cooling");
    }
    if (combo >= 2) stage.classList.add("combo-state");
    else if (!stage.classList.contains("combo-cooling")) stage.classList.remove("combo-state");
    const zoom = Math.min(1.175, 1 + Math.max(0, combo) * 0.0145);
    if (lastCameraZoom > 1.015 && zoom <= 1.015) {
      restartCssAnimation(boardEl, "camera-return-glitch");
    }
    lastCameraZoom = zoom;
    stage.style.setProperty("--camera-zoom", zoom.toFixed(3));
    if (!lite && zoom > 1.015 && !continueOverlay.classList.contains("open") && !overlay.classList.contains("open")) {
      requestAnimationFrame(() => {
        const boardRect = boardEl.getBoundingClientRect();
        const delta = boardRect.top + boardRect.height / 2 - window.innerHeight / 2;
        if (Math.abs(delta) > 12) window.scrollBy({ top: delta, behavior: "smooth" });
      });
    }
    const lensColors = ["#ff263f", "#ff5a25", "#ffb52e", "#54eaff", "#6485ff", "#b66aff", "#ffffff"];
    const colorIndex = combo < 3 ? 0 : Math.min(6, Math.floor((combo - 3) / 1.5));
    stage.style.setProperty("--lens-color", lensColors[colorIndex]);
    stage.style.setProperty("--lens-strength", (0.24 + Math.min(0.46, Math.max(0, combo - 2) * 0.045)).toFixed(2));
    stage.style.setProperty("--electric-intensity", Math.min(1, Math.max(0, (combo - 2) / 9)).toFixed(2));
  }
  function matchingCellKeys(board) {
    const keys = new Set();
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const value = board[r][c];
        if (!value) continue;
        if (
          (r > 0 && board[r - 1][c] === value) ||
          (r < N - 1 && board[r + 1][c] === value) ||
          (c > 0 && board[r][c - 1] === value) ||
          (c < N - 1 && board[r][c + 1] === value)
        ) keys.add(r + ":" + c);
      }
    }
    return keys;
  }
  function neighborsMatch(board, r, c, value) {
    return (r > 0 && board[r - 1][c] === value) ||
      (r < N - 1 && board[r + 1][c] === value) ||
      (c > 0 && board[r][c - 1] === value) ||
      (c < N - 1 && board[r][c + 1] === value);
  }
  let boardCells = null;
  let tileNodes = null;
  function render(mergeCells = [], previousMatchCells = new Set()) {
    if (!boardCells) {
      boardCells = [];
      tileNodes = [];
      for (let i = 0; i < N * N; i++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        const motionLayer = document.createElement("div");
        motionLayer.className = "tile-motion";
        const tile = document.createElement("div");
        tile.className = "tile";
        const tileLabel = document.createElement("span");
        tileLabel.className = "tile-label";
        const levelAura = document.createElement("span");
        levelAura.className = "merge-level-aura";
        levelAura.setAttribute("aria-hidden", "true");
        tile.append(tileLabel, levelAura);
        motionLayer.appendChild(tile);
        cell.appendChild(motionLayer);
        boardCells.push(cell);
        tileNodes.push({ motionLayer, tile, tileLabel });
      }
      boardEl.replaceChildren(...boardCells);
      boardEl.style.display = "grid";
    }
    const currentMatchCells = matchingCellKeys(grid);
    const mergeByKey = new Map();
    const nearMergeKeys = new Set();
    for (const merge of mergeCells) {
      const key = merge.r + ":" + merge.c;
      mergeByKey.set(key, merge);
      if (merge.r > 0) nearMergeKeys.add((merge.r - 1) + ":" + merge.c);
      if (merge.r < N - 1) nearMergeKeys.add((merge.r + 1) + ":" + merge.c);
      if (merge.c > 0) nearMergeKeys.add(merge.r + ":" + (merge.c - 1));
      if (merge.c < N - 1) nearMergeKeys.add(merge.r + ":" + (merge.c + 1));
    }
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const index = r * N + c, cell = boardCells[index], node = tileNodes[index];
        const key = r + ":" + c, value = grid[r][c], merge = mergeByKey.get(key);
        cell.className = "cell";
        cell.dataset.r = r;
        cell.dataset.c = c;
        if (currentMatchCells.has(key)) cell.classList.add("match-active");
        else if (previousMatchCells.has(key)) cell.classList.add("match-exit");
        if (merge) cell.classList.add("merge-heat");
        node.motionLayer.hidden = !value;
        if (!value) continue;
        node.tile.className = "tile " + (value <= 2048 ? "v" + value : "high");
        node.tile.dataset.value = String(value);
        node.tileLabel.textContent = String(value);
        node.tileLabel.dataset.value = String(value);
        if (currentMatchCells.has(key)) node.tile.classList.add("neighbor-electric");
        if (nearMergeKeys.has(key)) node.tile.classList.add("gravity-neighbor");
        if (merge) {
          node.tile.classList.add("merge", "merge-impact", "merge-tier-" + mergeTier(merge.value));
          if (merge.critical) node.tile.classList.add("critical-merge");
        }
      }
    }
  }
  // Geometria das células em cache (relativa ao tabuleiro): elas não mudam de
  // lugar entre jogadas, então medir a cada toque só forçava layout.
  let cellBox = null;
  function measureBoard() {
    cellBox = Array.from(boardEl.children).map((el) => ({
      x: el.offsetLeft,
      y: el.offsetTop,
      w: el.offsetWidth,
      h: el.offsetHeight,
    }));
  }
  function cellCenter(r, c) {
    if (!cellBox || cellBox.length !== N * N) measureBoard();
    const b = cellBox[r * N + c];
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }
  let fxWidth = 0,
    fxHeight = 0,
    fxDpr = 0,
    fxCssW = 0,
    fxCssH = 0; // Ajusta a resolução dos canvases ao tamanho visível do jogo.
  function resizeCanvas() {
    const rect = stage.getBoundingClientRect(),
      dpr = renderScale,
      w = Math.round(rect.width * dpr),
      h = Math.round(rect.height * dpr);
    if (w === fxWidth && h === fxHeight && dpr === fxDpr) return;
    fxWidth = w;
    fxHeight = h;
    fxDpr = dpr;
    fxCssW = rect.width;
    fxCssH = rect.height;
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = rect.width + "px";
    canvas.style.height = rect.height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function ensureFXAnimation() {
    if (!animFrame && !document.hidden)
      animFrame = requestAnimationFrame(animateFX);
  }
  function burst(x, y, color, count = 22, speed = 2.7) {
    const room = Math.max(
        0,
        particleLimit - particles.length,
      ),
      amount = Math.min(count, room);
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * Math.PI * 2,
        s = (0.5 + Math.random()) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s + (Math.random() - 0.5) * 1.5,
        vy: Math.sin(a) * s - Math.random() * 1.2,
        life: mobilePerformance ? 30 + Math.random() * 20 : 45 + Math.random() * 30,
        max: mobilePerformance ? 50 : 75,
        size: 2 + Math.random() * 4,
        color,
        gravity: 0.045,
        drag: 0.985,
      });
    }
    if (amount) ensureFXAnimation();
  }
  function explodeBlock(x, y, value) {
    const requestedCount = Math.min(
        mobilePerformance ? 14 : 34,
        (mobilePerformance ? 11 : 24) + Math.floor(Math.log2(value / 2)) * 2,
      ),
      count = Math.min(requestedCount, Math.max(0, shardLimit - shards.length)),
      base = mergeColor(value);
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.42,
        sp = 7.0 + Math.random() * 14.5;
      shards.push({
        x: x + (Math.random() - 0.5) * 13,
        y: y + (Math.random() - 0.5) * 13,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 3.2,
        gravity: 0.09 + Math.random() * 0.08,
        life: mobilePerformance ? 65 + Math.random() * 30 : 112 + Math.random() * 58,
        max: mobilePerformance ? 95 : 170,
        size: 5 + Math.random() * 11,
        rot: Math.random() * 6,
        spin: (Math.random() - 0.5) * 0.3,
        color: i % 4 === 0 ? "#ffffff" : i % 7 === 0 ? "#ff5cba" : base,
        shape: i % 4 === 0 ? 2 : i % 3,
      });
    }
    burst(x, y, base, mobilePerformance ? 14 : 36, 8.0);
    burst(x, y, "#ffffff", mobilePerformance ? 7 : 18, 9.0);
    matrixImpact(x, y, value);
  }
  // Pequenos glifos digitais aparecem só no instante do impacto.
  function matrixImpact(x, y, value) {
    const glyphs = "01アイ<>/\\{}";
    const count = mobilePerformance ? 5 : 12;
    const color = value >= 256 ? "#ffe27a" : "#7cf7dc";
    const room = Math.max(0, particleLimit - particles.length);
    for (let i = 0; i < Math.min(count, room); i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 1.3,
        vy: -0.45 - Math.random() * 1.1,
        life: mobilePerformance ? 18 + Math.random() * 9 : 24 + Math.random() * 12,
        max: mobilePerformance ? 27 : 36,
        size: 9,
        color,
        glyph: glyphs[Math.floor(Math.random() * glyphs.length)],
        gravity: 0,
        drag: 0.97,
      });
    }
    if (count) ensureFXAnimation();
  }
  function mergeColor(value) {
    return value >= 1024 ? "#ffe27a" : value >= 256 ? "#ff5cba" : value >= 64 ? "#ff5c91" : value >= 16 ? "#36eaff" : "#7cf7dc";
  }
  function mergeTier(value) {
    return value >= 1024 ? 4 : value >= 256 ? 3 : value >= 64 ? 2 : 1;
  }
  function mergeReward(value) {
    const base = Math.round(value * 1.5);
    const chance = value >= 1024 ? 0.25 : value >= 128 ? 0.18 : 0.1;
    const critical = Math.random() < chance;
    return { points: critical ? base * 2 : base, critical };
  }
  function floatScore(x, y, n, value, critical) {
    floats.push({
      x: x + (Math.random() - 0.5) * 8,
      y,
      text: "+" + n,
      label: critical ? "CRIT!" : "",
      tier: mergeTier(value || 2),
      critical: !!critical,
      life: 42,
      max: 42,
    });
    ensureFXAnimation();
  }
  // Um único pulso via compositor substitui dezenas de partículas no canvas.
  function feedScore(x, y, layout = null) {
    if (activeScoreFeeds >= 4 || document.hidden) return;
    const sr = layout?.stageRect || stage.getBoundingClientRect(),
      tr = layout?.scoreRect || scoreEl.getBoundingClientRect();
    const sx = sr.left + x, sy = sr.top + y;
    const dx = tr.left + tr.width / 2 - sx, dy = tr.top + tr.height / 2 - sy;
    const comet = document.createElement("i");
    comet.className = "score-feed";
    comet.style.left = sx + "px"; comet.style.top = sy + "px";
    document.body.appendChild(comet); activeScoreFeeds++;
    const animation = comet.animate([
      { transform: "translate3d(-50%,-50%,0) scale(1)", opacity: 0 },
      { transform: "translate3d(-50%,-50%,0) scale(1.25)", opacity: 1, offset: .12 },
      { transform: "translate3d(calc(-50% + " + dx*.72 + "px),calc(-50% + " + dy*.72 + "px),0) scale(.8)", opacity: .9, offset: .72 },
      { transform: "translate3d(calc(-50% + " + dx + "px),calc(-50% + " + dy + "px),0) scale(.18)", opacity: .15 }
    ], { duration: 460, easing: "cubic-bezier(.2,.75,.25,1)", fill: "forwards" });
    animation.onfinish = () => { comet.remove(); activeScoreFeeds = Math.max(0, activeScoreFeeds-1); };
    restartCssAnimation(scoreEl, "score-fed");
    setTimeout(() => scoreEl.classList.remove("score-fed"), 220);
  }
  // Efeitos do tabuleiro: partículas, fragmentos e pontuação flutuante.
  // Desenha os efeitos em sincronia com a tela apenas enquanto há efeitos ativos.
  function animateFX(ts = 0) {
    animFrame = 0;
    if (document.hidden) return;
    const frameScale = lastFxFrame
      ? Math.min(2, Math.max(0.25, (ts - lastFxFrame) / 16.667))
      : 1;
    lastFxFrame = ts;
    ctx.clearRect(0, 0, fxCssW, fxCssH); // tamanho em cache: sem leitura de layout por frame

    // Brasas de viewport: nascem na borda inferior da tela e cruzam até 70% da altura.
    // São elementos leves animados pelo compositor; não adicionam outro loop de canvas.
    if (stage.classList.contains("frenzy") && lastMove && performance.now() - lastMove >= 900 &&
      ambientEmberCount < (lite ? 3 : 7) && Math.random() < 0.055) {
      const ember = document.createElement("i");
      const size = 14 + Math.random() * 11;
      const height = size * (1.75 + Math.random() * 0.9);
      const drift = (Math.random() - 0.5) * Math.min(170, window.innerWidth * 0.38);
      const emberColor = Math.random() < 0.55 ? "#ff8a32" : "#ffd078";
      const tilt = (Math.random() - .5) * 38;
      ember.setAttribute("aria-hidden", "true");
      ember.style.cssText = "position:fixed;left:" + (Math.random() * window.innerWidth) +
        "px;bottom:-9px;width:" + size + "px;height:" + height +
        "px;border-radius:58% 42% 62% 38%;pointer-events:none;z-index:40;background:radial-gradient(ellipse at 48% 76%,#fffbd0 0%,#ffe18a 17%,"
        + emberColor + " 42%,#ff5a1f 72%,#c91e12 88%,transparent 100%);transform:rotate(" + tilt +
        "deg);box-shadow:0 0 14px 6px #ffb044dd,0 0 30px 12px #ff6422bb,0 0 54px 18px #ff9d3677,0 0 76px 22px #ff4b2433;will-change:transform,opacity;filter:blur(.25px);";
      document.body.appendChild(ember);
      ambientEmberCount++;
      const duration = 1900 + Math.random() * 950;
      const animation = ember.animate([
        { transform: "translate3d(0,0,0) scale(.58) rotate(" + (tilt - 8) + "deg)", opacity: 0 },
        { transform: "translate3d(" + drift * .22 + "px,-16vh,0) scale(1.28) rotate(" + (tilt + 9) + "deg)", opacity: 1, offset: .2 },
        { transform: "translate3d(" + drift + "px,-72vh,0) scale(.72) rotate(" + (tilt - 12) + "deg)", opacity: 0 }
      ], { duration, easing: "cubic-bezier(.18,.62,.32,1)", fill: "forwards" });
      animation.onfinish = () => {
        ember.remove();
        ambientEmberCount = Math.max(0, ambientEmberCount - 1);
      };
    }

    let shardWrite = 0;
    for (let i = 0; i < shards.length; i++) {
      const p = shards[i];
      p.x += p.vx * frameScale; p.y += p.vy * frameScale;
      const drag = Math.pow(0.986, frameScale);
      p.vx *= drag; p.vy = p.vy * drag + p.gravity * frameScale;
      p.rot += p.spin * frameScale; p.life -= frameScale;
      if (p.life <= 0) continue;
      shards[shardWrite++] = p;
      const sprite = getShardSprite(p.shape, p.color, p.size);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();
    }
    shards.length = shardWrite;
    let particleWrite = 0;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx * frameScale; p.y += p.vy * frameScale;
      const drag = Math.pow(p.drag, frameScale);
      p.vx *= drag; p.vy = p.vy * drag + p.gravity * frameScale;
      p.life -= frameScale;
      if (p.life <= 0) continue;
      particles[particleWrite++] = p;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      if (p.glyph) {
        ctx.fillStyle = p.color;
        ctx.font = "700 " + p.size + "px DM Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText(p.glyph, p.x, p.y);
      } else {
        const sprite = getParticleSprite(p.color, p.size);
        const drawSize = p.size * 3.2;
        ctx.drawImage(sprite, p.x - drawSize / 2, p.y - drawSize / 2, drawSize, drawSize);
      }
    }
    particles.length = particleWrite;
    let write = 0;
    for (let i = 0; i < floats.length; i++) {
      const f = floats[i];
      f.y -= 0.58 * frameScale;
      f.life -= frameScale;
      if (f.life <= 0) continue;
      floats[write++] = f;
      const progress = 1 - f.life / f.max;
      const palette = ["#f4ffff", "#b9faff", "#ffb9e8", "#ffe9a1"];
      const color = f.critical ? "#ffe27a" : palette[f.tier - 1];
      const size = 20 + f.tier * 3 + (f.critical ? 3 : 0);
      const pop = progress < 0.18
        ? 0.78 + (progress / 0.18) * 0.42
        : 1.2 - ((progress - 0.18) / 0.82) * 0.2;
      const alpha = progress < 0.68 ? 1 : Math.max(0, (1 - progress) / 0.32);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(f.x, f.y);
      ctx.scale(pop, pop);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.font = "900 " + size + "px Barlow Condensed, sans-serif";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#07111d";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(f.text, 0, 0);
      if (f.label) {
        ctx.font = "800 9px DM Mono, monospace";
        ctx.lineWidth = 3;
        ctx.strokeText(f.label, 0, -size * 0.78);
        ctx.fillStyle = "#ffe27a";
        ctx.fillText(f.label, 0, -size * 0.78);
      }
      ctx.restore();
    }
    floats.length = write;
    ctx.globalAlpha = 1;
    if (shards.length || particles.length || floats.length || stage.classList.contains("frenzy")) ensureFXAnimation();
    else lastFxFrame = 0;
  }
  // O brilho suave das partículas é rasterizado uma vez e reutilizado nos frames.
  function getParticleSprite(color, size) {
    const px = Math.max(2, Math.round(size)),
      key = color + ":" + px;
    if (particleSpriteCache.has(key)) return particleSpriteCache.get(key);
    const side = 32,
      sprite = document.createElement("canvas");
    sprite.width = side;
    sprite.height = side;
    const g = sprite.getContext("2d");
    const center = side / 2;
    const glow = g.createRadialGradient(center, center, 0, center, center, side / 2);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.16, color);
    glow.addColorStop(0.42, color);
    glow.addColorStop(1, "#" + "00000000");
    g.shadowBlur = 7;
    g.shadowColor = color;
    g.fillStyle = glow;
    g.beginPath();
    g.arc(center, center, 8, 0, Math.PI * 2);
    g.fill();
    particleSpriteCache.set(key, sprite);
    return sprite;
  }

  // O brilho dos fragmentos é rasterizado uma vez e reutilizado durante a animação.
  function getShardSprite(shape, color, size) {
    const px = Math.max(4, Math.round(size)),
      key = shape + ":" + color + ":" + px;
    if (shardSpriteCache.has(key)) return shardSpriteCache.get(key);
    const side = Math.ceil(px * 3.2 + 14),
      sprite = document.createElement("canvas");
    sprite.width = side;
    sprite.height = side;
    const g = sprite.getContext("2d");
    g.translate(side / 2, side / 2);
    g.shadowBlur = color === "#ffffff" ? 12 : 5;
    g.shadowColor = color;
    g.fillStyle = color;
    g.beginPath();
    if (shape === 0) {
      g.moveTo(-px, 0);
      g.lineTo(px * 0.7, -px * 0.55);
      g.lineTo(px * 0.35, px);
      g.closePath();
    } else if (shape === 1) {
      g.moveTo(-px * 0.7, -px * 0.6);
      g.lineTo(px, -px * 0.25);
      g.lineTo(px * 0.2, px * 0.8);
      g.closePath();
    } else g.rect(-px * 0.55, -px * 0.55, px * 1.1, px * 1.1);
    g.fill();
    shardSpriteCache.set(key, sprite);
    return sprite;
  }
  // Feedback visual e bônus das sequências de combinações.
  function showCombo() {
    banner.classList.remove("show");
    for (const animation of banner.getAnimations()) animation.cancel();
    banner.firstElementChild.textContent = "COMBO ×" + combo;
    comboLabel.textContent =
      combo >= 8 ? "UNSTOPPABLE" : combo >= 5 ? "OVERDRIVE" : "CHAIN REACTION";
    banner.classList.add("show");
  }
  function cyberBonus(points) {
    const bonus = Math.max(10, Math.round(points * 0.25));
    score += bonus;
    updateUI();
    floatScore(fxCssW * 0.5, fxCssH * 0.28, bonus);
    statusEl.textContent = "DATA UPLINK: BÔNUS +" + bonus;
  }
  function shake(hard, freezeAtImpact = false) {
    const frozen = getComputedStyle(stage).transform;
    if (cameraHoldTimer) clearTimeout(cameraHoldTimer);
    if (cameraAnimation) cameraAnimation.cancel();
    stage.style.transform = frozen === "none" ? "" : frozen;
    const intensity = 1 + Math.max(0, combo - 1) * 0.24;
    const distance = (hard ? 9 : 5.5) * intensity;
    const angle = (hard ? 0.72 : 0.38) * intensity;
    const from = stage.style.transform || "translate3d(0,0,0) rotate(0deg)";
    cameraAnimation = stage.animate([
      { transform: from },
      { transform: "translate3d(" + (-distance) + "px," + (distance * .34) + "px,0) rotate(" + (-angle) + "deg)", offset: .16 },
      { transform: "translate3d(" + (distance * .86) + "px," + (-distance * .28) + "px,0) rotate(" + (angle * .82) + "deg)", offset: .34 },
      { transform: "translate3d(" + (-distance * .58) + "px," + (-distance * .18) + "px,0) rotate(" + (-angle * .72) + "deg)", offset: .52 },
      { transform: "translate3d(" + (distance * .38) + "px," + (distance * .22) + "px,0) rotate(" + (angle * .42) + "deg)", offset: .72 },
      { transform: "translate3d(0,0,0) rotate(0deg)" }
    ], { duration: Math.min(900, (hard ? 650 : 480) + combo * 24), easing: "cubic-bezier(.16,.82,.22,1)" });
    cameraAnimation.onfinish = () => { stage.style.transform = ""; cameraAnimation = null; };
    stage.classList.add("shake");
    stage.classList.toggle("hard", hard);
    const lens = stage.querySelector(".camera-lens");
    if (lens) restartCssAnimation(lens, "impact-active");
    if (freezeAtImpact) {
      cameraHoldTimer = setTimeout(() => {
        if (!cameraAnimation) return;
        cameraAnimation.pause();
        const current = getComputedStyle(stage).transform;
        cameraAnimation.cancel();
        cameraAnimation = null;
        stage.style.transform = current === "none" ? "" : current;
      }, 260);
    } else {
      cameraHoldTimer = setTimeout(() => stage.classList.remove("shake", "hard"), 620);
    }
  }
  // No toque, as duas peças deslizam até se encontrar e só então viram a soma.
  const SLIDE_MS = lite ? 220 : 350;
  let pendingMerge = null;
  function flushMerge() {
    if (!pendingMerge) return;
    const { timer, finish } = pendingMerge;
    pendingMerge = null;
    clearTimeout(timer);
    finish();
  }
  function stageMerge(events, impact) {
    if (!cellBox || cellBox.length !== N * N) measureBoard();
    const parts = events.map((e) => {
      const index = e.r * N + e.c, node = tileNodes[index], to = cellBox[index];
      node.motionLayer.style.visibility = "hidden";
      const ghosts = [e.a, e.b].map((src) => {
        const ghost = document.createElement("div"),
          tile = document.createElement("div"),
          label = document.createElement("span");
        ghost.className = "tile-motion merge-ghost";
        tile.className = "tile " + (src.v <= 2048 ? "v" + src.v : "high");
        label.className = "tile-label";
        label.textContent = label.dataset.value = tile.dataset.value = String(src.v);
        tile.appendChild(label);
        ghost.appendChild(tile);
        boardCells[index].appendChild(ghost);
        const from = cellBox[src.r * N + src.c];
        ghost.animate(
          [{ transform: `translate(${from.x - to.x}px,${from.y - to.y}px)` }, { transform: "translate(0,0)" }],
          { duration: SLIDE_MS, easing: "cubic-bezier(.45,0,.75,.6)", fill: "both" },
        );
        return ghost;
      });
      return { e, index, node, ghosts };
    });
    const finish = () => {
      parts.forEach(({ e, index, node, ghosts }) => {
        ghosts.forEach((ghost) => ghost.remove());
        node.motionLayer.style.visibility = "";
        boardCells[index].classList.add("merge-heat");
        node.tile.classList.add("merge", "merge-impact", "merge-tier-" + mergeTier(e.value));
        if (e.critical) node.tile.classList.add("critical-merge");
      });
      impact();
    };
    pendingMerge = { finish, timer: setTimeout(flushMerge, SLIDE_MS) };
  }
  function animateTileMoves(moves, dir) {
    // Geometria vem do cache (measureBoard): nenhuma leitura de layout aqui.
    if (!cellBox || cellBox.length !== N * N) measureBoard();
    const readRect = (index) => cellBox[index];
    moves.forEach((m) => {
      const toIndex = m.to[0] * N + m.to[1];
      const fromIndex = m.from[0] * N + m.from[1];
      const cell = boardEl.children[toIndex],
        tile = cell && cell.querySelector(".tile-motion");
      if (!tile) return;
      const fr = readRect(fromIndex),
        to = readRect(toIndex);
      const dx = fr.x - to.x,
        dy = fr.y - to.y;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      tile.classList.add("sliding");
      // O movimento altera somente a posição. Escala aqui fazia as peças
      // parecerem achatadas enquanto o estado neighbor-electric estava ativo.
      const motion = tile.animate(
        [
          {
            transform: `translate(${dx}px,${dy}px)`,
            ...(lite ? {} : { filter: "brightness(1.25)" }),
          },
          {
            transform: `translate(${dx * 0.58}px,${dy * 0.58}px)`,
          },
          {
            transform: "translate(0,0)",
          },
          {
            transform: "translate(0,0)",
            ...(lite ? {} : { filter: "brightness(1)" }),
          },
        ],
        {
          duration: SLIDE_MS,
          easing: "cubic-bezier(.22,.78,.24,1)",
          fill: "none",
        },
      );
      let motionCleaned = false;
      const cleanTileMotion = () => {
        if (motionCleaned) return;
        motionCleaned = true;
        tile.classList.remove("sliding");
        tile.style.removeProperty("transform");
        tile.style.removeProperty("filter");
      };
      motion.onfinish = () => {
        cleanTileMotion();
        motion.cancel();
      };
      motion.oncancel = cleanTileMotion;
      const steps = 1;
      for (let i = 0; i < steps && particles.length < particleLimit; i++) {
        const t = i / (steps + 1);
        particles.push({
          x: fr.x + (to.x - fr.x) * t + fr.w / 2,
          y: fr.y + (to.y - fr.y) * t + fr.h / 2,
          vx: (Math.random() - 0.5) * 1.1,
          vy: (Math.random() - 0.5) * 1.1,
          life: 18 + Math.random() * 10,
          max: 28,
          size: 1 + Math.random() * 2,
          color: i % 2 ? "#7cf7dc" : "#fff0a8",
          gravity: 0.015,
          drag: 0.94,
        });
      }
    });
    ensureFXAnimation();
  }
  // Rastro cinético e impacto apenas para peças que realmente percorreram o tabuleiro.
  function animatePathAndImpact(moves, dir) {
    const leaders = new Map();
    moves.forEach((m) => {
      if (m.from[0] === m.to[0] && m.from[1] === m.to[1]) return;
      const horizontal = dir === "left" || dir === "right";
      const lane = horizontal ? m.to[0] : m.to[1];
      const edgeIndex = horizontal ? m.to[1] : m.to[0];
      const key = lane;
      const previous = leaders.get(key);
      if (!previous || (dir === "left" || dir === "up" ? edgeIndex < previous.edgeIndex : edgeIndex > previous.edgeIndex))
        leaders.set(key, { move: m, edgeIndex });
    });
    const tailClass = { left: "tail-right", right: "tail-left", up: "tail-bottom", down: "tail-top" }[dir];
    leaders.forEach(({ move: m }) => {
      const cell = boardEl.children[m.to[0] * N + m.to[1]];
      const tile = cell && cell.querySelector(".tile");
      if (!tile) return;
      tile.classList.add("path-neon", tailClass);
      const atWall = dir === "left" ? m.to[1] === 0 :
        dir === "right" ? m.to[1] === N - 1 :
        dir === "up" ? m.to[0] === 0 : m.to[0] === N - 1;
      if (atWall) {
        tile.classList.add("wall-impact");
        boardEl.classList.remove("wall-hit-left", "wall-hit-right", "wall-hit-top", "wall-hit-bottom");
        boardEl.classList.add("wall-hit-" + dir);
        setTimeout(() => boardEl.classList.remove("wall-hit-" + dir), 480);
      }
      setTimeout(() => tile.classList.remove("path-neon", "wall-impact", "tail-left", "tail-right", "tail-top", "tail-bottom"), 560);
    });
  }
  // Cenário cyberpunk: chuva digital, circuitos e eventos de fundo.
  function drawSpaceGrid(w, h, dpr) {
    const width = Math.round(w * dpr),
      height = Math.round(h * dpr);
    if (
      spaceGridCanvas &&
      width === spaceGridWidth &&
      height === spaceGridHeight &&
      dpr === spaceGridDpr
    )
      return;
    spaceGridCanvas = document.createElement("canvas");
    spaceGridCanvas.width = width;
    spaceGridCanvas.height = height;
    spaceGridWidth = width;
    spaceGridHeight = height;
    spaceGridDpr = dpr;
    const g = spaceGridCanvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 0.22;
    g.strokeStyle = "#00d9ff";
    g.lineWidth = 1;
    const horizon = h * 0.58;
    for (
      let i = mobilePerformance ? -7 : -12;
      i <= (mobilePerformance ? 7 : 12);
      i++
    ) {
      g.beginPath();
      g.moveTo(w / 2 + i * 9, horizon);
      g.lineTo(w / 2 + i * w * 0.12, h);
      g.stroke();
    }
    const rows = mobilePerformance ? 8 : 13;
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1),
        y = horizon + (h - horizon) * t * t;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  }
  // Background estático: desenhado uma vez; sem loop de animação ou chuva digital.
  function drawSpace() {
    if (document.hidden) return;
    const w = innerWidth, h = innerHeight, dpr = renderScale;
    if (spaceCanvas.width !== Math.round(w * dpr) || spaceCanvas.height !== Math.round(h * dpr)) {
      spaceCanvas.width = Math.round(w * dpr);
      spaceCanvas.height = Math.round(h * dpr);
    }
    spaceCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    spaceCtx.clearRect(0, 0, w, h);
    drawSpaceGrid(w, h, dpr);
    spaceCtx.drawImage(spaceGridCanvas, 0, 0, w, h);
    // Pequenos nós fixos preservam a identidade tecnológica sem custo por frame.
    spaceCtx.fillStyle = "#00eaff";
    spaceCtx.globalAlpha = 0.28;
    for (let i = 0; i < 8; i++) {
      const x = ((i * 137 + 53) % 997) / 997 * w;
      const y = ((i * 211 + 89) % 991) / 991 * h;
      spaceCtx.fillRect(x, y, 2, 2);
    }
    spaceCtx.globalAlpha = 1;
  }
  // Histórico do estado anterior e regras de movimentação.
  function snapshot() {
    history.push({
      grid: clone(grid),
      score,
      combo,
      turn,
    });
    if (history.length > 30) history.shift();
  }
  // Calcula e aplica um movimento completo, incluindo merges e combos.
  function move(dir) {
    if (!gameStarted || busy || overlay.classList.contains("open")) return;
    flushMerge(); // um novo gesto conclui a fusão anterior na hora
    const next = empty(),
      merged = [],
      events = [],
      tileMoves = [];
    let moved = false,
      gained = 0;
    const lines = [];
    for (let i = 0; i < N; i++) {
      const line = [];
      for (let j = 0; j < N; j++) {
        let r, c;
        if (dir === "left") {
          r = i;
          c = j;
        } else if (dir === "right") {
          r = i;
          c = N - 1 - j;
        } else if (dir === "up") {
          r = j;
          c = i;
        } else {
          r = N - 1 - j;
          c = i;
        }
        line.push({
          r,
          c,
          v: grid[r][c],
        });
      }
      lines.push(line);
    }
    lines.forEach((line) => {
      const vals = line.filter((x) => x.v);
      let out = [],
        k = 0;
      while (k < vals.length) {
        const a = vals[k],
          b = vals[k + 1];
        if (b && a.v === b.v) {
          const value = a.v * 2;
          const reward = mergeReward(value);
          const event = { a, b, value, reward: reward.points, critical: reward.critical };
          out.push({ v: value, from: [a, b], merged: true, event });
          gained += reward.points;
          events.push(event);
          k += 2;
        } else {
          out.push({
            v: a.v,
            from: [a],
            merged: false,
          });
          k++;
        }
      }
      out.forEach((item, index) => {
        const dest = line[index];
        next[dest.r][dest.c] = item.v;
        item.from.forEach((src) => {
          if (src.r !== dest.r || src.c !== dest.c) moved = true;
        });
        const movingSource =
          item.from.find((src) => src.r !== dest.r || src.c !== dest.c) ||
          item.from[0];
        tileMoves.push({
          from: [movingSource.r, movingSource.c],
          to: [dest.r, dest.c],
        });
        if (item.merged) {
          item.event.r = dest.r;
          item.event.c = dest.c;
          merged.push({ r: dest.r, c: dest.c, value: item.v, critical: item.event.critical });
        }

      });
    });
    if (!moved) {
      statusEl.textContent = "SEM MOVIMENTO";
      playBlockedMoveGlitch(dir);
      return;
    }
    // O relógio de repouso reinicia a cada movimento realmente aplicado.
    lastMove = performance.now();
    // Qualquer movimento válido dissipa rapidamente a fumaça do resfriamento.
    if (stage.classList.contains("combo-cooling")) {
      stage.classList.remove("combo-cooling");
      boardEl.classList.remove("combo-cooling");
      if (comboCoolingTimer) clearTimeout(comboCoolingTimer);
      comboCoolingTimer = 0;
    }
    const previousMatchCells = matchingCellKeys(grid);
    snapshot();
    grid = next;
    score += gained;
    turn++;
    const hadMerge = events.length > 0;
    // Feedback háptico curto; alguns navegadores/dispositivos não oferecem Vibration API.
    if (hadMerge && typeof navigator.vibrate === "function") {
      try { navigator.vibrate(events.length > 1 ? [18, 28, 18] : 18); } catch (_) {}
    }
    if (hadMerge) { combo += 1; comboGraceUsed = false; }
    else if (moved && combo >= 3 && !comboGraceUsed) { comboGraceUsed = true; }
    else { combo = 0; comboGraceUsed = false; }
    const playImpactEffects = () => {
      // Agrupa leituras geométricas: vários merges no mesmo turno não
      // devem provocar leituras repetidas de layout no caminho crítico do toque.
      const mergeLayout = events.length ? {
        stageRect: stage.getBoundingClientRect(),
        scoreRect: scoreEl.getBoundingClientRect(),
      } : null;
      const mergeCenters = new Map();
      events.forEach((e) => {
        const key = e.r + ":" + e.c;
        if (!mergeCenters.has(key)) mergeCenters.set(key, cellCenter(e.r, e.c));
        const dp = mergeCenters.get(key);
        explodeBlock(dp.x, dp.y, e.value);
        floatScore(dp.x, dp.y, e.reward, e.value, e.critical);
        feedScore(dp.x, dp.y, mergeLayout);
      });
    };
    if (!lite) playImpactEffects();
    addTile();
    render(lite ? [] : merged, previousMatchCells);
    animateTileMoves(tileMoves, dir);
    animatePathAndImpact(tileMoves, dir);
    updateUI();
    statusEl.textContent = hadMerge
      ? "FUSÃO DETECTADA"
      : "MOVIMENTO REGISTRADO";
    const hit = () => {
      stage.classList.remove("merge-flash");
      requestAnimationFrame(() => stage.classList.add("merge-flash"));
      shake(combo >= 3 || events.length > 1 || events.some((e) => e.value >= 64), true);
    };
    if (hadMerge) {
      if (lite) stageMerge(events, () => { playImpactEffects(); hit(); });
      else hit();
      if (combo >= 2) {
        showCombo();
        cyberBonus(gained);
      }
    } else if (moved) {
      shake(false, false);
    }
    if (combo >= 3) stage.style.setProperty("--frenzy", "1");
    // Cutscene de primeira vez na run (64/128/256/512). Se a partida acabou
    // nessa mesma jogada, o game over espera a cena terminar.
    prefetchCutscenes();
    const fresh = cutscenesToPlay(events);
    if (fresh.length) queueCutscenes(fresh);
    else if (!canMove()) setTimeout(startGameOver, 350);
  }
  function cutscenesReduced() {
    return (
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      new URLSearchParams(location.search).get("cutscenes") === "off"
    );
  }
  // Valores que acabaram de ser criados por merge e ainda não tiveram cena nesta run.
  function cutscenesToPlay(events) {
    const out = [];
    events.forEach((e) => {
      if (CUTSCENES[e.value] && !cutscenesSeen.has(e.value)) {
        cutscenesSeen.add(e.value); // marca na hora: nunca repete na mesma run
        if (!out.includes(e.value)) out.push(e.value);
      }
    });
    return cutscenesReduced() ? [] : out.sort((a, b) => a - b);
  }
  function queueCutscenes(values) {
    cutsceneQueue.push(...values);
    busy = true; // trava o input até a cena acabar
    if (cutsceneActive || cutsceneStartTimer) return;
    // Espera a animação do merge terminar antes de cobrir a tela.
    cutsceneStartTimer = setTimeout(() => {
      cutsceneStartTimer = 0;
      runNextCutscene();
    }, 750);
  }
  function runNextCutscene() {
    const value = cutsceneQueue.shift();
    if (value === undefined) return endCutscenes();
    const layer = document.getElementById("cutsceneLayer"),
      frame = document.getElementById("cutsceneFrame");
    cutsceneActive = true;
    document.body.classList.add("cutscene-on");
    layer.hidden = false;
    if (lite) return playCutsceneVideo(layer, frame, value);
    frame.onload = () => layer.classList.add("is-ready");
    frame.src = CUTSCENES[value].src;
    cutsceneTimer = setTimeout(finishCutscene, CUTSCENES[value].ms);
  }
  let cutsceneVideo = null;
  const videoSrc = (value) =>
    CUTSCENES[value].src.replace("cutscenes/", "cutscenes/video/").replace(".html", ".mp4");
  // No celular a cena é um vídeo gravado (tools/gravar-cutscenes.js): só reproduzir.
  function playCutsceneVideo(layer, frame, value) {
    if (!cutsceneVideo) {
      cutsceneVideo = document.createElement("video");
      cutsceneVideo.muted = true;
      cutsceneVideo.playsInline = true;
      cutsceneVideo.preload = "auto";
      layer.insertBefore(cutsceneVideo, frame);
    }
    frame.hidden = true;
    cutsceneVideo.hidden = false;
    cutsceneVideo.onplaying = () => {
      layer.classList.add("is-ready");
      clearTimeout(cutsceneTimer); // rede lenta não corta a cena no meio
      cutsceneTimer = setTimeout(finishCutscene, CUTSCENES[value].ms + 8000);
    };
    cutsceneVideo.onended = cutsceneVideo.onerror = finishCutscene;
    cutsceneVideo.src = videoSrc(value);
    cutsceneTimer = setTimeout(finishCutscene, 8000);
    cutsceneVideo.play().catch(finishCutscene);
  }
  function stopCutsceneVideo() {
    if (!cutsceneVideo) return;
    cutsceneVideo.onplaying = cutsceneVideo.onended = cutsceneVideo.onerror = null;
    cutsceneVideo.pause();
    cutsceneVideo.removeAttribute("src");
    cutsceneVideo.load();
    cutsceneVideo.hidden = true;
  }
  // Baixa o vídeo com antecedência, quando o tabuleiro chega na metade do marco.
  const prefetchedCutscenes = new Set();
  function prefetchCutscenes() {
    if (!lite || cutscenesReduced()) return;
    const top = Math.max(...grid.flat());
    Object.keys(CUTSCENES).map(Number).forEach((value) => {
      if (top * 2 < value || prefetchedCutscenes.has(value)) return;
      prefetchedCutscenes.add(value);
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.href = videoSrc(value);
      document.head.appendChild(link);
    });
  }
  function finishCutscene() {
    if (!cutsceneActive) return;
    clearTimeout(cutsceneTimer);
    const layer = document.getElementById("cutsceneLayer"),
      frame = document.getElementById("cutsceneFrame");
    layer.classList.remove("is-ready");
    cutsceneActive = false;
    cutsceneCleanTimer = setTimeout(() => {
      cutsceneCleanTimer = 0;
      frame.onload = null;
      frame.src = "about:blank"; // destrói o loop da cena
      stopCutsceneVideo();
      layer.hidden = true;
      runNextCutscene();
    }, 320);
  }
  function endCutscenes() {
    document.body.classList.remove("cutscene-on");
    busy = false;
    if (!canMove()) setTimeout(startGameOver, 250);
  }
  // Nova run: esquece o que já foi visto e encerra qualquer cena em andamento.
  function resetCutscenes() {
    cutscenesSeen.clear();
    cutsceneQueue.length = 0;
    clearTimeout(cutsceneTimer);
    clearTimeout(cutsceneStartTimer);
    clearTimeout(cutsceneCleanTimer);
    cutsceneStartTimer = cutsceneCleanTimer = 0;
    cutsceneActive = false;
    stopCutsceneVideo();
    const layer = document.getElementById("cutsceneLayer"),
      frame = document.getElementById("cutsceneFrame");
    if (layer) {
      layer.classList.remove("is-ready");
      layer.hidden = true;
      frame.onload = null;
      frame.src = "about:blank";
    }
    document.body.classList.remove("cutscene-on");
  }
  document.getElementById("cutsceneSkip")?.addEventListener("click", finishCutscene);
  document.addEventListener("keydown", (e) => {
    if (cutsceneActive && e.key === "Escape") finishCutscene();
  });
  // Captura e armazenamento local do resultado da partida.
  function makeRunPrint() {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1350;
    const g = c.getContext("2d");
    const bg = g.createLinearGradient(0, 0, 1080, 1350);
    bg.addColorStop(0, "#101b31");
    bg.addColorStop(0.55, "#090d19");
    bg.addColorStop(1, "#1b1029");
    g.fillStyle = bg;
    g.fillRect(0, 0, 1080, 1350);
    g.strokeStyle = "rgba(0,238,255,.12)";
    g.lineWidth = 1;
    for (let x = 0; x < 1080; x += 34) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 1350);
      g.stroke();
    }
    for (let y = 0; y < 1350; y += 34) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(1080, y);
      g.stroke();
    }
    g.fillStyle = "#7cf7dc";
    g.font = "600 27px monospace";
    g.fillText("NEURAL GRID  /  2048", 78, 92);
    g.fillStyle = "#f3f6ff";
    g.font = "900 112px Arial";
    g.fillText("GAME OVER", 72, 230);
    g.fillStyle = "#7cf7dc";
    g.font = "600 25px monospace";
    g.fillText("FINAL SCORE", 80, 315);
    g.fillStyle = "#ffffff";
    g.font = "900 116px Arial";
    g.fillText(String(score), 76, 435, 920);
    g.fillStyle = "#9ba9c5";
    g.font = "600 24px monospace";
    g.fillText("BEST  " + best + "     ·     COMBO  ×" + combo, 82, 490, 920);
    const size = 176,
      gap = 14,
      left = (1080 - (size * 4 + gap * 3)) / 2,
      top = 520;
    g.fillStyle = "rgba(255,255,255,.07)";
    g.beginPath();
    g.roundRect(
      left - 17,
      top - 17,
      size * 4 + gap * 3 + 34,
      size * 4 + gap * 3 + 34,
      28,
    );
    g.fill();
    const colors = {
      2: "#dce8ed",
      4: "#b5e8e1",
      8: "#72e4cf",
      16: "#48c8d8",
      32: "#4b9de7",
      64: "#5668ed",
      128: "#a36be9",
      256: "#d45fd3",
      512: "#f15b9c",
      1024: "#ff875f",
      2048: "#ffe27a",
    };
    for (let r = 0; r < 4; r++)
      for (let col = 0; col < 4; col++) {
        const x = left + col * (size + gap),
          y = top + r * (size + gap),
          v = grid[r][col];
        g.fillStyle = v ? colors[v] || "#ffb45f" : "#252d42";
        g.beginPath();
        g.roundRect(x, y, size, size, 18);
        g.fill();
        if (v) {
          g.fillStyle = v >= 32 ? "#fff" : "#101522";
          let fontSize = v >= 1024 ? 55 : v >= 128 ? 65 : 82;
          const tileLabel = String(v);
          while (fontSize > 34) {
            g.font = "900 " + fontSize + "px Arial";
            if (g.measureText(tileLabel).width <= size - 24) break;
            fontSize -= 4;
          }
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(tileLabel, x + size / 2, y + size / 2, size - 18);
          g.textAlign = "left";
          g.textBaseline = "alphabetic";
        }
      }
    g.fillStyle = "#7cf7dc";
    g.font = "600 22px monospace";
    g.fillText("HOW FAR CAN YOU GET?", 80, 1302);
    g.fillStyle = "#7c879e";
    g.font = "18px monospace";
    g.fillText("2048 IMPACT EDITION  ·  KEEP PUSHING", 80, 1328);
    return c.toDataURL("image/jpeg", 0.88);
  }
  function saveRunPrint() {
    const data = makeRunPrint(),
      item = {
        id: Date.now(),
        score,
        best,
        combo,
        date: new Date().toLocaleString("pt-BR"),
        data,
      };
    lastPrint = item;
    runPreview.src = data;
    let items = [];
    try {
      items = JSON.parse(localStorage.getItem(PRINTS_KEY) || "[]");
    } catch (e) {}
    items.unshift(item);
    items = items.slice(0, 12);
    try {
      localStorage.setItem(PRINTS_KEY, JSON.stringify(items));
    } catch (e) {
      items = items.slice(0, 4);
      try {
        localStorage.setItem(PRINTS_KEY, JSON.stringify(items));
      } catch (e) {}
    }
  }
  let rankingRowsCache = [];
  let playerRankPosition = null;
  const PLAYER_CODE_KEY = "impact2048-player-code";
  const PLAYER_CODE = (() => {
    let code = localStorage.getItem(PLAYER_CODE_KEY);
    if (!/^\d{5}$/.test(code || "")) {
      code = String(10000 + Math.floor(Math.random() * 90000));
      localStorage.setItem(PLAYER_CODE_KEY, code);
    }
    return code;
  })();
  const PLAYER_COUNTRY = (() => {
    const parts = (navigator.language || "pt-BR").split("-");
    const region = parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "BR";
    return /^[A-Z]{2}$/.test(region) ? region : "BR";
  })();
  const countryNames = new Intl.DisplayNames(["pt-BR"], { type: "region" });
  const legacyCountryCodes = {
    "BRASIL": "BR", "BRAZIL": "BR", "ESTADOS UNIDOS": "US", "UNITED STATES": "US",
    "EUA": "US", "US": "US", "PORTUGAL": "PT", "REINO UNIDO": "GB",
    "UNITED KINGDOM": "GB", "CANADA": "CA", "CANADÁ": "CA", "ARGENTINA": "AR",
    "CHILE": "CL", "MEXICO": "MX", "MÉXICO": "MX", "ESPANHA": "ES",
    "SPAIN": "ES", "FRANÇA": "FR", "FRANCE": "FR", "ALEMANHA": "DE",
    "GERMANY": "DE", "ITALIA": "IT", "ITÁLIA": "IT", "JAPAO": "JP", "JAPÃO": "JP"
  };
  function normalizedCountry(code) {
    const raw = String(code || "").trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(raw)) return raw;
    // Compatibilidade com valores antigos: locale (pt-BR), bandeira emoji
    // e nomes legados com sufixos/acentos.
    const locale = raw.match(/^[A-Z]{2}[-_]([A-Z]{2})$/);
    if (locale) return locale[1];
    const regional = Array.from(raw).filter((char) => {
      const cp = char.codePointAt(0);
      return cp >= 0x1F1E6 && cp <= 0x1F1FF;
    });
    if (regional.length === 2) {
      return regional.map((char) => String.fromCharCode(char.codePointAt(0) - 0x1F1E6 + 65)).join("");
    }
    if (legacyCountryCodes[raw]) return legacyCountryCodes[raw];
    const compact = raw.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").replace(/[^A-Z ]/g, "").trim();
    return legacyCountryCodes[compact] || "";
  }
  function rowCountry(row) {
    return normalizedCountry(row.country_code || row.country || row.country_name || row.countryName);
  }
  const preloadedFlagCodes = new Set();
  async function preloadRankingFlags(rows) {
    const pending = [];
    [...new Set(rows.map(rowCountry).filter(Boolean))].forEach((code) => {
      if (preloadedFlagCodes.has(code)) return;
      preloadedFlagCodes.add(code);
      const flag = new Image();
      flag.decoding = "async";
      const ready = new Promise((resolve) => {
        flag.onload = resolve;
        flag.onerror = resolve;
      });
      flag.src = "https://flagcdn.com/w40/" + code.toLowerCase() + ".png";
      if (flag.complete) pending.push(Promise.resolve());
      else pending.push(ready);
    });
    await Promise.all(pending);
  }
  let rankingLoaded = false;
  let rankingPreloadPromise = null;
  function renderBootRanking(rows) {
    const host = document.getElementById("bootRankList");
    if (!host) return;
    host.replaceChildren();
    let info = document.getElementById("bootRivalryInfo");
    if (!info) {
      info = document.createElement("div");
      info.id = "bootRivalryInfo";
      info.className = "boot-rivalry-info";
      host.parentElement.appendChild(info);
    }
    rows.slice(0, 3).forEach((row, index) => {
      const item = document.createElement("div");
      item.className = "boot-rank-row rank-top-" + (index + 1);
      const flag = document.createElement("span");
      flag.className = "boot-rank-flag";
      flag.innerHTML = flagMarkup(rowCountry(row));
      const name = document.createElement("strong");
      name.textContent = row.nickname || "PLAYER";
      const points = document.createElement("small");
      points.textContent = Number(row.score || 0).toLocaleString("pt-BR");
      item.append(flag, name, points);
      host.append(item);
    });
    if (!rows.length) host.innerHTML = '<span class="boot-rank-empty">Aguardando primeiros registros</span>';
  }
  async function preloadLeaderboardOnce() {
    if (rankingPreloadPromise) return rankingPreloadPromise;
    rankingPreloadPromise = (async () => {
      const response = await fetch(
        SUPABASE_URL + "/rest/v1/leaderboard?select=*&order=score.desc,created_at.asc&limit=50",
        { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } },
      );
      if (!response.ok) throw new Error("Ranking HTTP " + response.status);
      rankingRowsCache = await response.json();
      rankingLoaded = true;
      await preloadRankingFlags(rankingRowsCache);
      renderBootRanking(rankingRowsCache);
      prepareRivalryTargets(rankingRowsCache);
      if (rankList) renderRankingRows(rankList, rankingRowsCache, false);
      return rankingRowsCache;
    })().catch((error) => {
      console.warn("Pré-carregamento do ranking indisponível:", error);
      renderBootRanking([]);
      rankingPreloadPromise = null;
      return [];
    });
    return rankingPreloadPromise;
  }
  function countryName(code) {
    const value = normalizedCountry(code);
    return value ? countryNames.of(value) : "País não informado";
  }
  function flagMarkup(code) {
    const value = normalizedCountry(code);
    if (!value) return '<span class="rank-country-flag rank-country-unknown" title="País não informado" aria-label="País não informado">🌐</span>';
    const label = countryName(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    return '<button type="button" class="rank-country-flag" data-country="' + value + '" title="' + label + '" aria-label="' + label + '" aria-expanded="false"><img src="https://flagcdn.com/w40/' + value.toLowerCase() + '.png" srcset="https://flagcdn.com/w80/' + value.toLowerCase() + '.png 2x" alt="" loading="lazy" /></button>';
  }
  function localPlayerCode(row) {
    const savedName = localStorage.getItem("impact2048-nickname");
    return row.player_code || (row._pending || (savedName && row.nickname === savedName) ? PLAYER_CODE : "");
  }
  function nicknameIsOffensive(value) {
    return Boolean(window.ImpactNicknameFilter?.isOffensive(value));
  }
  function updateNicknameCounter() {
    const input = document.getElementById("playerNickname");
    const counter = document.getElementById("nicknameCounter");
    if (!input || !counter) return;
    const total = input.value.length;
    const max = Number(input.maxLength) || 16;
    counter.textContent = total + "/" + max;
    counter.classList.toggle("near-limit", max - total <= 3);
  }
  function showNicknameWarning(show) {
    const warning = document.getElementById("nicknameWarning");
    if (warning) warning.hidden = !show;
    const button = document.getElementById("submitScore");
    if (button) button.disabled = show;
    const input = document.getElementById("playerNickname");
    if (input) {
      input.classList.toggle("nickname-offensive", show);
      input.setAttribute("aria-invalid", String(show));
    }
  }
  function startGameOver() {
    if (overlay.classList.contains("open") || continueOverlay.classList.contains("open")) return;
    scoreSubmitted = false;
    playerRankPosition = null;
    document.getElementById("rankSubmitStatus").textContent = "";
    document.getElementById("playerNickname").value =
      localStorage.getItem("impact2048-nickname") || "";
    updateNicknameCounter();
    showNicknameWarning(nicknameIsOffensive(document.getElementById("playerNickname").value));
    document.getElementById("playerNickname").disabled = false;
    document.getElementById("submitScore").textContent =
      "ENVIAR PONTUAÇÃO AO RANKING ↗";
    document.getElementById("endTitle").textContent = "GAME OVER";
    document.getElementById("endText").textContent =
      "Você chegou a " +
      score.toLocaleString("pt-BR") +
      " pontos. Veja sua posição no ranking e envie seu resultado.";
    document.getElementById("gameOverRankPosition").textContent =
      "Calculando sua posição...";
    saveRunPrint();
    playGameOverSequence();
  }
  let gameOverSequenceTimers = [];
  function spawnGameOverEmbers(host) {
    host.querySelector(".gameover-embers")?.remove();
    const layer = document.createElement("div");
    layer.className = "gameover-embers";
    layer.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 12; i++) {
      const ember = document.createElement("i");
      ember.style.left = (5 + ((i * 37) % 90)) + "%";
      ember.style.bottom = (2 + ((i * 13) % 17)) + "%";
      ember.style.animationDelay = (-((i * .37) % 2.2)) + "s";
      ember.style.animationDuration = (1.8 + (i % 4) * .35) + "s";
      ember.style.setProperty("--ember-drift", ((i % 2 ? 1 : -1) * (10 + (i % 5) * 7)) + "px");
      layer.appendChild(ember);
    }
    host.appendChild(layer);
  }
  function playGameOverSequence() {
    gameOverSequenceTimers.forEach(clearTimeout);
    gameOverSequenceTimers = [];
    let splash = document.getElementById("gameOverSplash");
    if (!splash) {
      splash = document.createElement("div");
      splash.id = "gameOverSplash";
      splash.className = "gameover-splash";
      splash.textContent = "GAME OVER";
      document.body.appendChild(splash);
    }
    splash.classList.remove("show", "impact");
    document.body.classList.remove("gameover-cinematic", "gameover-yellow");
    spawnGameOverEmbers(splash);
    void splash.offsetWidth;
    document.body.classList.add("gameover-cinematic");
    splash.classList.add("show");
    gameOverSequenceTimers.push(setTimeout(() => {
      splash.classList.add("impact");
      stage.classList.add("gameover-shock");
    }, 1000));
    gameOverSequenceTimers.push(setTimeout(() => {
      splash.classList.remove("show");
      splash.querySelector(".gameover-embers")?.remove();
      document.body.classList.add("gameover-yellow");
      stage.classList.remove("gameover-shock");
      if (continueUsed) showFinalGameOver();
      else {
        continueOverlay.classList.add("open");
        selectContinueOption(0);
        window.setTimeout(() => window.scrollTo({ top: Math.max(0, document.getElementById("board").getBoundingClientRect().top + window.scrollY - (window.innerHeight - document.getElementById("board").offsetHeight) / 2), behavior: "smooth" }), 80);
      }
    }, 1550));
  }
  function showFinalGameOver() {
    document.body.classList.remove("gameover-cinematic", "gameover-yellow");
    document.getElementById("gameOverSplash")?.classList.remove("show", "impact");
    continueOverlay.classList.remove("open");
    overlay.classList.add("open");
    loadRanking();
    document.getElementById("submitScore").classList.add("crosshair-selected");
    window.setTimeout(() => {
      const nicknameInput = document.getElementById("playerNickname");
      if (nicknameInput && !nicknameInput.disabled) {
        nicknameInput.focus({ preventScroll: true });
        nicknameInput.select();
      }
    }, 80);
  }
  async function continueAfterReward() {
    if (continueUsed || !history.length) {
      continueStatus.textContent = "Não há jogada anterior disponível.";
      return;
    }
    const provider = window.ImpactAds;
    if (!provider || typeof provider.showRewarded !== "function") {
      continueStatus.textContent = "Anúncios recompensados ainda não estão conectados.";
      return;
    }
    continueButton.disabled = true;
    continueStatus.textContent = "Carregando anúncio...";
    try {
      const result = await provider.showRewarded({ placement: "continue" });
      if (!(result === true || (result && result.rewarded === true))) {
        continueStatus.textContent = "Anúncio não concluído. Sua partida continua pausada.";
        return;
      }
      const previous = history.pop();
      grid = clone(previous.grid);
      score = previous.score;
      combo = previous.combo;
      turn = previous.turn;
      continueUsed = true;
      busy = false;
      shards = [];
      particles = [];
      floats = [];
      continueOverlay.classList.remove("open");
      render();
      updateUI(true);
      statusEl.textContent = "ÚLTIMA JOGADA DESFEITA · CONTINUE!";
    } catch (error) {
      console.error("Rewarded ad failed:", error);
      continueStatus.textContent = "Não foi possível carregar o anúncio. Tente novamente.";
    } finally {
      continueButton.disabled = false;
    }
  }
  const giveUpButton = document.getElementById("giveUp");
  const continueChoices = [continueButton, giveUpButton];
  let selectedContinueOption = 0;
  function selectContinueOption(index) {
    selectedContinueOption = (index + continueChoices.length) % continueChoices.length;
    continueChoices.forEach((button, i) => {
      button.classList.toggle("crosshair-selected", i === selectedContinueOption);
      button.setAttribute("aria-pressed", String(i === selectedContinueOption));
    });
  }
  giveUpButton.addEventListener("click", showFinalGameOver);
  continueButton.addEventListener("click", continueAfterReward);
  let outsideContinueRestarting = false;
  continueOverlay.addEventListener("click", (event) => {
    const index = continueChoices.indexOf(event.target.closest("button"));
    if (index >= 0) {
      selectContinueOption(index);
      return;
    }
    if (event.target !== continueOverlay || outsideContinueRestarting) return;
    outsideContinueRestarting = true;
    continueOverlay.classList.add("outside-glitch");
    stage.classList.add("outside-glitch");
    window.setTimeout(() => {
      continueOverlay.classList.remove("outside-glitch");
      stage.classList.remove("outside-glitch");
      document.body.classList.remove("gameover-cinematic", "gameover-yellow");
      outsideContinueRestarting = false;
      init();
    }, 480);
  });
  // Ranking global: leitura, renderização e envio ao Supabase.
  function renderRankingRows(container, rows, includePending) {
    container.innerHTML = "";
    const list = rows.slice();
    if (includePending) {
      const pending = {
        nickname:
          document.getElementById("playerNickname").value.trim() || "VOCÊ",
        score,
        best,
        combo,
        _pending: true,
      };
      const index = list.findIndex((row) => Number(row.score) < score);
      if (index < 0) list.push(pending);
      else list.splice(index, 0, pending);
    }
    if (!list.length) {
      container.innerHTML =
        '<p class="empty-gallery">Ainda não há pontuações. Seja o primeiro!</p>';
      return;
    }
    list.slice(0, 50).forEach((row, index) => {
      const item = document.createElement("div");
      item.className = "rank-row" + (row._pending ? " rank-row-pending" : "") +
        (index < 3 ? " rank-top-" + (index + 1) : "");
      const posWrap = document.createElement("span");
      posWrap.className = "rank-place-wrap";
      const flagHolder = document.createElement("span");
      flagHolder.innerHTML = flagMarkup(rowCountry(row) || (row._pending ? PLAYER_COUNTRY : ""));
      const pos = document.createElement("span");
      pos.className = "rank-position";
      pos.textContent =
        "#" +
        (row._pending && playerRankPosition ? playerRankPosition : index + 1);
      const player = document.createElement("div");
      player.className = "rank-player";
      const name = document.createElement("strong");
      name.textContent = row.nickname;
      const detail = document.createElement("small");
      detail.textContent = row._pending
        ? "SUA PONTUAÇÃO · " +
          Number(row.score).toLocaleString("pt-BR") +
          " PONTOS"
        : "RECORDE " +
          Number(row.best || 0).toLocaleString("pt-BR") +
          " · COMBO ×" +
          Number(row.combo || 0);
      const playerCode = localPlayerCode(row);
      if (playerCode) detail.textContent += " · ID " + playerCode;
      player.append(name, detail);
      posWrap.append(flagHolder.firstElementChild, pos);
      const points = document.createElement("strong");
      points.className = "rank-points";
      points.textContent = Number(row.score).toLocaleString("pt-BR");
      item.append(posWrap, player, points);
      container.append(item);
    });
    if (includePending && playerRankPosition > 50) {
      const item = document.createElement("div");
      item.className = "rank-row rank-row-pending";
      item.innerHTML =
        '<span class="rank-place-wrap"><span class="rank-country-flag">' +
        flagMarkup(PLAYER_COUNTRY) +
        '</span><span class="rank-position">#' +
        playerRankPosition +
        '</span></span><div class="rank-player"><strong></strong><small>SUA PONTUAÇÃO · ID ' +
        PLAYER_CODE +
        '</small></div><strong class="rank-points">' +
        Number(score).toLocaleString("pt-BR") +
        "</strong>";
      item.querySelector(".rank-player strong").textContent =
        document.getElementById("playerNickname").value.trim() || "VOCÊ";
      container.append(item);
    }
  }
  function renderGameOverRanking() {
    renderRankingRows(
      document.getElementById("gameOverRankList"),
      rankingRowsCache,
      !scoreSubmitted,
    );
  }
  async function submitCurrentScore() {
    if (scoreSubmitted) return;
    const input = document.getElementById("playerNickname"),
      nickname = input.value.trim(),
      button = document.getElementById("submitScore"),
      status = document.getElementById("rankSubmitStatus");
    if (nicknameIsOffensive(nickname)) {
      showNicknameWarning(true);
      showProfanityToast();
      status.textContent = "Este apelido não pode ser registrado. Escolha outro, sem palavrões.";
      input.focus();
      return;
    }
    if (
      nickname.length < 2 ||
      nickname.length > 16 ||
      !/^[A-Za-z0-9À-ÿ _-]+$/.test(nickname) ||
      nicknameIsOffensive(nickname)
    ) {
      status.textContent = nicknameIsOffensive(nickname)
        ? "Escolha outro apelido, sem palavras ofensivas."
        : "Use 2 a 16 caracteres: letras, números, espaço, _ ou -.";
      showNicknameWarning(nicknameIsOffensive(nickname));
      return;
    }
    button.disabled = true;
    button.textContent = "ENVIANDO...";
    status.textContent = "Registrando sua pontuação...";
    try {
      const payload = {
        nickname, score, best, combo,
        country_code: PLAYER_COUNTRY,
        country: PLAYER_COUNTRY,
        player_code: PLAYER_CODE,
      };
      const postHeaders = {
        apikey: SUPABASE_KEY,
        Authorization: "Bearer " + SUPABASE_KEY,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      };
      let response = await fetch(SUPABASE_URL + "/rest/v1/leaderboard", {
        method: "POST", headers: postHeaders, body: JSON.stringify(payload),
      });
      for (let attempt = 0; !response.ok && attempt < 3; attempt++) {
        const detail = await response.text();
        const missing = ["country_code", "country", "player_code"]
          .find((field) => new RegExp(field, "i").test(detail));
        if (!missing || !(missing in payload)) throw new Error(detail || "HTTP " + response.status);
        delete payload[missing];
        response = await fetch(SUPABASE_URL + "/rest/v1/leaderboard", {
          method: "POST", headers: postHeaders, body: JSON.stringify(payload),
        });
      }
      if (!response.ok) throw new Error("HTTP " + response.status);
      localStorage.setItem("impact2048-nickname", nickname);
      showNicknameWarning(false);
      scoreSubmitted = true;
      init();
    } catch (error) {
      console.error("Falha ao enviar pontuação:", error);
      status.textContent =
        "Não foi possível enviar. Verifique a conexão e tente novamente.";
      button.disabled = false;
      button.textContent = "TENTAR NOVAMENTE ↗";
    }
  }
  async function loadRanking(forceRefresh = false) {
    const list = document.getElementById("gameOverRankList");
    const headers = { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY };
    if (!rankingLoaded || forceRefresh) {
      list.innerHTML = '<p class="empty-gallery">Carregando ranking global...</p>';
      try {
        const response = await fetch(
          SUPABASE_URL + "/rest/v1/leaderboard?select=*&order=score.desc,created_at.asc&limit=50",
          { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } },
        );
        if (!response.ok) throw new Error("Ranking HTTP " + response.status);
        rankingRowsCache = await response.json();
        rankingLoaded = true;
        await preloadRankingFlags(rankingRowsCache);
        renderBootRanking(rankingRowsCache);
        prepareRivalryTargets(rankingRowsCache);
        if (rankList) renderRankingRows(rankList, rankingRowsCache, false);
      } catch (error) {
        console.error("Falha ao carregar ranking:", error);
        list.innerHTML = '<p class="empty-gallery">Não foi possível carregar o ranking. Tente novamente.</p>';
        document.getElementById("gameOverRankPosition").textContent = "Ranking indisponível no momento.";
        return;
      }
    }
    renderGameOverRanking();
    if (rankList) renderRankingRows(rankList, rankingRowsCache, false);
    // A contagem da posição é independente: se falhar, a lista continua visível.
    try {
      const countResponse = await fetch(
        SUPABASE_URL +
          "/rest/v1/leaderboard?select=id&score=gt." +
          encodeURIComponent(score),
        {
          headers: {
            ...headers,
            Prefer: "count=exact",
            Range: "0-0",
          },
        },
      );
      const range = countResponse.headers.get("content-range") || "";
      const countText = range.split("/").pop();
      if (
        countResponse.ok &&
        countText &&
        countText !== "*" &&
        Number.isFinite(Number(countText))
      )
        playerRankPosition = Number(countText) + 1;
    } catch (error) {
      console.warn("Não foi possível calcular a posição exata:", error);
    }
    const position = document.getElementById("gameOverRankPosition");
    position.textContent = playerRankPosition
      ? "SUA POSIÇÃO ESTIMADA: #" +
        playerRankPosition +
        " · " +
        score.toLocaleString("pt-BR") +
        " PONTOS"
      : "SUA PONTUAÇÃO: " +
        score.toLocaleString("pt-BR") +
        " PONTOS · POSIÇÃO NÃO CALCULADA";
    renderGameOverRanking();
  }
  // Ações de compartilhamento e galeria de prints.
  function downloadPrint(item = lastPrint) {
    if (!item) return;
    const a = document.createElement("a");
    a.href = item.data;
    a.download = "2048-game-over-" + item.score + ".jpg";
    a.click();
  }
  async function sharePrint() {
    if (!lastPrint) return;
    if (!navigator.share || !navigator.canShare) {
      downloadPrint();
      return;
    }
    try {
      const response = await fetch(lastPrint.data);
      const blob = await response.blob();
      const file = new File([blob], "2048-game-over.jpg", {
        type: "image/jpeg",
      });
      if (!navigator.canShare({ files: [file] })) {
        downloadPrint();
        return;
      }
      await navigator.share({
        files: [file],
        title: "Minha partida no 2048",
        text: "Olha até onde cheguei no 2048!",
      });
    } catch (error) {
      // Cancelar a folha de compartilhamento não deve disparar um download surpresa.
      if (error?.name !== "AbortError") downloadPrint();
    }
  }
  function renderGallery() {
    let items = [];
    try {
      items = JSON.parse(localStorage.getItem(PRINTS_KEY) || "[]");
    } catch (e) {}
    galleryEl.innerHTML = "";
    if (!items.length) {
      galleryEl.innerHTML =
        '<p class="empty-gallery">Nenhum print salvo ainda. Termine uma partida para registrar seu resultado.</p>';
      return;
    }
    items.forEach((item) => {
      const card = document.createElement("div");
      card.className = "print-card";
      const img = document.createElement("img");
      img.src = item.data;
      img.alt = "Partida com " + item.score + " pontos";
      const info = document.createElement("div");
      info.className = "print-info";
      const scoreText = document.createElement("strong");
      scoreText.textContent =
        Number(item.score).toLocaleString("pt-BR") + " PTS";
      const dateText = document.createElement("small");
      dateText.textContent = item.date || "";
      const btn = document.createElement("button");
      btn.className = "tool";
      btn.textContent = "↓ SALVAR";
      btn.addEventListener("click", () => downloadPrint(item));
      info.append(scoreText, dateText, btn);
      card.append(img, info);
      galleryEl.append(card);
    });
  }
  // Verifica se ainda existe algum movimento possível.
  function canMove() {
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        if (!grid[r][c]) return true;
        if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
        if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
      }
    return false;
  }
  // Confirmações, modais e configuração dos controles.
  let confirmAction = null;
  const confirmMenu = document.getElementById("confirmMenu");
  const confirmChoices = [
    document.getElementById("confirmCancel"),
    document.getElementById("confirmAccept"),
  ];
  let selectedConfirmOption = 0;
  function selectConfirmOption(index) {
    selectedConfirmOption = (index + confirmChoices.length) % confirmChoices.length;
    confirmChoices.forEach((button, i) => {
      button.classList.toggle("crosshair-selected", i === selectedConfirmOption);
      button.setAttribute("aria-pressed", String(i === selectedConfirmOption));
    });
  }
  function showConfirm(message, action) {
    document.getElementById("confirmMessage").textContent = message;
    confirmAction = action;
    confirmMenu.hidden = false;
    selectConfirmOption(0);
  }
  function hideConfirm() {
    confirmMenu.hidden = true;
    confirmAction = null;
  }
  confirmChoices[0].addEventListener("click", hideConfirm);
  confirmChoices[1].addEventListener("click", () => {
    const action = confirmAction;
    hideConfirm();
    if (action) action();
  });
  confirmMenu.addEventListener("click", (e) => e.stopPropagation());
  document
    .getElementById("new")
    .addEventListener("click", () =>
      showConfirm("Tem certeza que deseja reiniciar o jogo?", init),
    );
  function closeGameOver() {
    if (!overlay.classList.contains("open")) return;
    showConfirm(
      scoreSubmitted
        ? "Deseja fechar esta tela e começar uma nova partida?"
        : "Tem certeza que deseja descartar sua pontuação?",
      init,
    );
  }
  [...document.querySelectorAll(".overlay")].forEach((layer) => {
    layer.addEventListener("click", (e) => {
      if (e.target !== layer) return;
      if (layer === overlay) closeGameOver();
      else if (layer !== continueOverlay) {
        layer.classList.remove("open");
        if (layer === rankingOverlay) stopRankingEmbers();
      }
    });
    const close = layer.querySelector(".modal-close");
    if (close)
      close.addEventListener("click", () => {
        if (layer === overlay) closeGameOver();
        else {
          layer.classList.remove("open");
          if (layer === rankingOverlay) stopRankingEmbers();
        }
      });
  });
  let devCodeBuffer = "";
  const DEV_THREAT_CODE = "KALI2048";
  let cedillaCodeCount = 0;
  let cedillaCodeTimer = 0;
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.target.closest?.("input,textarea,select,[contenteditable=true]")) return;
    if (event.key === "ç" || event.key === "Ç") {
      cedillaCodeCount += 1;
      if (cedillaCodeTimer) clearTimeout(cedillaCodeTimer);
      cedillaCodeTimer = window.setTimeout(() => { cedillaCodeCount = 0; cedillaCodeTimer = 0; }, 1800);
      if (cedillaCodeCount >= 5) {
        cedillaCodeCount = 0;
        if (cedillaCodeTimer) clearTimeout(cedillaCodeTimer);
        cedillaCodeTimer = 0;
        const newGameButton = document.getElementById("new");
        const pointerOnNewGame = !!newGameButton?.matches(":hover");
        if (pointerOnNewGame) {
          score = 1;
          busy = false;
          startGameOver();
          statusEl.textContent = "PROTOCOLO Ç · ENCERRAMENTO RÁPIDO";
        } else {
          const nextThreat = rivalryTargets.find((target) => !rivalryFired.has(target.id) && target.trigger > score);
          if (nextThreat) {
            score = nextThreat.trigger;
            updateUI(true);
            statusEl.textContent = "PROTOCOLO Ç · AMEAÇA " + nextThreat.trigger.toLocaleString("pt-BR");
          } else {
            showProfanityToast();
            statusEl.textContent = "NENHUMA AMEAÇA PENDENTE";
          }
        }
      }
      return;
    }
    if (event.key.length !== 1) return;
    cedillaCodeCount = 0;
    if (cedillaCodeTimer) clearTimeout(cedillaCodeTimer);
    cedillaCodeTimer = 0;
    devCodeBuffer = (devCodeBuffer + event.key.toUpperCase()).slice(-DEV_THREAT_CODE.length);
    if (devCodeBuffer !== DEV_THREAT_CODE) return;
    devCodeBuffer = "";
    const nextThreat = rivalryTargets.find((target) => !rivalryFired.has(target.id) && target.trigger > score);
    if (!nextThreat) { statusEl.textContent = "NENHUMA AMEAÇA PENDENTE"; return; }
    score = nextThreat.trigger; updateUI(true);
    statusEl.textContent = "PROTOCOLO DEV · AMEAÇA " + nextThreat.trigger.toLocaleString("pt-BR");
  });
  document.getElementById("playAgain").addEventListener("click", init);
  document
    .getElementById("submitScore")
    .addEventListener("click", submitCurrentScore);
  document.getElementById("playerNickname").addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitCurrentScore();
  });
  document.getElementById("playerNickname").addEventListener("input", (event) => {
    updateNicknameCounter();
    const offensive = nicknameIsOffensive(event.target.value);
    showNicknameWarning(offensive);
    if (offensive) {
      showProfanityToast();
      const field = event.target;
      field.classList.remove("nickname-shake");
      void field.offsetWidth;
      field.classList.add("nickname-shake");
    } else {
      event.target.classList.remove("nickname-shake");
    }
    renderGameOverRanking();
    if (!document.getElementById("submitScore").disabled) {
      document.getElementById("submitScore").classList.add("crosshair-selected");
    }
  });
  const gameOverActionButtons = [
    document.getElementById("submitScore"),
    document.getElementById("playAgain"),
    document.getElementById("savePrint"),
    document.getElementById("sharePrint"),
  ];
  function selectGameOverAction(index) {
    const available = gameOverActionButtons
      .map((button, i) => ({ button, i }))
      .filter((item) => !item.button.disabled);
    if (!available.length) return;
    const chosen = available.find((item) => item.i === index) || available[0];
    gameOverActionButtons.forEach((button) => button.classList.remove("crosshair-selected"));
    chosen.button.classList.add("crosshair-selected");
  }
  function moveGameOverSelection(direction) {
    const available = gameOverActionButtons
      .map((button, i) => ({ button, i }))
      .filter((item) => !item.button.disabled);
    if (!available.length) return;
    const current = available.findIndex((item) => item.button.classList.contains("crosshair-selected"));
    const next = (current + direction + available.length) % available.length;
    selectGameOverAction(available[next].i);
  }
  overlay.addEventListener("click", (event) => {
    const button = event.target.closest(".tool");
    const index = gameOverActionButtons.indexOf(button);
    if (index >= 0 && !button.disabled) selectGameOverAction(index);
  });
  [rankList, document.getElementById("gameOverRankList")].forEach((host) => {
    host.addEventListener("click", (event) => {
      const flag = event.target.closest(".rank-country-flag[data-country]");
      host.querySelectorAll(".rank-country-flag[aria-expanded='true']").forEach((item) => {
        if (item !== flag) { item.setAttribute("aria-expanded", "false"); item.classList.remove("tooltip-open"); }
      });
      if (flag) {
        const open = flag.getAttribute("aria-expanded") === "true";
        flag.setAttribute("aria-expanded", String(!open));
        flag.classList.toggle("tooltip-open", !open);
      }
    });
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".rank-country-flag")) {
      rankList.querySelectorAll(".rank-country-flag[aria-expanded='true']").forEach((item) => {
        item.setAttribute("aria-expanded", "false");
        item.classList.remove("tooltip-open");
      });
    }
  });
  document.getElementById("ranking").addEventListener("click", () => {
    loadRanking();
    rankingOverlay.classList.add("open");
    spawnRankingEmbers();
  });
  document
    .getElementById("refreshRanking")
    .addEventListener("click", () => loadRanking(true));
  document
    .getElementById("savePrint")
    .addEventListener("click", () => downloadPrint());
  document.getElementById("sharePrint").addEventListener("click", sharePrint);
  document.getElementById("prints").addEventListener("click", () => {
    overlay.classList.remove("open");
    renderGallery();
    galleryOverlay.classList.add("open");
  });
  document.addEventListener("keydown", (e) => {
    if (!confirmMenu.hidden) {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        selectConfirmOption(selectedConfirmOption + (["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1));
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        confirmChoices[selectedConfirmOption].click();
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        hideConfirm();
        return;
      }
      return;
    }
    if (overlay.classList.contains("open") &&
        !e.target.closest?.('input,textarea,select,[contenteditable="true"]')) {
      if (["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        const direction = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1;
        moveGameOverSelection(direction);
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const selected = gameOverActionButtons.find((button) => button.classList.contains("crosshair-selected") && !button.disabled);
        selected?.click();
        return;
      }
      return;
    }
    if (continueOverlay.classList.contains("open")) {
      if (["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"].includes(e.key)) {
        e.preventDefault();
        selectContinueOption(selectedContinueOption + (["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1));
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const chosen = continueChoices[selectedContinueOption];
        continueOverlay.classList.add("continue-confirming");
        window.setTimeout(() => {
          continueOverlay.classList.remove("continue-confirming");
          chosen.click();
        }, 260);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        selectContinueOption(1);
        return;
      }
      return;
    }
    const target = e.target;
    if (
      target &&
      (target.matches?.("input,textarea,select") ||
        target.isContentEditable ||
        target.closest?.('[contenteditable="true"]'))
    )
      return;
    const map = {
      ArrowLeft: "left",
      a: "left",
      A: "left",
      ArrowRight: "right",
      d: "right",
      D: "right",
      ArrowUp: "up",
      w: "up",
      W: "up",
      ArrowDown: "down",
      s: "down",
      S: "down",
    };
    if (map[e.key]) {
      e.preventDefault();
      move(map[e.key]);
    }
  });
  let start = null;
  const SWIPE_THRESHOLD = 12;
  function finishSwipe(e) {
    if (!start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_THRESHOLD) return false;
    const direction = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? "right" : "left")
      : (dy > 0 ? "down" : "up");
    start = null;
    // Processa no próprio evento: sem esperar o próximo requestAnimationFrame.
    move(direction);
    return true;
  }
  // O gesto pode começar em qualquer lugar da tela, menos em botões e janelas.
  const swipeBlocked = (target) =>
    target.closest?.("input,textarea,select,.overlay,#cutsceneLayer") ||
    !confirmMenu.hidden ||
    document.querySelector(".overlay.open");
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" && e.pointerType !== "pen") return;
    if (start || swipeBlocked(e.target)) return;
    start = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  }, { passive: true });
  document.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.pointerId) return;
    finishSwipe(e);
  }, { passive: true });
  document.addEventListener("pointerup", (e) => {
    finishSwipe(e);
    if (start && e.pointerId === start.pointerId) start = null;
  }, { passive: true });
  document.addEventListener("pointercancel", (e) => {
    if (start && e.pointerId === start.pointerId) start = null;
  });
  window.addEventListener("blur", () => { start = null; });
  const stageResizeObserver = new ResizeObserver(() => {
    measureBoard();
    resizeCanvas();
    ensureFXAnimation();
  });
  stageResizeObserver.observe(stage);
  window.addEventListener("resize", () => {
    measureBoard();
    resizeCanvas();
    spaceGridWidth = 0;
    drawSpace();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      ensureFXAnimation();
      drawSpace();
    }
  });
  // A partida só fica interativa depois de fontes, imagens e primeiro frame estarem prontos.
  async function bootGame() {
    const loader = document.getElementById("bootLoader");
    const startedAt = performance.now();
    const minDisplayTime = 350;
    if (lite) ensureRivalryOverlay(); // decodifica as caveiras antes da partida
    const imagesReady = Promise.all(
      [...document.images].map((img) => {
        if (img.complete) return Promise.resolve();
        if (img.decode) return img.decode().catch(() => {});
        return new Promise((resolve) => {
          img.addEventListener("load", resolve, { once: true });
          img.addEventListener("error", resolve, { once: true });
        });
      }),
    );
    try {
      const rankingReady = preloadLeaderboardOnce();
      await Promise.all([
        document.fonts.ready,
        imagesReady,
        Promise.race([rankingReady, new Promise((resolve) => setTimeout(resolve, 1250))]),
      ]);
      resizeCanvas();
      drawSpace();
      ensureFXAnimation();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const remaining = minDisplayTime - (performance.now() - startedAt);
      if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
    } catch (error) {
      console.error("Falha na preparação inicial:", error);
      resizeCanvas();
      drawSpace();
    } finally {
      loader.classList.add("is-leaving");
      document.body.classList.add("display-choice-blackout");
      window.setTimeout(() => {
        initialBootComplete = true;
        document.getElementById("fullscreenPrompt")?.classList.add("open");
        window.setTimeout(() => {
          document.body.classList.remove("display-choice-blackout");
          playStartGlitch();
        }, 720);
      }, 520);
    }
  }
  const fullscreenPrompt = document.getElementById("fullscreenPrompt");
  function beginGameAfterDisplayChoice() {
    if (gameStarted) return;
    gameStarted = true;
    const loader = document.getElementById("bootLoader");
    document.body.classList.add("display-choice-blackout");
    fullscreenPrompt.classList.remove("open");
    loader.querySelector(".boot-kicker").textContent = "NEURAL GRID / LAUNCH SEQUENCE";
    loader.querySelector(".boot-content p").textContent = "INICIALIZANDO SUA PARTIDA";
    loader.classList.remove("is-leaving");
    loader.classList.add("is-launching");
    window.setTimeout(() => {
      init();
      statusEl.textContent = "DESLIZE PARA COMEÇAR";
      // Preview visual isolado: permite revisar cada identidade sem jogar até o marco do ranking.
      const skullPreview = new URLSearchParams(window.location.search).get("skullPreview");
      const skullPreviewTargets = {
        group: { type: "group", title: "AMEAÇA ENCONTRADA", subtitle: "2 JOGADORES NO SEU ALCANCE", rating: 1200 },
        top10: { type: "top10", title: "TOP 10 NO RADAR", subtitle: "VOCÊ ESTÁ PRESTES A INVADIR O TOP 10" },
        top3: { type: "top3", title: "O PÓDIO ESTÁ AO ALCANCE", subtitle: "MAIS UM AVANÇO E VOCÊ DISPUTA O TOP 3" },
        top1: { type: "top1", title: "O TRONO ESTÁ EM RISCO", subtitle: "O PRIMEIRO LUGAR SENTIU SUA PRESENÇA" }
      };
      // Pré-visualização de cutscene: abra o jogo com ?cutscenePreview=64 (ou 128, 256, 512).
      const cutscenePreview = Number(new URLSearchParams(window.location.search).get("cutscenePreview"));
      if (CUTSCENES[cutscenePreview]) window.setTimeout(() => queueCutscenes([cutscenePreview]), 1200);
      if (skullPreviewTargets[skullPreview]) {
        window.setTimeout(() => playRivalryAlert(skullPreviewTargets[skullPreview]), 950);
      }
      window.setTimeout(() => {
        loader.classList.add("is-leaving");
        loader.classList.remove("is-launching");
        document.body.classList.remove("display-choice-blackout");
      }, 420);
    }, 680);
  }
  document.getElementById("skipFullscreen").addEventListener("click", beginGameAfterDisplayChoice);
  document.getElementById("enableFullscreen").addEventListener("click", async () => {
    const status = document.getElementById("fullscreenStatus");
    try {
      fullscreenPrompt.querySelector(".fullscreen-modal")?.classList.add("is-launching");
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      beginGameAfterDisplayChoice();
    } catch (error) {
      status.textContent = "TELA CHEIA NÃO DISPONÍVEL NESTE NAVEGADOR. PRESSIONE ENTER PARA TENTAR NOVAMENTE OU CONTINUE EM JANELA.";
    }
  });
  const fullscreenChoices = [document.getElementById("enableFullscreen"), document.getElementById("skipFullscreen")];
  let selectedFullscreenChoice = 0;
  function selectFullscreenChoice(index) {
    selectedFullscreenChoice = (index + fullscreenChoices.length) % fullscreenChoices.length;
    fullscreenChoices.forEach((button, i) => {
      button.classList.toggle("crosshair-selected", i === selectedFullscreenChoice);
      button.setAttribute("aria-pressed", String(i === selectedFullscreenChoice));
    });
  }
  fullscreenChoices.forEach((button, i) => button.addEventListener("pointerenter", () => selectFullscreenChoice(i)));
  selectFullscreenChoice(0);
  document.addEventListener("keydown", (event) => {
    if (!fullscreenPrompt.classList.contains("open")) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      selectFullscreenChoice(selectedFullscreenChoice + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      fullscreenChoices[selectedFullscreenChoice].click();
    } else if (event.key === "Escape") {
      event.preventDefault();
      beginGameAfterDisplayChoice();
    }
  });

  // Ponteiro de brasa com rastro limitado: só é criado em dispositivos com mouse.
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const emberCursor = document.createElement("i");
    emberCursor.className = "ember-cursor";
    emberCursor.setAttribute("aria-hidden", "true");
    document.body.appendChild(emberCursor);
    let lastTrailAt = 0;
    let trailCount = 0;
    document.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      emberCursor.classList.add("visible");
      emberCursor.style.transform = "translate3d(" + (event.clientX - 4) + "px," + (event.clientY - 4) + "px,0)";
      const now = performance.now();
      if (now - lastTrailAt < 34 || trailCount >= 9) return;
      lastTrailAt = now;
      const spark = document.createElement("i");
      spark.className = "ember-cursor-trail";
      spark.setAttribute("aria-hidden", "true");
      spark.style.setProperty("--x", (event.clientX - 2) + "px");
      spark.style.setProperty("--y", (event.clientY - 2) + "px");
      spark.style.transform = "translate3d(" + (event.clientX - 2) + "px," + (event.clientY - 2) + "px,0)";
      document.body.appendChild(spark);
      trailCount++;
      spark.addEventListener("animationend", () => {
        spark.remove();
        trailCount = Math.max(0, trailCount - 1);
      }, { once: true });
    }, { passive: true });
    document.addEventListener("pointerleave", () => emberCursor.classList.remove("visible"));
    document.addEventListener("pointerenter", () => emberCursor.classList.add("visible"));
  }

  bootGame();
})();
