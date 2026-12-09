/* 2048 Impact Edition — adaptive Web Audio engine (no external assets). */
(function (global) {
  "use strict";
  const STORAGE = "impact2048-audio-preferences";
  const defaults = { enabled: false, master: 0.78, music: 0.42, sfx: 0.72 };
  let prefs = { ...defaults };
  try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(STORAGE) || "{}") }; } catch (_) {}
  let ctx = null, masterBus = null, musicBus = null, sfxBus = null, filter = null;
  let scheduler = 0, nextStepAt = 0, step = 0, intensity = 0, combo = 0, active = false;
  let nodes = new Set(), lastMoveAt = 0, lastSpawnAt = 0, lastSfxAt = Object.create(null);
  const BPM = 128, STEP = 60 / BPM / 4;
  const roots = [220, 174.61, 130.81, 196], scale = [0, 3, 5, 7, 10, 12, 15, 17];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
  function remember() { try { localStorage.setItem(STORAGE, JSON.stringify(prefs)); } catch (_) {} }
  function track(node) { nodes.add(node); node.onended = () => nodes.delete(node); return node; }
  function osc(freq, duration, type, gain, when, bus, detune) {
    if (!ctx || !bus) return;
    const o = track(ctx.createOscillator()), g = track(ctx.createGain());
    o.type = type || "sine"; o.frequency.setValueAtTime(Math.max(20, freq), when);
    if (detune) o.detune.setValueAtTime(detune, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    o.connect(g); g.connect(bus); o.start(when); o.stop(when + duration + 0.025);
  }
  function noise(duration, gain, when, cutoff, bus) {
    const targetBus = bus || sfxBus;
    if (!ctx || !targetBus) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = track(ctx.createBufferSource()), g = track(ctx.createGain()), f = ctx.createBiquadFilter();
    src.buffer = buffer; f.type = "highpass"; f.frequency.value = cutoff || 1200;
    g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    src.connect(f); f.connect(g); g.connect(targetBus); src.start(when); src.stop(when + duration);
  }
  function setBusLevels() {
    if (!ctx) return;
    const now = ctx.currentTime;
    masterBus.gain.setTargetAtTime(prefs.master, now, 0.035);
    musicBus.gain.setTargetAtTime(prefs.music, now, 0.08);
    sfxBus.gain.setTargetAtTime(prefs.sfx, now, 0.025);
  }
  async function init() {
    if (!ctx) {
      const Audio = global.AudioContext || global.webkitAudioContext;
      if (!Audio) return false;
      ctx = new Audio();
      masterBus = ctx.createGain(); musicBus = ctx.createGain(); sfxBus = ctx.createGain();
      filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 14500; filter.Q.value = 0.55;
      musicBus.connect(filter); filter.connect(masterBus); sfxBus.connect(masterBus); masterBus.connect(ctx.destination);
      setBusLevels();
      document.addEventListener("visibilitychange", onVisibility);
      global.addEventListener("pagehide", destroy, { once: true });
    }
    if (ctx.state !== "running") { try { await ctx.resume(); } catch (_) { return false; } }
    return ctx.state === "running";
  }
  async function enable() {
    prefs.enabled = true; remember();
    const ok = await init();
    if (ok) startMusic();
    return ok;
  }
  async function disable() {
    prefs.enabled = false; remember(); stopMusic();
    if (ctx && ctx.state === "running") { try { await ctx.suspend(); } catch (_) {} }
  }
  function startMusic() {
    if (!ctx || !prefs.enabled || active || ctx.state !== "running") return;
    active = true; nextStepAt = ctx.currentTime + 0.06; step = 0;
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
    musicBus.gain.linearRampToValueAtTime(prefs.music, ctx.currentTime + 0.9);
    scheduler = global.setInterval(schedule, 25);
  }
  function stopMusic() {
    active = false;
    if (scheduler) global.clearInterval(scheduler);
    scheduler = 0;
    if (ctx && musicBus) {
      const now = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(now);
      musicBus.gain.setValueAtTime(Math.max(0.0001, musicBus.gain.value), now);
      musicBus.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    }
  }
  function schedule() {
    if (!ctx || !active || ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (nextStepAt < now - STEP * 2) nextStepAt = now + 0.04; // never replay missed beats
    while (nextStepAt < now + 0.14) {
      const s = step % 16, root = roots[Math.floor(step / 16) % roots.length], beat = s % 4 === 0;
      const base = root / 2;
      if (s === 0 || s === 8) osc(base, 0.24, "triangle", 0.19, nextStepAt, musicBus);
      if (s === 0 || s === 4 || s === 8 || s === 12) {
        const kick = track(ctx.createOscillator()), kg = track(ctx.createGain());
        kick.type = "sine"; kick.frequency.setValueAtTime(105, nextStepAt); kick.frequency.exponentialRampToValueAtTime(42, nextStepAt + 0.12);
        kg.gain.setValueAtTime(0.2, nextStepAt); kg.gain.exponentialRampToValueAtTime(0.0001, nextStepAt + 0.15);
        kick.connect(kg); kg.connect(musicBus); kick.start(nextStepAt); kick.stop(nextStepAt + 0.16);
      }
      if (intensity >= 1 && s % 2 === 0) noise(0.035, 0.022, nextStepAt, 6500, musicBus);
      if (intensity >= 2 && s % 2 === 0) {
        const n = scale[(s / 2 + Math.floor(step / 16)) % scale.length];
        osc(root * Math.pow(2, n / 12) * 2, 0.11, "sine", 0.035, nextStepAt, musicBus);
      }
      if (intensity >= 3 && (s === 0 || s === 6 || s === 10 || s === 14)) {
        osc(root * 2, 0.32, "sawtooth", 0.025, nextStepAt, musicBus, s === 10 ? 7 : 0);
      }
      if (combo >= 3 && beat) noise(0.055, 0.035 + Math.min(0.035, combo * 0.002), nextStepAt, 1800, musicBus);
      if (combo >= 5 && s === 14) osc(root * 4, 0.2, "triangle", 0.055, nextStepAt, musicBus);
      if (combo >= 7 && s === 0) osc(root * 3, 0.38, "sine", 0.065, nextStepAt, musicBus);
      nextStepAt += STEP; step++;
    }
  }
  function setIntensity(value) { intensity = clamp(Math.round(value), 0, 3); }
  function setCombo(value) { combo = clamp(Math.round(value), 0, 99); }
  function setVolume(values) {
    if (!values) return;
    ["master", "music", "sfx"].forEach(k => { if (values[k] !== undefined) prefs[k] = clamp(values[k], 0, 1); });
    remember(); setBusLevels();
  }
  function sfx(name, opts) {
    if (!ctx || !prefs.enabled || ctx.state !== "running") return;
    const now = ctx.currentTime, o = opts || {};
    const limits = { move: 85, spawn: 120, merge: 0, combo: 250, click: 90, impact: 220, big: 350, best: 500, win: 600, lose: 600 };
    if (limits[name] && now - (lastSfxAt[name] || 0) < limits[name] / 1000) return;
    lastSfxAt[name] = now;
    if (name === "move") { osc(260, 0.045, "sine", 0.025, now, sfxBus); lastMoveAt = now; }
    else if (name === "spawn") { if (now - lastSpawnAt < 0.12) return; lastSpawnAt = now; osc(420, 0.075, "sine", 0.045, now, sfxBus); }
    else if (name === "merge") {
      const level = Math.max(1, Math.log2(Math.max(2, o.level || 2)) - 1);
      osc(230 + Math.min(500, level * 42), 0.22, "triangle", 0.14, now, sfxBus);
      osc(460 + Math.min(900, level * 75), 0.16, "sine", 0.09, now + 0.025, sfxBus);
      noise(0.11, 0.09, now, 900);
    } else if (name === "combo") {
      const count = Math.max(2, o.count || 2); osc(520 + count * 45, 0.24, "square", 0.045, now, sfxBus);
      osc(780 + count * 55, 0.28, "sine", 0.055, now + 0.07, sfxBus);
    } else if (name === "click") osc(600, 0.04, "sine", 0.025, now, sfxBus);
    else if (name === "impact") { noise(0.24, 0.15, now, 180); osc(72, 0.3, "sine", 0.18, now, sfxBus); }
    else if (name === "big") { osc(660, 0.28, "triangle", 0.12, now, sfxBus); osc(990, 0.38, "sine", 0.08, now + 0.1, sfxBus); }
    else if (name === "best" || name === "win") { [0, 4, 7, 12].forEach((n, i) => osc(440 * Math.pow(2, n / 12), 0.45, "sine", 0.09, now + i * 0.085, sfxBus)); }
    else if (name === "lose") { osc(220, 0.65, "triangle", 0.13, now, sfxBus); osc(110, 0.8, "sine", 0.1, now + 0.16, sfxBus); stopMusic(); }
  }
  function onVisibility() {
    if (!ctx || !prefs.enabled) return;
    if (document.hidden) { if (active) stopMusic(); }
    else if (ctx.state !== "closed") {
      ctx.resume().then(() => { if (prefs.enabled && !document.hidden) startMusic(); }).catch(() => {});
    }
  }
  async function toggle() { if (prefs.enabled) { await disable(); return false; } return enable(); }
  function destroy() {
    stopMusic(); nodes.forEach(n => { try { n.stop(); } catch (_) {} }); nodes.clear();
    if (ctx) { try { ctx.close(); } catch (_) {} }
    ctx = masterBus = musicBus = sfxBus = filter = null;
  }
  global.GameAudio = { init, enable, disable, toggle, startMusic, stopMusic, setIntensity, setCombo, setVolume, sfx, destroy, get enabled() { return prefs.enabled; }, get volumes() { return { master: prefs.master, music: prefs.music, sfx: prefs.sfx }; } };
})(window);
