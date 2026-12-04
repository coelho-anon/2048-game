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
  const scoreCanvas = document.getElementById("scoreFX"),
    scoreCtx = scoreCanvas.getContext("2d");
  const mobilePerformance = matchMedia(
    "(max-width: 700px), (pointer: coarse)",
  ).matches;
  // Menor resolução interna no mobile reduz o custo dos canvases sem alterar o layout.
  // Mantém a nitidez original; reduzimos trabalho redundante, não a qualidade.
  const renderScale = mobilePerformance
    ? 1
    : Math.min(devicePixelRatio || 1, 2);
  let lastFxFrame = 0,
    lastSpaceFrame = 0,
    lastScoreFrame = 0,
    scoreFlightFrame = 0,
    spaceGridCanvas = null,
    spaceGridWidth = 0,
    spaceGridHeight = 0,
    spaceGridDpr = 0;
  const shardSpriteCache = new Map();
  let scoreFlightSprite = null;
  const codeChars = "01アイウエオカキクケコサシスセソタチツテト<>/{}[]";
  let codeRain = Array.from(
    {
      length: Math.max(
        mobilePerformance ? 12 : 24,
        Math.floor(innerWidth / (mobilePerformance ? 42 : 24)),
      ),
    },
    () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.18 + Math.random() * 0.55,
      length:
        (mobilePerformance ? 3 : 5) +
        Math.floor(Math.random() * (mobilePerformance ? 6 : 13)),
      phase: Math.random() * 30,
    }),
  );
  let circuitNodes = Array.from(
    {
      length: mobilePerformance ? 12 : 24,
    },
    () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2,
      phase: Math.random() * 6,
    }),
  );
  let surgeUntil = 0,
    surgeLevel = 0,
    glitchUntil = 0,
    bgEvent = null,
    nextBgEvent = performance.now() + 4200 + Math.random() * 3800;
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
    debris = [],
    shards = [],
    cracks = [],
    particles = [],
    floats = [],
    ambientParticles = [],
    scoreFlights = [],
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
    scoreFlights = [];
    if (scoreAnimFrame) cancelAnimationFrame(scoreAnimFrame);
    scoreAnimFrame = 0;
    combo = 0;
    turn = 0;
    history = [];
    debris = [];
    shards = [];
    cracks = [];
    particles = [];
    floats = [];
    bgEvent = null;
    nextBgEvent = performance.now() + 3500 + Math.random() * 4000;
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
  function render(mergeCells = []) {
    boardEl.innerHTML = "";
    boardEl.style.display = "grid";
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.dataset.r = r;
        cell.dataset.c = c;
        const v = grid[r][c];
        if (v) {
          const tile = document.createElement("div");
          tile.className = "tile " + (v <= 2048 ? "v" + v : "high");
          tile.textContent = String(v);
          tile.dataset.value = String(v);
          if (mergeCells.some((p) => p[0] === r && p[1] === c))
            tile.classList.add("merge");
          cell.appendChild(tile);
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
        (mobilePerformance ? 220 : 520) - particles.length,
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
  function addDebris(r, c, value) {
    for (let i = 0; i < Math.min(8, Math.max(0, 120 - debris.length)); i++) {
      const p = cellCenter(r, c),
        a = Math.random() * Math.PI * 2,
        s = 0.4 + Math.random() * 2.2;
      debris.push({
        r,
        c,
        x: p.x,
        y: p.y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 1,
        life: 2,
        ttl: 2,
        size: 3 + Math.random() * 5,
        color: value >= 64 ? "#ff5c91" : "#7cf7dc",
        rot: Math.random() * 6,
      });
    }
  }
  function explodeBlock(x, y, value) {
    const count = Math.min(
        mobilePerformance ? 16 : 34,
        (mobilePerformance ? 12 : 22) + Math.floor(Math.log2(value / 2)) * 2,
      ),
      base = value >= 64 ? "#ff5c91" : "#7cf7dc";
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.42,
        sp = 2.6 + Math.random() * 7.8;
      shards.push({
        x: x + (Math.random() - 0.5) * 13,
        y: y + (Math.random() - 0.5) * 13,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 2.1,
        gravity: 0.09 + Math.random() * 0.08,
        life: 68 + Math.random() * 38,
        max: 106,
        size: 4 + Math.random() * 9,
        rot: Math.random() * 6,
        spin: (Math.random() - 0.5) * 0.3,
        color: i % 4 === 0 ? "#ffffff" : i % 7 === 0 ? "#ff5cba" : base,
        shape: i % 4 === 0 ? 2 : i % 3,
      });
    }
    burst(x, y, base, 30, 6.5);
    burst(x, y, "#ffffff", 12, 7);
  }
  function showCrack(r, c, dir) {
    const cell = boardEl.children[r * N + c],
      tile = cell && cell.querySelector(".tile");
    if (!tile) return;
    const rotation =
      {
        left: 0,
        down: 270,
        right: 180,
        up: 90,
      }[dir] || 0;
    const mark = document.createElement("span");
    mark.className = "crack-mark";
    mark.innerHTML =
      '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(' +
      rotation +
      ' 50 50)"><path class="aura" d="M1 19 L13 28 L8 38 L22 47 L15 57 L29 66 L24 82"/><path class="neon" d="M1 19 L13 28 L8 38 L22 47 L15 57 L29 66 L24 82"/><path class="hot" d="M2 20 L14 29 L9 39 L23 48 L16 58 L30 67"/><path class="branch" d="M13 28 L25 25 L33 14 M22 47 L37 43 L45 32 M15 57 L5 68 L7 79 M29 66 L43 72 L51 84"/></g></svg>';
    tile.appendChild(mark);
    setTimeout(() => mark.remove(), 1000);
    const p = cellCenter(r, c);
    burst(p.x, p.y, "#7cf7dc", 10, 1.2);
  }
  function floatScore(x, y, n) {
    floats.push({
      x,
      y,
      text: "+" + n,
      life: 55,
    });
    ensureFXAnimation();
  }
  function feedScore(x, y, count = 7) {
    const sr = stage.getBoundingClientRect(),
      tr = scoreEl.getBoundingClientRect();
    const sx = sr.left + x,
      sy = sr.top + y,
      tx = tr.left + tr.width / 2,
      ty = tr.top + tr.height / 2;
    for (
      let i = 0;
      i <
      Math.min(
        count,
        Math.max(0, (mobilePerformance ? 36 : 90) - scoreFlights.length),
      );
      i++
    ) {
      const a = Math.random() * Math.PI * 2,
        sp = 3.5 + Math.random() * 8.5;
      scoreFlights.push({
        x: sx + (Math.random() - 0.5) * 8,
        y: sy + (Math.random() - 0.5) * 8,
        tx,
        ty,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        phase: Math.random() * 6,
        age: 0,
        burstFor: 220 + Math.random() * 260,
        life: 1150 + Math.random() * 350,
        size: 4.5 + Math.random() * 4.5,
        spin: (Math.random() - 0.5) * 0.25,
        rot: Math.random() * 6,
      });
    }
    if (scoreFlights.length && !scoreFlightFrame && !document.hidden)
      scoreFlightFrame = requestAnimationFrame(drawScoreFlights);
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
    if (!ambientParticles.length) {
      const count = mobilePerformance ? 10 : 20;
      for (let i = 0; i < count; i++)
        ambientParticles.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.6 + Math.random() * 1.4,
          a: 0.12 + Math.random() * 0.28,
        });
    }
    ctx.fillStyle = "#a7ffe9";
    ambientParticles.forEach((p) => {
      ctx.globalAlpha = p.a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    debris.forEach((d) => {
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.globalAlpha = 0.25 + 0.45 * (d.life / 2);
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size);
      ctx.restore();
    });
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
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      f.y -= 0.8 * frameScale;
      f.life -= frameScale;
      if (f.life <= 0) {
        floats.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, f.life / 20);
      ctx.fillStyle = "#7cf7dc";
      ctx.font = "bold 16px DM Mono";
      ctx.textAlign = "center";
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    if (shards.length || particles.length || floats.length) ensureFXAnimation();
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
        tile = cell && cell.querySelector(".tile");
      if (!tile) return;
      const fromCell = boardEl.children[m.from[0] * N + m.from[1]],
        fr = fromCell.getBoundingClientRect(),
        to = cell.getBoundingClientRect();
      const dx = fr.left - to.left,
        dy = fr.top - to.top;
      if (Math.abs(dx) + Math.abs(dy) < 1) return;
      tile.classList.add("sliding");
      const stretch =
        dir === "left" || dir === "right" ? [1.16, 0.88] : [0.88, 1.16];
      tile.animate(
        [
          {
            transform: `translate(${dx}px,${dy}px) scale(${stretch[0]},${stretch[1]})`,
            filter: "brightness(1.25)",
          },
          {
            transform: `translate(${dx * 0.72}px,${dy * 0.72}px) scale(${stretch[0] * 0.96},${stretch[1] * 0.96})`,
          },
          {
            transform: "translate(0,0) scale(.96,1.04)",
          },
          {
            transform: "translate(0,0) scale(1,1)",
            filter: "brightness(1)",
          },
        ],
        {
          duration: 440,
          easing: "cubic-bezier(.16,1,.3,1)",
        },
      ).onfinish = () => tile.classList.remove("sliding");
      const steps = 3;
      for (let i = 0; i < steps && particles.length < 520; i++) {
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
  // Animações em canvas fora do tabuleiro.
  function drawScoreFlights(ts = 0) {
    scoreFlightFrame = 0;
    if (document.hidden) return;
    const elapsed = lastScoreFrame
      ? Math.min(50, Math.max(1, ts - lastScoreFrame))
      : 16.667;
    const step = elapsed / 16.667;
    lastScoreFrame = ts;
    const w = innerWidth,
      h = innerHeight,
      dpr = renderScale;
    if (
      scoreCanvas.width !== Math.round(w * dpr) ||
      scoreCanvas.height !== Math.round(h * dpr)
    ) {
      scoreCanvas.width = Math.round(w * dpr);
      scoreCanvas.height = Math.round(h * dpr);
      scoreCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    scoreCtx.clearRect(0, 0, w, h);
    const now = performance.now();
    for (let i = scoreFlights.length - 1; i >= 0; i--) {
      const p = scoreFlights[i];
      p.age += elapsed;
      p.life -= elapsed;
      if (p.life <= 0) {
        scoreFlights.splice(i, 1);
        continue;
      }
      if (p.age < p.burstFor) {
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vx *= Math.pow(0.965, step);
        p.vy *= Math.pow(0.965, step);
      } else {
        const dx = p.tx - p.x,
          dy = p.ty - p.y,
          dist = Math.max(1, Math.hypot(dx, dy)),
          acc = 0.85;
        p.vx += ((dx / dist) * acc + (Math.random() - 0.5) * 0.7) * step;
        p.vy += ((dy / dist) * acc + (Math.random() - 0.5) * 0.7) * step;
        const speed = Math.hypot(p.vx, p.vy),
          max = 15;
        if (speed > max) {
          p.vx = (p.vx / speed) * max;
          p.vy = (p.vy / speed) * max;
        }
        p.x += p.vx * step;
        p.y += p.vy * step;
      }
      p.rot += p.spin * step;
      if (!scoreFlightSprite) {
        scoreFlightSprite = document.createElement("canvas");
        scoreFlightSprite.width = 52;
        scoreFlightSprite.height = 56;
        const g = scoreFlightSprite.getContext("2d");
        g.translate(26, 28);
        g.shadowBlur = 24;
        g.shadowColor = "#7cf7dc";
        g.fillStyle = "#eaffff";
        g.beginPath();
        g.moveTo(0, -18);
        g.lineTo(12, 12);
        g.lineTo(-12, 8);
        g.closePath();
        g.fill();
        g.strokeStyle = "#7cf7dc";
        g.lineWidth = 1;
        g.stroke();
      }
      const fade = Math.min(1, p.life / 230);
      scoreCtx.save();
      scoreCtx.globalAlpha =
        fade * (0.78 + 0.22 * Math.sin(now * 0.004 + p.phase));
      scoreCtx.translate(p.x, p.y);
      scoreCtx.rotate(p.rot);
      const size = p.size * 2.15;
      scoreCtx.drawImage(scoreFlightSprite, -size / 2, -size / 2, size, size);
      scoreCtx.restore();
    }
    if (scoreFlights.length && !document.hidden)
      scoreFlightFrame = requestAnimationFrame(drawScoreFlights);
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
  function drawSpace(ts = 0) {
    if (document.hidden) return;
    const delta = lastSpaceFrame
      ? Math.min(50, Math.max(1, ts - lastSpaceFrame))
      : 16.667;
    const step = delta / 16.667;
    lastSpaceFrame = ts;
    const w = innerWidth,
      h = innerHeight,
      dpr = renderScale;
    if (
      spaceCanvas.width !== Math.round(w * dpr) ||
      spaceCanvas.height !== Math.round(h * dpr)
    ) {
      spaceCanvas.width = Math.round(w * dpr);
      spaceCanvas.height = Math.round(h * dpr);
      spaceCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      codeRain = Array.from(
        {
          length: Math.max(
            mobilePerformance ? 12 : 24,
            Math.floor(w / (mobilePerformance ? 42 : 24)),
          ),
        },
        () => ({
          x: Math.random(),
          y: Math.random(),
          speed: 0.18 + Math.random() * 0.55,
          length:
            (mobilePerformance ? 3 : 5) +
            Math.floor(Math.random() * (mobilePerformance ? 6 : 13)),
          phase: Math.random() * 30,
        }),
      );
    }
    const now = performance.now(),
      surge = now < surgeUntil;
    drawSpaceGrid(w, h, dpr);
    spaceCtx.clearRect(0, 0, w, h);
    spaceCtx.drawImage(spaceGridCanvas, 0, 0, w, h);
    codeRain.forEach((col, i) => {
      col.y += col.speed * (surge ? 1.25 : 0.32) * (h / 900) * step;
      if (col.y - col.length * 0.025 > 1.1) {
        col.y = -Math.random() * 0.5;
        col.speed = 0.12 + Math.random() * 0.3;
      }
      for (let n = 0; n < col.length; n++) {
        const yy = col.y - n * 0.025;
        if (yy < 0 || yy > 1) continue;
        const alpha = (1 - n / col.length) * (0.15 + (surge ? 0.42 : 0.2));
        spaceCtx.globalAlpha = alpha;
        spaceCtx.fillStyle = surge && i % 5 === 0 ? "#ff3d91" : "#00f0b5";
        spaceCtx.font =
          (n === 0 ? "bold " : "") + (n === 0 ? 13 : 10) + "px monospace";
        const ch =
          codeChars[
            Math.floor((now * 0.0035 + i * 7 + n * 13) % codeChars.length)
          ];
        spaceCtx.fillText(ch, col.x * w, yy * h);
      }
    });
    circuitNodes.forEach((p, i) => {
      const pulse =
        0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.0015 + p.phase));
      spaceCtx.globalAlpha = 0.12 + pulse * 0.3;
      spaceCtx.strokeStyle = i % 4 === 0 ? "#ff3d91" : "#00eaff";
      spaceCtx.fillStyle = spaceCtx.strokeStyle;
      const x = p.x * w,
        y = p.y * h;
      spaceCtx.beginPath();
      spaceCtx.arc(x, y, p.r + (surge ? pulse * 3 : pulse), 0, Math.PI * 2);
      spaceCtx.fill();
      if (i % 3 === 0) {
        spaceCtx.beginPath();
        spaceCtx.moveTo(x, y);
        spaceCtx.lineTo(x + (i % 2 ? 1 : -1) * w * 0.08, y);
        spaceCtx.lineTo(
          x + (i % 2 ? 1 : -1) * w * 0.08,
          y + (i % 2 ? 1 : -1) * h * 0.035,
        );
        spaceCtx.stroke();
      }
    });
    const sweep = ((now % 7200) / 7200) * h;
    spaceCtx.globalAlpha = 0.13;
    const grad = spaceCtx.createLinearGradient(0, sweep - 35, 0, sweep + 35);
    grad.addColorStop(0, "#00eaff00");
    grad.addColorStop(0.5, "#00eaff");
    grad.addColorStop(1, "#00eaff00");
    spaceCtx.fillStyle = grad;
    spaceCtx.fillRect(0, sweep - 35, w, 70);
    if (surge) {
      spaceCtx.globalAlpha = 0.08 + Math.random() * 0.08;
      spaceCtx.fillStyle = "#ff2f86";
      for (let k = 0; k < 5 + surgeLevel; k++) {
        const y = Math.random() * h;
        spaceCtx.fillRect(
          0,
          y,
          w * (0.15 + Math.random() * 0.8),
          1 + Math.random() * 3,
        );
      }
    }
    if (now < glitchUntil) {
      spaceCtx.globalAlpha = 0.16;
      spaceCtx.fillStyle = "#00f5ff";
      spaceCtx.fillRect(0, Math.random() * h, w, 2);
    }
    // Ocasionalidades do cenário: drones, pulsos holográficos e varreduras de dados.
    if (!bgEvent && now > nextBgEvent) {
      const types = ["drone", "portal", "datastream", "laser"];
      bgEvent = {
        type: types[Math.floor(Math.random() * types.length)],
        start: now,
        duration: types[0] === "drone" ? 4200 : 2600,
        seed: Math.random(),
      };
      bgEvent.duration = bgEvent.type === "drone" ? 4200 : 3000;
    }
    if (bgEvent) {
      const t = (now - bgEvent.start) / bgEvent.duration;
      if (t >= 1) {
        bgEvent = null;
        nextBgEvent = now + 6500 + Math.random() * 8500;
      } else {
        spaceCtx.save();
        if (bgEvent.type === "drone") {
          const x = (-0.15 + t * 1.3) * w,
            y = h * (0.18 + bgEvent.seed * 0.2) + Math.sin(t * 9) * 24,
            glow = 1 - t * 0.35;
          spaceCtx.globalAlpha = Math.sin(Math.PI * t) * 0.9;
          spaceCtx.shadowBlur = 22;
          spaceCtx.shadowColor = "#00eaff";
          spaceCtx.fillStyle = "#baffff";
          spaceCtx.strokeStyle = "#00eaff";
          spaceCtx.lineWidth = 2;
          spaceCtx.beginPath();
          spaceCtx.moveTo(x - 30, y);
          spaceCtx.lineTo(x - 9, y - 7);
          spaceCtx.lineTo(x + 23, y - 3);
          spaceCtx.lineTo(x + 34, y);
          spaceCtx.lineTo(x + 8, y + 7);
          spaceCtx.lineTo(x - 20, y + 5);
          spaceCtx.closePath();
          spaceCtx.fill();
          spaceCtx.stroke();
          spaceCtx.globalAlpha *= 0.4;
          spaceCtx.fillRect(x - 55, y - 1, 45, 2);
          spaceCtx.fillRect(x - 75, y + 3, 60, 1);
        } else if (bgEvent.type === "portal") {
          const x = w * (0.2 + bgEvent.seed * 0.6),
            y = h * (0.2 + ((bgEvent.seed * 7) % 1) * 0.5),
            r = 20 + t * 125;
          spaceCtx.globalAlpha = (1 - t) * 0.65;
          spaceCtx.strokeStyle = "#00eaff";
          spaceCtx.lineWidth = 2;
          spaceCtx.shadowBlur = 24;
          spaceCtx.shadowColor = "#00eaff";
          for (let k = 0; k < 3; k++) {
            spaceCtx.beginPath();
            spaceCtx.ellipse(
              x,
              y,
              r * (1 + k * 0.17),
              r * (0.32 + k * 0.06),
              -0.35,
              0,
              Math.PI * 2,
            );
            spaceCtx.stroke();
          }
          spaceCtx.fillStyle = "#aaffff";
          spaceCtx.fillRect(x - 2, y - 2, 4, 4);
        } else if (bgEvent.type === "datastream") {
          spaceCtx.globalAlpha = (1 - t) * 0.45;
          spaceCtx.fillStyle = "#00f0b5";
          const x = t * w;
          for (let k = 0; k < 18; k++) {
            const yy = (k / 18) * h;
            spaceCtx.fillRect(x + (k % 3) * 7, yy, 2, 8 + Math.random() * 22);
          }
        } else {
          const x = t * w;
          spaceCtx.globalAlpha = Math.sin(Math.PI * t) * 0.6;
          const g = spaceCtx.createLinearGradient(x - 35, 0, x + 35, 0);
          g.addColorStop(0, "#ff3d9100");
          g.addColorStop(0.5, "#ff3d91");
          g.addColorStop(1, "#ff3d9100");
          spaceCtx.fillStyle = g;
          spaceCtx.fillRect(x - 35, 0, 70, h);
        }
        spaceCtx.restore();
      }
    }
    spaceCtx.globalAlpha = 1;
    requestAnimationFrame(drawSpace);
  }
  // Histórico do estado anterior e regras de movimentação.
  function snapshot() {
    history.push({
      grid: clone(grid),
      score,
      combo,
      turn,
      debris: clone(debris),
    });
    if (history.length > 30) history.shift();
  }
  // Calcula e aplica um movimento completo, incluindo merges e combos.
  function move(dir) {
    if (busy || overlay.classList.contains("open")) return;
    const before = clone(grid),
      next = empty(),
      merged = [],
      events = [],
      tileMoves = [];
    let moved = false,
      gained = 0;
    const collisionCells = [];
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
          out.push({
            v: a.v * 2,
            from: [a, b],
            merged: true,
          });
          gained += a.v * 2;
          events.push({
            a,
            b,
            value: a.v * 2,
          });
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
        if (item.merged) merged.push([dest.r, dest.c]);
        else if (movingSource.r !== dest.r || movingSource.c !== dest.c) {
          const nextItem = out[index + 1];
          if (nextItem && nextItem.v !== item.v)
            collisionCells.push([dest.r, dest.c]);
        }
      });
    });
    if (!moved) {
      statusEl.textContent = "SEM MOVIMENTO";
      return;
    }
    snapshot();
    grid = next;
    score += gained;
    turn++;
    const hadMerge = events.length > 0;
    combo = hadMerge ? combo + 1 : 0;
    // Debris ages only on a successful move; two turns of persistence.
    debris.forEach((d) => d.life--);
    debris = debris.filter((d) => d.life > 0);
    events.forEach((e) => {
      const dest = e.a,
        dp = cellCenter(dest.r, dest.c),
        color = e.value >= 64 ? "#ff5c91" : "#7cf7dc";
      burst(dp.x, dp.y, color, 42, 5.2);
      burst(dp.x, dp.y, "#eaffff", 16, 6.4);
      explodeBlock(dp.x, dp.y, e.value);
      addDebris(dest.r, dest.c, e.value);
      floatScore(dp.x, dp.y, e.value);
      feedScore(
        dp.x,
        dp.y,
        Math.min(10, 6 + Math.floor(Math.log2(e.value / 2))),
      );
    });
    // Debris impact is a separate effect, never a tile merge.
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++)
        if (
          before[r][c] &&
          before[r][c] !== grid[r][c] &&
          debris.some((d) => d.r === r && d.c === c)
        ) {
          const p = cellCenter(r, c);
          burst(p.x, p.y, "#ffd36b", 18, 2.2);
          debris = debris.filter((d) => !(d.r === r && d.c === c));
        }
    addTile();
    render(merged);
    animateTileMoves(tileMoves, dir);
    collisionCells.forEach(([r, c]) => showCrack(r, c, dir));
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
      e.preventDefault();
      move(map[e.key]);
    }
  });
  // O gesto pode começar em qualquer área livre da tela, não só sobre o tabuleiro.
  let start = null;
  const interactiveTarget = (target) =>
    target.closest?.(
      'button,input,textarea,select,a,[contenteditable="true"],.overlay,.confirm-menu',
    );
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || interactiveTarget(e.target)) return;
    start = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
  });
  document.addEventListener("pointerup", (e) => {
    if (!start || e.pointerId !== start.pointerId) return;
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y;
    start = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "down"
          : "up",
    );
  });
  document.addEventListener("pointercancel", () => {
    start = null;
  });
  const stageResizeObserver = new ResizeObserver(() => {
    resizeCanvas();
    ensureFXAnimation();
  });
  stageResizeObserver.observe(stage);
  window.addEventListener("resize", () => {
    resizeCanvas();
    spaceGridWidth = 0;
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      ensureFXAnimation();
      if (scoreFlights.length && !scoreFlightFrame)
        scoreFlightFrame = requestAnimationFrame(drawScoreFlights);
      requestAnimationFrame(drawSpace);
    }
  });
  init();
  resizeCanvas();
  ensureFXAnimation();
  drawSpace();
})();
