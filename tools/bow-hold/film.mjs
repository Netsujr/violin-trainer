// Films the bow hold into src/assets/bow-hold.mp4, from the repo's folder: node tools/bow-hold/film.mjs. Needs Chrome and
// ffmpeg, and takes a few minutes. Chrome drops the page now and then, so it starts a new one every 40 frames.
import { chromium } from "playwright-core"; import { execFileSync } from "node:child_process"; import fs from "node:fs";
const mode = 1, name = "bow-hold", // 0 is the realistic hand, 2 the wooden one.
  FPS = 24, N = Math.round(6 * 2.2 * FPS), dir = "/tmp/bow-hold-frames"; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
const file = (i) => `${dir}/${String(i).padStart(4, "0")}.png`; let rounds = 0;
while (rounds++ < 25) {
  const todo = [...Array(N).keys()].filter((i) => !fs.existsSync(file(i))).slice(0, 40); if (!todo.length) break;
  const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
  try { const p = await b.newPage(); await p.goto("file://" + import.meta.dirname + "/render.html"); await p.evaluate(() => init(840, 600));
    for (const i of todo) { const u = await p.evaluate(([t, m]) => { const u = draw(t, m, 2); const x = new Uint8Array(4); let blank = gl.isContextLost(); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { gl.readPixels(i * 105 + 3, j * 150 + 3, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, x); if (!x[2]) blank = true; } return blank ? null : u; }, [i / N * 6, mode]); if (!u) { console.log(name, "lost at", i); break; } fs.writeFileSync(file(i), Buffer.from(u.split(",")[1], "base64")); }
  } catch (e) { console.log(name, String(e).slice(0, 120)); }
  await b.close();
}
const have = fs.readdirSync(dir).length; if (have !== N) { console.log(name, "only", have, "of", N); process.exit(1); }
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", FPS, "-i", `${dir}/%04d.png`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "21", "-preset", "slow", "-g", "12", "-movflags", "+faststart", "src/assets/bow-hold.mp4"]); console.log(name, "complete", N);
