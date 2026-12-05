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
  const particleLimit = mobilePerformance ? 96 : 280;
  const shardLimit = mobilePerformance ? 56 : 144;
  let activeScoreFeeds = 0;
  const scoreEl = document.getElementById("score"),
    bestEl = document.getElementById("best"),
    scoreProgressFill = document.getElementById("scoreProgressFill"),
    comboEl = document.getElementById("comboReadout"),
    statusEl = document.getElementById("status"),
    banner = document.getElementById("comboBanner"),
    comboLabel = document.getElementById("comboLabel"),
    overlay = document.getElementById("overlay");
  const breakPrompt = document.getElementById("breakPrompt"),
    breakChargeIndicator = document.getElementById("breakChargeIndicator"),
    breakChargeCount = document.getElementById("breakChargeCount"),
    nuclearFlash = document.getElementById("nuclearFlash"),
    continueOverlay = document.getElementById("continueOverlay"),
    continueAdStatus = document.getElementById("continueAdStatus"),
    continueWithAdButton = document.getElementById("continueWithAd");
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
  let breakCharges = 0,
    breakPromptActive = false,
    breakPromptReadyAt = 0,
    breakPromptToken = 0,
    continueUsed = false,
    currentLanguage = (navigator.language || "pt-BR").toLowerCase().startsWith("en") ? "en" : "pt";
  const tr = (pt, en) => currentLanguage === "en" ? en : pt;
  function applyLanguage() {
    document.documentElement.lang = currentLanguage === "en" ? "en" : "pt-BR";
    document.getElementById("languageToggle").textContent = currentLanguage === "en" ? "PT" : "EN";
    document.getElementById("prints").textContent = "▧ " + tr("PRINTS", "PRINTS");
    document.getElementById("ranking").textContent = "🏆 " + tr("RANKING", "LEADERBOARD");
    document.getElementById("new").textContent = "NEW GAME ↗";
    document.getElementById("status").textContent = tr("DESLIZE PARA COMEÇAR", "SWIPE TO START");
    document.title = "2048 — Impact Edition";
    document.querySelector(".boot-content p").textContent = tr("CARREGANDO A GRADE NEURAL", "LOADING THE NEURAL GRID");
    document.querySelector(".boot-content small").textContent = "INITIALIZING VISUAL SYSTEMS";
    document.querySelector(".brand p").textContent = tr("SISTEMA CIBERNÉTICO · v2.048", "CYBERNETIC SYSTEM · v2.048");
    document.getElementById("confirmCancel").textContent = tr("CANCELAR", "CANCEL");
    document.getElementById("confirmAccept").textContent = tr("CONFIRMAR", "CONFIRM");
    document.querySelector(".rank-note").textContent = tr(
      "O ranking é público. Resultados enviados pelo navegador ainda podem ser manipulados.",
      "The leaderboard is public. Scores submitted from a browser can still be manipulated."
    );
    document.getElementById("comboReadout").textContent = "COMBO ×" + combo;
    const help = document.querySelector(".help");
    if (help) help.innerHTML = currentLanguage === "en"
      ? '<span>CONTROLS<br><span class="keys">← ↑ → ↓</span> or <span class="keys">W A S D</span></span><span style="text-align:right">MOBILE<br><span class="keys">SWIPE TO MOVE</span></span>'
      : '<span>CONTROLES<br><span class="keys">← ↑ → ↓</span> ou <span class="keys">W A S D</span></span><span style="text-align:right">MOBILE<br><span class="keys">DESLIZE NA DIREÇÃO</span></span>';
    document.querySelector(".gameover-ranking-title").textContent = tr("RANKING GLOBAL", "GLOBAL LEADERBOARD");
    document.querySelector('label[for="playerNickname"]').textContent = tr("SEU APELIDO NO RANKING", "YOUR LEADERBOARD NAME");
    document.getElementById("submitScore").textContent = tr("ENVIAR PONTUAÇÃO AO RANKING ↗", "SUBMIT SCORE ↗");
    document.getElementById("playAgain").textContent = tr("JOGAR NOVAMENTE ↗", "PLAY AGAIN ↗");
    document.getElementById("savePrint").textContent = tr("↓ SALVAR PRINT", "↓ SAVE SNAPSHOT");
    document.getElementById("sharePrint").textContent = tr("↗ COMPARTILHAR", "↗ SHARE");
    document.getElementById("continueWithAd").textContent = tr("▶ ASSISTIR ANÚNCIO · CONTINUAR", "▶ WATCH AD · CONTINUE");
    document.getElementById("giveUp").textContent = tr("✕ DESISTIR", "✕ GIVE UP");
    document.querySelector(".rank-modal h2").textContent = tr("RANKING GLOBAL", "GLOBAL RANKING");
    document.querySelector(".rank-modal p").textContent = tr("Os melhores resultados registrados no Neural Grid.", "The top scores recorded on Neural Grid.");
    document.getElementById("refreshRanking").textContent = tr("↻ ATUALIZAR", "↻ REFRESH");
    document.querySelector(".gallery-modal h2").textContent = tr("SEUS PRINTS", "YOUR SNAPSHOTS");
    document.querySelector(".gallery-modal p").textContent = tr("Seu histórico de melhores momentos.", "Your collection of best moments.");
    document.getElementById("playerNickname").placeholder = tr("Digite seu apelido", "Enter your name");
    document.querySelector(".continue-modal .over-kicker").textContent = tr("PARTIDA INTERROMPIDA · ÚLTIMA CHANCE", "RUN INTERRUPTED · LAST CHANCE");
    document.querySelector(".continue-modal p").textContent = tr("Assista a um anúncio recompensado para desfazer sua última jogada e continuar.", "Watch a rewarded ad to undo your last move and keep this run alive.");
    document.querySelector(".break-prompt-card small").textContent = tr("TOQUE EM UMA PEÇA PARA DESTRUÍ-LA", "TAP A TILE TO DESTROY IT");
    document.querySelector(".break-prompt-card em").textContent = tr("OU DESLIZE PARA GUARDAR A CARGA", "OR SWIPE TO BANK THE CHARGE");
  }
  document.getElementById("languageToggle").addEventListener("click", () => {
    currentLanguage = currentLanguage === "en" ? "pt" : "en";
    applyLanguage();
    updateUI(true);
  });
  applyLanguage();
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
    overlay.classList.remove("open");
    galleryOverlay.classList.remove("open");
    grid = empty();
    score = 0;
    displayedScore = 0;
    activeScoreFeeds = 0;
    if (scoreAnimFrame) cancelAnimationFrame(scoreAnimFrame);
    scoreAnimFrame = 0;
    combo = 0;
    turn = 0;
    history = [];
    breakCharges = 0;
    breakPromptActive = false;
    breakPromptToken++;
    continueUsed = false;
    breakPrompt.classList.remove("show");
    breakPrompt.setAttribute("aria-hidden", "true");
    document.body.classList.remove("nuclear-flash");
    stage.classList.remove("break-mode-active", "nuclear-blast");
    continueOverlay.classList.remove("open");
    breakChargeIndicator.hidden = true;
    shards = [];
    particles = [];
    floats = [];
    busy = false;
    overlay.classList.remove("open");
    addTile();
    addTile();
    render();
    updateUI();
    statusEl.textContent = tr("DESLIZE PARA COMEÇAR", "SWIPE TO START");
    stage.classList.remove("frenzy");
  }
  function restartCssAnimation(el, ...classNames) {
    el.classList.remove(...classNames);
    for (const animation of el.getAnimations()) animation.cancel();
    el.classList.add(...classNames);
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
    const progressRatio = best > 0 ? Math.min(0.7, (score / best) * 0.7) : 0;
    scoreProgressFill.style.transform = "scaleX(" + progressRatio + ")";
    comboEl.textContent = "COMBO ×" + combo;
    breakChargeCount.textContent = String(breakCharges);
    breakChargeIndicator.hidden = breakCharges <= 0;
    stage.classList.toggle("frenzy", combo >= 3);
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
  function cellCenter(r, c) {
    const cells = boardEl.children,
      rect = boardEl.getBoundingClientRect(),
      cell = cells[r * N + c].getBoundingClientRect();
    return {
      x: cell.left - rect.left + cell.width / 2,
      y: cell.top - rect.top + cell.height / 2,
    };
  }
  let fxWidth = 0,
    fxHeight = 0,
    fxDpr = 0; // Ajusta a resolução dos canvases ao tamanho visível do jogo.
  function resizeCanvas() {
    const rect = stage.getBoundingClientRect(),
      dpr = renderScale,
      w = Math.round(rect.width * dpr),
      h = Math.round(rect.height * dpr);
    if (w === fxWidth && h === fxHeight && dpr === fxDpr) return;
    fxWidth = w;
    fxHeight = h;
    fxDpr = dpr;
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
    const w = stage.clientWidth,
      h = stage.clientHeight;
    ctx.clearRect(0, 0, w, h);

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
    if (shards.length || particles.length || floats.length) ensureFXAnimation();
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
  function storeBreakPrompt() {
    if (!breakPromptActive) return;
    breakPromptActive = false;
    breakPrompt.classList.remove("show");
    breakPrompt.setAttribute("aria-hidden", "true");
    stage.classList.remove("break-mode-active");
    breakChargeIndicator.hidden = breakCharges <= 0;
  }
  function triggerBreakMode() {
    breakCharges++;
    breakPromptActive = true;
    breakPromptReadyAt = performance.now() + 760;
    const token = ++breakPromptToken;
    breakChargeCount.textContent = String(breakCharges);
    breakChargeIndicator.hidden = true;
    breakPrompt.setAttribute("aria-hidden", "false");
    breakPrompt.classList.add("show");
    stage.classList.add("break-mode-active");
    statusEl.textContent = tr("BREAK MODE · TOQUE EM UMA PEÇA OU DESLIZE PARA GUARDAR", "BREAK MODE · TAP A TILE OR SWIPE TO BANK");
    window.setTimeout(() => {
      if (breakPromptActive && token === breakPromptToken) storeBreakPrompt();
      updateUI(true);
    }, 2300);
  }
  function nuclearBlast(x, y, value) {
    stage.classList.remove("nuclear-blast");
    document.body.classList.remove("nuclear-flash");
    stage.classList.add("nuclear-blast");
    document.body.classList.add("nuclear-flash");
    const cells = [...boardEl.children];
    cells.forEach((cell) => {
      const angle = Math.random() * Math.PI * 2;
      cell.style.setProperty("--kick-x", (Math.cos(angle) * (3 + Math.random() * 6)).toFixed(1) + "px");
      cell.style.setProperty("--kick-y", (Math.sin(angle) * (3 + Math.random() * 6)).toFixed(1) + "px");
      cell.classList.remove("nuke-hit");
      cell.classList.add("nuke-hit");
    });
    explodeBlock(x, y, Math.max(16, value));
    burst(x, y, "#ffffff", mobilePerformance ? 18 : 36, 10);
    if (typeof navigator.vibrate === "function") {
      try { navigator.vibrate([42, 36, 68, 30, 95]); } catch (_) {}
    }
    window.setTimeout(() => {
      stage.classList.remove("nuclear-blast");
      document.body.classList.remove("nuclear-flash");
      cells.forEach((cell) => {
        cell.classList.remove("nuke-hit");
        cell.style.removeProperty("--kick-x");
        cell.style.removeProperty("--kick-y");
      });
    }, 920);
  }
  function breakTileAt(r, c) {
    if (!grid[r] || !grid[r][c] || breakCharges <= 0) return false;
    const value = grid[r][c], center = cellCenter(r, c);
    snapshot();
    grid[r][c] = 0;
    breakCharges--;
    render();
    updateUI();
    statusEl.textContent = tr("BLOCO DESTRUÍDO · GRADE REINICIADA", "TILE DESTROYED · GRID CLEARED");
    nuclearBlast(center.x, center.y, value);
    if (!canMove() && breakCharges <= 0) setTimeout(startGameOver, 980);
    return true;
  }
  function handleBoardTapAt(x, y) {
    const now = performance.now();
    if (breakPromptActive && now < breakPromptReadyAt) return true;
    const target = document.elementFromPoint(x, y);
    const cell = target && target.closest ? target.closest(".cell") : null;
    if (cell && boardEl.contains(cell)) {
      const r = Number(cell.dataset.r), c = Number(cell.dataset.c);
      if (breakPromptActive) storeBreakPrompt();
      if (breakCharges > 0 && grid[r] && grid[r][c]) {
        breakTileAt(r, c);
        return true;
      }
    } else if (breakPromptActive) {
      storeBreakPrompt();
      updateUI(true);
      return true;
    }
    return false;
  }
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
    const rect = stage.getBoundingClientRect();
    floatScore(rect.width * 0.5, rect.height * 0.28, bonus);
    statusEl.textContent = tr("DATA UPLINK: BÔNUS +", "DATA UPLINK: BONUS +") + bonus;
  }
  function shake(hard) {
    stage.classList.remove("shake", "hard");
    for (const animation of stage.getAnimations()) animation.cancel();
    stage.classList.add("shake");
    if (hard) stage.classList.add("hard");
    setTimeout(() => stage.classList.remove("shake", "hard"), 420);
  }
  function animateTileMoves(moves, dir) {
    const boardRect = boardEl.getBoundingClientRect();
    // Lê cada posição usada uma única vez, antes de iniciar qualquer animação.
    const rects = new Map();
    const readRect = (index) => {
      if (!rects.has(index)) rects.set(index, boardEl.children[index].getBoundingClientRect());
      return rects.get(index);
    };
    moves.forEach((m) => {
      const toIndex = m.to[0] * N + m.to[1];
      const fromIndex = m.from[0] * N + m.from[1];
      const cell = boardEl.children[toIndex],
        tile = cell && cell.querySelector(".tile-motion");
      if (!tile) return;
      const fr = readRect(fromIndex),
        to = readRect(toIndex);
      const dx = fr.left - to.left,
        dy = fr.top - to.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      tile.classList.add("sliding");
      // O movimento altera somente a posição. Escala aqui fazia as peças
      // parecerem achatadas enquanto o estado neighbor-electric estava ativo.
      const motion = tile.animate(
        [
          {
            transform: `translate(${dx}px,${dy}px)`,
            filter: "brightness(1.25)",
          },
          {
            transform: `translate(${dx * 0.58}px,${dy * 0.58}px)`,
          },
          {
            transform: "translate(0,0)",
          },
          {
            transform: "translate(0,0)",
            filter: "brightness(1)",
          },
        ],
        {
          duration: 260,
          easing: "cubic-bezier(.2,.85,.3,1)",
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
          x: fr.left - boardRect.left + (to.left - fr.left) * t + fr.width / 2,
          y: fr.top - boardRect.top + (to.top - fr.top) * t + fr.height / 2,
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
      breakCharges,
    });
    if (history.length > 30) history.shift();
  }
  // Calcula e aplica um movimento completo, incluindo merges e combos.
  function move(dir) {
    if (breakPromptActive) {
      if (performance.now() < breakPromptReadyAt) return;
      storeBreakPrompt();
      updateUI(true);
    }
    if (busy || overlay.classList.contains("open") || continueOverlay.classList.contains("open")) return;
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
      statusEl.textContent = tr("SEM MOVIMENTO", "NO MOVEMENT");
      return;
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
    combo = hadMerge ? combo + 1 : 0;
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
    addTile();
    render(merged, previousMatchCells);
    animateTileMoves(tileMoves, dir);
    animatePathAndImpact(tileMoves, dir);
    updateUI();
    statusEl.textContent = hadMerge
      ? tr("FUSÃO DETECTADA", "MERGE DETECTED")
      : tr("MOVIMENTO REGISTRADO", "MOVE REGISTERED");
    if (hadMerge) {
      shake(events.length > 1 || events.some((e) => e.value >= 64));
      if (combo >= 2) {
        showCombo();
        cyberBonus(gained);
      }
      if (combo >= 3 && combo % 3 === 0) triggerBreakMode();
    } else if (moved) shake(false);
    if (combo >= 3) stage.style.setProperty("--frenzy", "1");
    if (!canMove() && breakCharges <= 0) setTimeout(() => {
      if (!canMove() && breakCharges <= 0) startGameOver();
    }, 350);
  }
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
    g.fillText(String(score), 76, 435);
    g.fillStyle = "#9ba9c5";
    g.font = "600 24px monospace";
    g.fillText("BEST  " + best + "     ·     COMBO  ×" + combo, 82, 490);
    const size = 176,
      gap = 14,
      left = 74,
      top = 545;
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
          g.font = "900 " + (v >= 1024 ? 55 : v >= 128 ? 65 : 82) + "px Arial";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(String(v), x + size / 2, y + size / 2);
          g.textAlign = "left";
          g.textBaseline = "alphabetic";
        }
      }
    g.fillStyle = "#7cf7dc";
    g.font = "600 22px monospace";
    g.fillText("HOW FAR CAN YOU GET?", 80, 1395 - 70);
    g.fillStyle = "#7c879e";
    g.font = "18px monospace";
    g.fillText("2048 IMPACT EDITION  ·  KEEP PUSHING", 80, 1395 - 35);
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
  function startGameOver() {
    if (overlay.classList.contains("open")) return;
    scoreSubmitted = false;
    playerRankPosition = null;
    document.getElementById("rankSubmitStatus").textContent = "";
    document.getElementById("playerNickname").value =
      localStorage.getItem("impact2048-nickname") || "";
    document.getElementById("playerNickname").disabled = false;
    document.getElementById("submitScore").disabled = false;
    document.getElementById("submitScore").textContent =
      tr("ENVIAR PONTUAÇÃO AO RANKING ↗", "SUBMIT SCORE ↗");
    document.getElementById("endTitle").textContent = "GAME OVER";
    document.getElementById("endText").textContent =
      currentLanguage === "en"
        ? "You scored " + score.toLocaleString("en-US") + " points. Check your leaderboard position and submit your result."
        : "Você chegou a " + score.toLocaleString("pt-BR") + " pontos. Veja sua posição no ranking e envie seu resultado.";
    document.getElementById("gameOverRankPosition").textContent =
      tr("Calculando sua posição...", "Calculating your rank...");
    saveRunPrint();
    if (continueUsed) showFinalGameOver();
    else {
      continueAdStatus.textContent = "";
      continueOverlay.classList.add("open");
    }
  }
  function showFinalGameOver() {
    continueOverlay.classList.remove("open");
    overlay.classList.add("open");
    loadRanking();
  }
  async function continueAfterReward() {
    if (continueUsed || !history.length) {
      continueAdStatus.textContent = tr("Não há jogada anterior disponível.", "No previous move is available.");
      return;
    }
    const provider = window.ImpactAds;
    if (!provider || typeof provider.showRewarded !== "function") {
      continueAdStatus.textContent = tr("Anúncios recompensados ainda não foram configurados.", "Rewarded ads are not configured yet.");
      return;
    }
    continueWithAdButton.disabled = true;
    continueAdStatus.textContent = tr("Carregando anúncio...", "Loading rewarded ad...");
    try {
      const result = await provider.showRewarded({ placement: "continue" });
      const rewarded = result === true || (result && result.rewarded === true);
      if (!rewarded) {
        continueAdStatus.textContent = tr("Anúncio não concluído. Sua partida continua pausada.", "Ad not completed. Your run remains paused.");
        return;
      }
      const previous = history.pop();
      grid = clone(previous.grid);
      score = previous.score;
      combo = previous.combo;
      turn = previous.turn;
      breakCharges = previous.breakCharges || 0;
      continueUsed = true;
      breakPromptActive = false;
      breakPrompt.classList.remove("show");
      breakPrompt.setAttribute("aria-hidden", "true");
      stage.classList.remove("break-mode-active", "nuclear-blast");
      shards = [];
      particles = [];
      floats = [];
      busy = false;
      continueOverlay.classList.remove("open");
      overlay.classList.remove("open");
      render();
      updateUI(true);
      statusEl.textContent = tr("ÚLTIMA JOGADA DESFEITA · CONTINUE!", "LAST MOVE UNDONE · KEEP GOING!");
    } catch (error) {
      console.error("Rewarded ad failed:", error);
      continueAdStatus.textContent = tr("Não foi possível carregar o anúncio. Tente novamente.", "Could not load the ad. Please try again.");
    } finally {
      continueWithAdButton.disabled = false;
    }
  }
  document.getElementById("giveUp").addEventListener("click", showFinalGameOver);
  continueWithAdButton.addEventListener("click", continueAfterReward);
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
      container.innerHTML = currentLanguage === "en"
        ? '<p class="empty-gallery">No scores yet. Be the first!</p>'
        : '<p class="empty-gallery">Ainda não há pontuações. Seja o primeiro!</p>';
      return;
    }
    list.slice(0, 50).forEach((row, index) => {
      const item = document.createElement("div");
      item.className = "rank-row" + (row._pending ? " rank-row-pending" : "");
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
        ? (currentLanguage === "en" ? "YOUR SCORE · " : "SUA PONTUAÇÃO · ") +
          Number(row.score).toLocaleString(currentLanguage === "en" ? "en-US" : "pt-BR") +
          (currentLanguage === "en" ? " PTS" : " PONTOS")
        : (currentLanguage === "en" ? "BEST " : "RECORDE ") +
          Number(row.best || 0).toLocaleString(currentLanguage === "en" ? "en-US" : "pt-BR") +
          " · COMBO ×" +
          Number(row.combo || 0);
      player.append(name, detail);
      const points = document.createElement("strong");
      points.className = "rank-points";
      points.textContent = Number(row.score).toLocaleString("pt-BR");
      item.append(pos, player, points);
      container.append(item);
    });
    if (includePending && playerRankPosition > 50) {
      const item = document.createElement("div");
      item.className = "rank-row rank-row-pending";
      item.innerHTML =
        '<span class="rank-position">#' +
        playerRankPosition +
        '</span><div class="rank-player"><strong></strong><small>SUA PONTUAÇÃO</small></div><strong class="rank-points">' +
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
    if (
      nickname.length < 2 ||
      nickname.length > 16 ||
      !/^[A-Za-z0-9À-ÿ _-]+$/.test(nickname)
    ) {
      status.textContent = tr(
        "Use 2 a 16 caracteres: letras, números, espaço, _ ou -.",
        "Use 2–16 characters: letters, numbers, spaces, _ or -."
      );
      return;
    }
    button.disabled = true;
    button.textContent = "ENVIANDO...";
    status.textContent = "Registrando sua pontuação...";
    try {
      const response = await fetch(SUPABASE_URL + "/rest/v1/leaderboard", {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: "Bearer " + SUPABASE_KEY,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          nickname,
          score,
          best,
          combo,
        }),
      });
      if (!response.ok) {
        const detail = await response.text();
        throw new Error(detail || "HTTP " + response.status);
      }
      localStorage.setItem("impact2048-nickname", nickname);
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
  async function loadRanking() {
    const list = document.getElementById("gameOverRankList");
    list.innerHTML = currentLanguage === "en"
      ? '<p class="empty-gallery">Loading global leaderboard...</p>'
      : '<p class="empty-gallery">Carregando ranking global...</p>';
    const headers = {
      apikey: SUPABASE_KEY,
      Authorization: "Bearer " + SUPABASE_KEY,
    };
    try {
      const response = await fetch(
        SUPABASE_URL +
          "/rest/v1/leaderboard?select=nickname,score,best,combo,created_at&order=score.desc,created_at.asc&limit=50",
        {
          headers,
        },
      );
      if (!response.ok) throw new Error("Ranking HTTP " + response.status);
      rankingRowsCache = await response.json();
      renderGameOverRanking();
      if (rankList) renderRankingRows(rankList, rankingRowsCache, false);
    } catch (error) {
      console.error("Falha ao carregar ranking:", error);
      list.innerHTML = currentLanguage === "en"
        ? '<p class="empty-gallery">Could not load the leaderboard. Try again.</p>'
        : '<p class="empty-gallery">Não foi possível carregar o ranking. Tente novamente.</p>';
      document.getElementById("gameOverRankPosition").textContent =
        "Ranking indisponível no momento.";
      return;
    }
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
    try {
      const blob = await (await fetch(lastPrint.data)).blob(),
        file = new File([blob], "2048-game-over.jpg", {
          type: "image/jpeg",
        });
      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({
          files: [file],
        })
      )
        await navigator.share({
          files: [file],
          title: "Minha partida no 2048",
          text: "Olha até onde cheguei no 2048!",
        });
      else downloadPrint();
    } catch (e) {
      downloadPrint();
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
  function showConfirm(message, action) {
    const translatedMessage = currentLanguage === "en"
      ? ({
          "Tem certeza que deseja reiniciar o jogo?": "Are you sure you want to restart the game?",
          "Tem certeza que deseja descartar sua pontuação?": "Are you sure you want to discard your score?"
        }[message] || message)
      : message;
    document.getElementById("confirmMessage").textContent = translatedMessage;
    confirmAction = action;
    confirmMenu.hidden = false;
  }
  function hideConfirm() {
    confirmMenu.hidden = true;
    confirmAction = null;
  }
  document
    .getElementById("confirmCancel")
    .addEventListener("click", hideConfirm);
  document.getElementById("confirmAccept").addEventListener("click", () => {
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
    if (!scoreSubmitted) {
      showConfirm("Tem certeza que deseja descartar sua pontuação?", init);
      return;
    }
    init();
  }
  [...document.querySelectorAll(".overlay")].forEach((layer) => {
    layer.addEventListener("click", (e) => {
      if (e.target !== layer) return;
      if (layer === continueOverlay) return;
      if (layer === overlay) closeGameOver();
      else layer.classList.remove("open");
    });
    const close = layer.querySelector(".modal-close");
    if (close)
      close.addEventListener("click", () => {
        if (layer === overlay) closeGameOver();
        else layer.classList.remove("open");
      });
  });
  let devShortcutCount = 0,
    devShortcutHover = false;
  const newGameButton = document.getElementById("new");
  newGameButton.addEventListener("pointerenter", () => {
    devShortcutHover = true;
    devShortcutCount = 0;
  });
  newGameButton.addEventListener("pointerleave", () => {
    devShortcutHover = false;
    devShortcutCount = 0;
  });
  document.addEventListener("keydown", (e) => {
    if (
      !devShortcutHover ||
      !newGameButton.matches(":hover") ||
      e.target.closest?.('input,textarea,select,[contenteditable="true"]')
    ) {
      devShortcutCount = 0;
      return;
    }
    if (e.key.toLocaleLowerCase() === "ç") {
      e.preventDefault();
      devShortcutCount++;
      if (devShortcutCount >= 5) {
        devShortcutCount = 0;
        score = 1;
        combo = 0;
        updateUI(true);
        startGameOver();
      }
    } else devShortcutCount = 0;
  });
  document.getElementById("playAgain").addEventListener("click", init);
  document
    .getElementById("submitScore")
    .addEventListener("click", submitCurrentScore);
  document.getElementById("playerNickname").addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitCurrentScore();
  });
  document
    .getElementById("playerNickname")
    .addEventListener("input", renderGameOverRanking);
  document.getElementById("ranking").addEventListener("click", () => {
    loadRanking();
    rankingOverlay.classList.add("open");
  });
  document
    .getElementById("refreshRanking")
    .addEventListener("click", loadRanking);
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
  // O gesto é tratado apenas no tabuleiro. Isso evita interceptar toques
  // em toda a página e deixa os controles externos livres para o navegador.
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
  boardEl.addEventListener("pointerdown", (e) => {
    if (start) return;
    start = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    try { boardEl.setPointerCapture(e.pointerId); } catch (_) {}
  }, { passive: true });
  boardEl.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.pointerId) return;
    finishSwipe(e);
  }, { passive: true });
  boardEl.addEventListener("pointerup", (e) => {
    const wasTap = !!start && e.pointerId === start.pointerId;
    const moved = finishSwipe(e);
    if (wasTap && !moved) handleBoardTapAt(e.clientX, e.clientY);
    if (start && e.pointerId === start.pointerId) start = null;
  }, { passive: true });
  boardEl.addEventListener("pointercancel", (e) => {
    if (start && e.pointerId === start.pointerId) start = null;
  });
  window.addEventListener("blur", () => { start = null; });
  const stageResizeObserver = new ResizeObserver(() => {
    resizeCanvas();
    ensureFXAnimation();
  });
  stageResizeObserver.observe(stage);
  window.addEventListener("resize", () => {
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
      await Promise.all([document.fonts.ready, imagesReady]);
      resizeCanvas();
      drawSpace();
      init();
      ensureFXAnimation();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const remaining = minDisplayTime - (performance.now() - startedAt);
      if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
    } catch (error) {
      console.error("Falha na preparação inicial:", error);
      init();
      resizeCanvas();
      drawSpace();
    } finally {
      loader.classList.add("is-leaving");
      window.setTimeout(() => loader.remove(), 420);
    }
  }
  bootGame();
})();
