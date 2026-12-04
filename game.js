(function () {
  "use strict";
  // Trilha procedural: sintetizada localmente, sem arquivos externos.
  // O sequenciador mantém o BPM fixo; eventos do jogo habilitam camadas
  // adicionais, preservando o compasso para futuras reações musicais.
  const musicButton = document.getElementById("musicToggle");
  const MUSIC_KEY = "impact2048-music-enabled";
  let musicEnabled = localStorage.getItem(MUSIC_KEY) !== "false";
  let musicContext = null, musicBus = null, musicTimer = 0;
  let musicStep = 0, nextMusicStep = 0, musicIntensity = 0;
  const MUSIC_BPM = 108;
  const beatDuration = 60 / MUSIC_BPM;
  const musicNotes = [0, 7, 10, 5, 12, 7, 3, 10, 0, 7, 14, 5, 12, 7, 3, 10];
  function updateMusicButton() {
    musicButton.textContent = musicEnabled ? "♫ MUSIC ON" : "♫ MUSIC OFF";
    musicButton.setAttribute("aria-pressed", String(musicEnabled));
    musicButton.classList.toggle("music-active", musicEnabled);
  }
  function musicTone(freq, time, duration, type, volume, filterFreq) {
    if (!musicContext || !musicBus) return;
    const osc = musicContext.createOscillator();
    const amp = musicContext.createGain();
    const filter = musicContext.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFreq || 2400, time);
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), time + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(filter);
    filter.connect(amp);
    amp.connect(musicBus);
    osc.start(time);
    osc.stop(time + duration + 0.025);
  }
  function musicKick(time, strength) {
    if (!musicContext || !musicBus) return;
    const osc = musicContext.createOscillator();
    const amp = musicContext.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(125, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.13);
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.exponentialRampToValueAtTime(0.24 * strength, time + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.19);
    osc.connect(amp); amp.connect(musicBus);
    osc.start(time); osc.stop(time + 0.21);
  }
  function musicHat(time, volume) {
    if (!musicContext || !musicBus) return;
    const length = Math.floor(musicContext.sampleRate * 0.045);
    const buffer = musicContext.createBuffer(1, length, musicContext.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = musicContext.createBufferSource();
    const filter = musicContext.createBiquadFilter();
    const amp = musicContext.createGain();
    filter.type = "highpass"; filter.frequency.value = 7200;
    amp.gain.setValueAtTime(volume, time);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    source.buffer = buffer; source.connect(filter); filter.connect(amp); amp.connect(musicBus);
    source.start(time);
  }
  function scheduleMusicStep(time, step) {
    const barStep = step % 16;
    const intensity = musicIntensity;
    if (barStep % 4 === 0) musicKick(time, 0.72 + intensity * 0.12);
    if (barStep % 2 === 0) musicHat(time, 0.035 + intensity * 0.012);
    if (intensity >= 1 && (barStep === 4 || barStep === 12)) musicTone(185, time, 0.12, "triangle", 0.045, 900);
    if (intensity >= 2 && barStep % 4 === 2) musicHat(time, 0.045);
    if (barStep % 2 === 0) {
      const semitone = musicNotes[barStep];
      const root = intensity >= 4 ? 55 : 49;
      musicTone(root * Math.pow(2, semitone / 12), time, 0.22, "triangle", 0.055, 1100);
    }
    if (intensity >= 1 && barStep % 2 === 0) {
      const note = musicNotes[(barStep + Math.floor(step / 16) * 3) % 16];
      musicTone(220 * Math.pow(2, note / 12), time + 0.015, 0.16, "sawtooth", 0.018 + intensity * 0.004, 1700 + intensity * 280);
    }
    if (intensity >= 3 && barStep % 4 === 2) {
      musicTone(440 * Math.pow(2, musicNotes[(barStep + 5) % 16] / 12), time, 0.2, "square", 0.012, 2600);
    }
  }
  function musicScheduler() {
    if (!musicContext || musicContext.state !== "running" || !musicEnabled) return;
    const horizon = musicContext.currentTime + 0.12;
    const stepDuration = beatDuration / 2;
    while (nextMusicStep < horizon) {
      scheduleMusicStep(nextMusicStep, musicStep++);
      nextMusicStep += stepDuration;
    }
  }
  async function enableMusicFromGesture() {
    if (!musicEnabled) return;
    try {
      if (!musicContext) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) { musicEnabled = false; updateMusicButton(); return; }
        musicContext = new AudioCtx();
        musicBus = musicContext.createGain();
        musicBus.gain.value = 0.58;
        musicBus.connect(musicContext.destination);
      }
      if (musicContext.state !== "running") await musicContext.resume();
      musicBus.gain.setTargetAtTime(0.58, musicContext.currentTime, 0.06);
      if (!musicTimer) {
        musicStep = 0;
        nextMusicStep = musicContext.currentTime + 0.06;
        musicTimer = window.setInterval(musicScheduler, 25);
      }
    } catch (_) {
      // Alguns navegadores podem bloquear áudio até uma interação posterior.
    }
  }
  function disableMusic() {
    if (musicTimer) window.clearInterval(musicTimer);
    musicTimer = 0;
    if (musicBus && musicContext) {
      const now = musicContext.currentTime;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setTargetAtTime(0, now, 0.045);
    }
  }
  function setMusicIntensity(comboCount, mergeCount) {
    const target = Math.min(4, (comboCount >= 5 ? 4 : comboCount >= 3 ? 3 : comboCount >= 2 ? 2 : mergeCount ? 1 : 0));
    musicIntensity = target;
  }
  musicButton.addEventListener("click", () => {
    musicEnabled = !musicEnabled;
    localStorage.setItem(MUSIC_KEY, String(musicEnabled));
    updateMusicButton();
    if (musicEnabled) enableMusicFromGesture();
    else disableMusic();
  });
  updateMusicButton();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (musicContext && musicContext.state === "running") musicContext.suspend().catch(() => {});
    } else if (musicEnabled && musicContext) enableMusicFromGesture();
  });

  // Configuração do tabuleiro, elementos da interface e estado global.
  const N = 4,
    boardEl = document.getElementById("board"),
    stage = document.getElementById("stage"),
    canvas = document.getElementById("fx"),
    ctx = canvas.getContext("2d");
  const spaceCanvas = document.getElementById("spaceFX"),
    spaceCtx = spaceCanvas.getContext("2d");
  const mobilePerformance = matchMedia(
    "(max-width: 700px), (pointer: coarse)",
  ).matches;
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
  const particleLimit = mobilePerformance ? 144 : 280;
  const shardLimit = mobilePerformance ? 72 : 144;
  let surgeUntil = 0, surgeLevel = 0, glitchUntil = 0;
  let activeScoreFeeds = 0;
  const scoreEl = document.getElementById("score"),
    bestEl = document.getElementById("best"),
    scoreProgressFill = document.getElementById("scoreProgressFill"),
    comboEl = document.getElementById("comboReadout"),
    statusEl = document.getElementById("status"),
    banner = document.getElementById("comboBanner"),
    comboLabel = document.getElementById("comboLabel"),
    overlay = document.getElementById("overlay");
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
    stage.classList.remove("frenzy");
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
    scoreEl.classList.remove("score-gaining");
    void scoreEl.offsetWidth;
    scoreEl.classList.add("score-gaining");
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
    scoreProgressFill.style.width =
      (best > 0 ? Math.min(70, (score / best) * 70) : 0) + "%";
    comboEl.textContent = "COMBO ×" + combo;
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
  function render(mergeCells = [], previousMatchCells = new Set()) {
    boardEl.innerHTML = "";
    boardEl.style.display = "grid";
    const currentMatchCells = matchingCellKeys(grid);
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.r = r;
        cell.dataset.c = c;
        const key = r + ":" + c;
        if (currentMatchCells.has(key)) cell.classList.add("match-active");
        else if (previousMatchCells.has(key)) cell.classList.add("match-exit");
        const v = grid[r][c];
        const cellMerge = mergeCells.find((p) => p.r === r && p.c === c);
        if (cellMerge) cell.classList.add("merge-heat");
        if (v) {
          const motionLayer = document.createElement("div");
          motionLayer.className = "tile-motion";
          const tile = document.createElement("div");
          tile.className = "tile " + (v <= 2048 ? "v" + v : "high");
          const tileLabel = document.createElement("span");
          tileLabel.className = "tile-label";
          tileLabel.textContent = String(v);
          tileLabel.dataset.value = String(v);
          tile.appendChild(tileLabel);
          tile.dataset.value = String(v);
          const merge = mergeCells.find((p) => p.r === r && p.c === c);
          if (neighborsMatch(grid, r, c, v)) tile.classList.add("neighbor-electric");
          const nearMerge = mergeCells.some((p) =>
            Math.abs(p.r - r) + Math.abs(p.c - c) === 1
          );
          if (nearMerge) tile.classList.add("gravity-neighbor");
          if (merge) {
            tile.classList.add("merge", "merge-impact", "merge-tier-" + mergeTier(merge.value));
            if (merge.critical) tile.classList.add("critical-merge");
            const levelAura = document.createElement("span");
            levelAura.className = "merge-level-aura";
            levelAura.setAttribute("aria-hidden", "true");
            tile.appendChild(levelAura);
          }
          motionLayer.appendChild(tile);
          cell.appendChild(motionLayer);
        }
        boardEl.appendChild(cell);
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
        life: 45 + Math.random() * 30,
        max: 75,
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
        mobilePerformance ? 20 : 34,
        (mobilePerformance ? 15 : 24) + Math.floor(Math.log2(value / 2)) * 2,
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
        life: 112 + Math.random() * 58,
        max: 170,
        size: 5 + Math.random() * 11,
        rot: Math.random() * 6,
        spin: (Math.random() - 0.5) * 0.3,
        color: i % 4 === 0 ? "#ffffff" : i % 7 === 0 ? "#ff5cba" : base,
        shape: i % 4 === 0 ? 2 : i % 3,
      });
    }
    burst(x, y, base, mobilePerformance ? 22 : 36, 8.0);
    burst(x, y, "#ffffff", mobilePerformance ? 11 : 18, 9.0);
    matrixImpact(x, y, value);
  }
  // Pequenos glifos digitais aparecem só no instante do impacto.
  function matrixImpact(x, y, value) {
    const glyphs = "01アイ<>/\\{}";
    const count = mobilePerformance ? 7 : 12;
    const color = value >= 256 ? "#ffe27a" : "#7cf7dc";
    const room = Math.max(0, particleLimit - particles.length);
    for (let i = 0; i < Math.min(count, room); i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 24,
        vx: (Math.random() - 0.5) * 1.3,
        vy: -0.45 - Math.random() * 1.1,
        life: 24 + Math.random() * 12,
        max: 36,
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
      life: 48,
      max: 48,
    });
    ensureFXAnimation();
  }
  // Um único pulso via compositor substitui dezenas de partículas no canvas.
  function feedScore(x, y) {
    if (activeScoreFeeds >= 4 || document.hidden) return;
    const sr = stage.getBoundingClientRect(), tr = scoreEl.getBoundingClientRect();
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
    scoreEl.classList.remove("score-fed"); void scoreEl.offsetWidth; scoreEl.classList.add("score-fed");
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
    for (let i = shards.length - 1; i >= 0; i--) {
      const p = shards[i];
      p.x += p.vx * frameScale;
      p.y += p.vy * frameScale;
      p.vx *= Math.pow(0.986, frameScale);
      p.vy = p.vy * Math.pow(0.986, frameScale) + p.gravity * frameScale;
      p.rot += p.spin * frameScale;
      p.life -= frameScale;
      if (p.life <= 0) {
        shards.splice(i, 1);
        continue;
      }
      const sprite = getShardSprite(p.shape, p.color, p.size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
      ctx.restore();
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * frameScale;
      p.y += p.vy * frameScale;
      p.vx *= Math.pow(p.drag, frameScale);
      p.vy = p.vy * Math.pow(p.drag, frameScale) + p.gravity * frameScale;
      p.life -= frameScale;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.glyph) {
        ctx.font = "700 " + p.size + "px DM Mono, monospace";
        ctx.textAlign = "center";
        ctx.fillText(p.glyph, p.x, p.y);
      } else {
        const sprite = getParticleSprite(p.color, p.size);
        const drawSize = p.size * 3.2;
        ctx.drawImage(sprite, p.x - drawSize / 2, p.y - drawSize / 2, drawSize, drawSize);
      }
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.y -= 0.58 * frameScale;
      f.life -= frameScale;
      if (f.life <= 0) {
        floats.splice(i, 1);
        continue;
      }
      const progress = 1 - f.life / f.max;
      const palette = ["#f4ffff", "#b9faff", "#ffb9e8", "#ffe9a1"];
      const color = f.critical ? "#ffe27a" : palette[f.tier - 1];
      const size = 18 + f.tier * 3 + (f.critical ? 4 : 0);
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
  function showCombo() {
    banner.classList.remove("show");
    void banner.offsetWidth;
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
    triggerCyberSurge(Math.max(2, combo));
    statusEl.textContent = "DATA UPLINK: BÔNUS +" + bonus;
  }
  function triggerCyberSurge(level) {
    surgeLevel = level;
    surgeUntil = performance.now() + 2400 + Math.min(level, 8) * 380;
    glitchUntil = performance.now() + 520;
    document.body.classList.remove("cyber-surge");
    void document.body.offsetWidth;
    document.body.classList.add("cyber-surge");
    setTimeout(
      () => document.body.classList.remove("cyber-surge"),
      Math.max(2600, 2800 + Math.min(level, 8) * 380),
    );
  }
  function shake(hard) {
    stage.classList.remove("shake", "hard");
    void stage.offsetWidth;
    stage.classList.add("shake");
    if (hard) stage.classList.add("hard");
    setTimeout(() => stage.classList.remove("shake", "hard"), 420);
  }
  function animateTileMoves(moves, dir) {
    const boardRect = boardEl.getBoundingClientRect();
    moves.forEach((m) => {
      const cell = boardEl.children[m.to[0] * N + m.to[1]],
        tile = cell && cell.querySelector(".tile-motion");
      if (!tile) return;
      const fromCell = boardEl.children[m.from[0] * N + m.from[1]],
        fr = fromCell.getBoundingClientRect(),
        to = cell.getBoundingClientRect();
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
    });
    if (history.length > 30) history.shift();
  }
  // Calcula e aplica um movimento completo, incluindo merges e combos.
  function move(dir) {
    if (busy || overlay.classList.contains("open")) return;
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
    setMusicIntensity(combo, events.length);
    events.forEach((e) => {
      const dp = cellCenter(e.r, e.c);
      explodeBlock(dp.x, dp.y, e.value);
      floatScore(dp.x, dp.y, e.reward, e.value, e.critical);
      feedScore(dp.x, dp.y);
    });
    addTile();
    render(merged, previousMatchCells);
    animateTileMoves(tileMoves, dir);
    animatePathAndImpact(tileMoves, dir);
    updateUI();
    statusEl.textContent = hadMerge
      ? "FUSÃO DETECTADA"
      : "MOVIMENTO REGISTRADO";
    if (hadMerge) {
      shake(events.length > 1 || events.some((e) => e.value >= 64));
      if (combo >= 2) {
        showCombo();
        cyberBonus(gained);
      }
      if (combo >= 3) triggerCyberSurge(combo);
    } else if (moved) shake(false);
    if (combo >= 3) stage.style.setProperty("--frenzy", "1");
    if (!canMove()) setTimeout(startGameOver, 350);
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
      "ENVIAR PONTUAÇÃO AO RANKING ↗";
    document.getElementById("endTitle").textContent = "GAME OVER";
    document.getElementById("endText").textContent =
      "Você chegou a " +
      score.toLocaleString("pt-BR") +
      " pontos. Veja sua posição no ranking e envie seu resultado.";
    document.getElementById("gameOverRankPosition").textContent =
      "Calculando sua posição...";
    saveRunPrint();
    overlay.classList.add("open");
    loadRanking();
  }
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
        ? "SUA PONTUAÇÃO · " +
          Number(row.score).toLocaleString("pt-BR") +
          " PONTOS"
        : "RECORDE " +
          Number(row.best || 0).toLocaleString("pt-BR") +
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
      status.textContent =
        "Use 2 a 16 caracteres: letras, números, espaço, _ ou -.";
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
    list.innerHTML =
      '<p class="empty-gallery">Carregando ranking global...</p>';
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
      list.innerHTML =
        '<p class="empty-gallery">Não foi possível carregar o ranking. Tente novamente.</p>';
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
    document.getElementById("confirmMessage").textContent = message;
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
      enableMusicFromGesture();
      e.preventDefault();
      move(map[e.key]);
    }
  });
  // O gesto é tratado apenas no tabuleiro. Isso evita interceptar toques
  // em toda a página e deixa os controles externos livres para o navegador.
  let start = null;
  let activeTracePointer = null;
  const SWIPE_THRESHOLD = 12;
  const tracedCells = new WeakSet();
  function traceTouchCell(e) {
    const target = document.elementFromPoint(e.clientX, e.clientY);
    const cell = target && target.closest ? target.closest(".cell") : null;
    if (!cell || !boardEl.contains(cell) || tracedCells.has(cell)) return;
    tracedCells.add(cell);
    cell.classList.remove("touch-trace");
    void cell.offsetWidth;
    cell.classList.add("touch-trace");
  }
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
    if (e.pointerType !== "touch" && e.pointerType !== "pen") return;
    enableMusicFromGesture();
    if (start) return;
    start = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    activeTracePointer = e.pointerId;
    traceTouchCell(e);
    try { boardEl.setPointerCapture(e.pointerId); } catch (_) {}
  }, { passive: true });
  boardEl.addEventListener("pointermove", (e) => {
    if (activeTracePointer === e.pointerId) traceTouchCell(e);
    if (!start || e.pointerId !== start.pointerId) return;
    finishSwipe(e);
  }, { passive: true });
  boardEl.addEventListener("pointerup", (e) => {
    finishSwipe(e);
    if (start && e.pointerId === start.pointerId) start = null;
    if (activeTracePointer === e.pointerId) activeTracePointer = null;
  }, { passive: true });
  boardEl.addEventListener("pointercancel", (e) => {
    if (start && e.pointerId === start.pointerId) start = null;
    if (activeTracePointer === e.pointerId) activeTracePointer = null;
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
  const bootStartButton = document.getElementById("bootStart");
  const bootHint = document.getElementById("bootHint");
  bootStartButton.addEventListener("click", () => {
    // A chamada ocorre diretamente no clique para satisfazer a política de autoplay.
    if (musicEnabled) enableMusicFromGesture();
    const loader = document.getElementById("bootLoader");
    loader.classList.add("is-leaving");
    window.setTimeout(() => loader.remove(), 420);
  });
  async function bootGame() {
    const loader = document.getElementById("bootLoader");
    const startedAt = performance.now();
    const minDisplayTime = 1050;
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
      bootHint.textContent = musicEnabled
        ? "ÁUDIO BLOQUEADO ATÉ SUA AUTORIZAÇÃO"
        : "SOM DESATIVADO · PRONTO PARA JOGAR";
      bootStartButton.textContent = musicEnabled
        ? "▶ TOQUE PARA INICIAR E ATIVAR O ÁUDIO"
        : "▶ TOQUE PARA INICIAR";
      bootStartButton.hidden = false;
      bootStartButton.focus({ preventScroll: true });
    }
  }
  bootGame();
})();
