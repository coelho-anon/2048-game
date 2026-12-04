(function () {
  "use strict";
  const N = 4,
    boardEl = document.getElementById("board"),
    stage = document.getElementById("stage");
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
  // Efeitos temporários: um único canvas e um único RAF, ativos só durante partículas.
  const fxCanvas = document.getElementById("fx");
  const fxCtx = fxCanvas ? fxCanvas.getContext("2d", { alpha: true }) : null;
  const fxParticles = [];
  const FX_MAX_PARTICLES = 36;
  let fxFrame = 0;
  let fxDpr = 1;
  let fxWidth = 0;
  let fxHeight = 0;
  function resizeMergeCanvas() {
    if (!fxCanvas || !fxCtx) return;
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (width === fxWidth && height === fxHeight && dpr === fxDpr) return;
    fxWidth = width;
    fxHeight = height;
    fxDpr = dpr;
    fxCanvas.width = width;
    fxCanvas.height = height;
    fxCanvas.style.width = rect.width + "px";
    fxCanvas.style.height = rect.height + "px";
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function clearMergeEffects() {
    if (fxFrame) cancelAnimationFrame(fxFrame);
    fxFrame = 0;
    fxParticles.length = 0;
    if (fxCtx && fxCanvas) fxCtx.clearRect(0, 0, fxCanvas.width / fxDpr, fxCanvas.height / fxDpr);
  }
  function spawnMergeEffects(mergedCells) {
    if (!fxCanvas || !fxCtx || document.hidden || !mergedCells.length) return;
    resizeMergeCanvas();
    const stageRect = stage.getBoundingClientRect();
    const cellCount = Math.min(mergedCells.length, 3);
    const perMerge = window.matchMedia("(max-width: 600px)").matches ? 4 : 6;
    for (let index = 0; index < cellCount; index++) {
      const [r, c] = mergedCells[index];
      const cell = boardEl.children[r * N + c];
      if (!cell) continue;
      const rect = cell.getBoundingClientRect();
      const x = rect.left - stageRect.left + rect.width / 2;
      const y = rect.top - stageRect.top + rect.height / 2;
      const amount = Math.min(perMerge, FX_MAX_PARTICLES - fxParticles.length);
      for (let i = 0; i < amount; i++) {
        const angle = (Math.PI * 2 * i) / amount + Math.random() * 0.35;
        const speed = 0.7 + Math.random() * 1.1;
        fxParticles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.45,
          born: performance.now(),
          life: 280 + Math.random() * 120,
          size: 1.4 + Math.random() * 1.8,
          color: i % 5 === 0 ? "#ffffff" : "#7cf7dc"
        });
      }
    }
    if (fxParticles.length && !fxFrame) fxFrame = requestAnimationFrame(drawMergeEffects);
  }
  function drawMergeEffects(now) {
    fxFrame = 0;
    if (!fxCtx || !fxCanvas) return;
    if (document.hidden) {
      clearMergeEffects();
      return;
    }
    const width = fxCanvas.width / fxDpr;
    const height = fxCanvas.height / fxDpr;
    fxCtx.clearRect(0, 0, width, height);
    const step = Math.min(32, Math.max(0, now - (drawMergeEffects.lastTime || now)));
    drawMergeEffects.lastTime = now;
    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const p = fxParticles[i];
      const age = now - p.born;
      if (age >= p.life) {
        fxParticles.splice(i, 1);
        continue;
      }
      const delta = step / 16.67;
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.vy += 0.035 * delta;
      const alpha = Math.max(0, 1 - age / p.life);
      if (alpha <= 0.01) {
        fxParticles.splice(i, 1);
        continue;
      }
      fxCtx.globalAlpha = alpha;
      fxCtx.fillStyle = p.color;
      fxCtx.fillRect(p.x, p.y, p.size, p.size);
    }
    fxCtx.globalAlpha = 1;
    if (fxParticles.length) fxFrame = requestAnimationFrame(drawMergeEffects);
    else {
      drawMergeEffects.lastTime = 0;
      fxCtx.clearRect(0, 0, width, height);
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearMergeEffects();
  });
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
    busy = false,
    turn = 0,
    lastMove = 0,
    displayedScore = 0,
    scoreAnimFrame = 0;
  best = Number(localStorage.getItem("impact2048-best") || 0);
  bestEl.textContent = best;
  const clone = (o) => JSON.parse(JSON.stringify(o));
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
    clearMergeEffects();
    overlay.classList.remove("open");
    galleryOverlay.classList.remove("open");
    grid = empty();
    score = 0;
    displayedScore = 0;
    if (scoreAnimFrame) cancelAnimationFrame(scoreAnimFrame);
    scoreAnimFrame = 0;
    combo = 0;
    turn = 0;
    history = [];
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
    boardEl.querySelectorAll(".tile").forEach((tile) => {
      if (tile.getAnimations) tile.getAnimations().forEach((animation) => animation.cancel());
    });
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
    statusEl.textContent = "DATA UPLINK: BÔNUS +" + bonus;
  }
  function shake(hard) {
    stage.classList.remove("shake", "hard");
    void stage.offsetWidth;
    stage.classList.add("shake");
    if (hard) stage.classList.add("hard");
    setTimeout(() => stage.classList.remove("shake", "hard"), 420);
  }
  function animateTileMoves(moves, dir) {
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
    });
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
    addTile();
    render(merged);
    spawnMergeEffects(merged);
    animateTileMoves(tileMoves, dir);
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
  let start = null;
  boardEl.addEventListener("pointerdown", (e) => {
    start = {
      x: e.clientX,
      y: e.clientY,
    };
    boardEl.setPointerCapture(e.pointerId);
  });
  boardEl.addEventListener("pointerup", (e) => {
    if (!start) return;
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
  init();
})();
