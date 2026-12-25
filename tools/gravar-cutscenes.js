// Grava as cutscenes em vídeo, quadro a quadro, para o celular só precisar reproduzir.
// Uso (na raiz do projeto, com playwright e ffmpeg instalados): node tools/gravar-cutscenes.js
// Rode de novo sempre que alterar um arquivo em cutscenes/.
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");

const FPS = 30;
const SCENES = {
  "caveira-64": 5.2,
  "escada-de-jacob-128": 19.5,
  "ofanim-256": 15.5,
  "serafim-512": 14,
};

(async () => {
  const browser = await chromium.launch();
  for (const [name, seconds] of Object.entries(SCENES)) {
    const page = await browser.newPage({ viewport: { width: 720, height: 800 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Relógio controlado: cada quadro avança exatamente 1/FPS, sem depender da máquina.
    await page.addInitScript(() => {
      let now = 0;
      let queue = [];
      performance.now = () => now;
      window.requestAnimationFrame = (fn) => queue.push(fn);
      window.cancelAnimationFrame = () => {};
      window.__step = (ms) => {
        now += ms;
        const run = queue;
        queue = [];
        run.forEach((fn) => fn(now));
      };
    });
    await page.goto("file://" + path.resolve("cutscenes", name + ".html"));
    const output = path.resolve("cutscenes", "video", name + ".mp4");
    const ffmpeg = spawn("ffmpeg", [
      "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
      "-c:v", "libx264", "-profile:v", "main", "-preset", "slow", "-crf", "31",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", output,
    ], { stdio: ["pipe", "inherit", "inherit"] });
    for (let i = 0; i < Math.round(seconds * FPS); i++) {
      await page.evaluate((ms) => window.__step(ms), 1000 / FPS);
      const frame = await page.screenshot({ type: "jpeg", quality: 90 });
      if (!ffmpeg.stdin.write(frame)) await once(ffmpeg.stdin, "drain");
    }
    ffmpeg.stdin.end();
    const [code] = await once(ffmpeg, "close");
    console.log(name, code === 0 ? "ok" : "falhou", errors.slice(0, 3));
    await page.close();
  }
  await browser.close();
})();
