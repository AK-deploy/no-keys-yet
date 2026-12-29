// node film/shoot.mjs stills OUT 1.5 4 9 ...      pictures at those seconds
// node film/shoot.mjs film OUT.mp4 FROM TO [N]    seconds FROM to TO, N renders a frame
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { FPS } from "./time.js";
const { chromium } = createRequire(`${process.cwd()}/`)("playwright");
const [mode, out, ...rest] = process.argv.slice(2), N = +(process.env.N ?? (mode === "stills" ? 24 : 40));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".jpg": "image/jpeg", ".json": "application/json" };
let take;
const server = createServer((q, r) => {
  if (q.method === "POST") {
    const parts = [];
    q.on("data", (d) => parts.push(d)).on("end", async () => (await take(Buffer.concat(parts)), r.end("ok")));
    return;
  }
  try {
    const f = join(process.cwd(), normalize(new URL(q.url, "http://x").pathname));
    const body = readFileSync(f);
    r.setHeader("content-type", TYPES[extname(f)] ?? "application/octet-stream");
    r.end(body);
  } catch {
    r.statusCode = 404;
    r.end();
  }
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ channel: "chromium", args: ["--no-sandbox", "--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface", ...(process.env.FLAGS ?? "--disable-accelerated-2d-canvas --force-gpu-mem-available-mb=12000 --disable-gpu-watchdog").split(" ").filter(Boolean)] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on("pageerror", (e) => console.log("!", e.message, e.stack?.split("\n")[1]));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && !m.text().includes("404") && console.log("!", m.text().slice(0, 400)));
const t0 = Date.now();
await page.goto(`http://localhost:${port}/film/index.html${process.env.DEBUGFILM ? "?debug" : ""}`);
await page.waitForFunction("window.filmReady", null, { timeout: 240_000 });
console.log(`set built in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
const draw = (n) => page.evaluate(async ([n, N]) => { const b = await film.draw(n, N); await fetch("/", { method: "POST", body: b }); }, [n, N]);
if (mode === "stills") {
  mkdirSync(out, { recursive: true });
  for (const s of rest.map(Number).sort((a, b) => a - b)) {
    take = (b) => writeFileSync(`${out}/${s.toFixed(2).padStart(6, "0")}.jpg`, b);
    const t = Date.now();
    await draw(Math.round(s * FPS));
    console.log(s, `${((Date.now() - t) / 1000).toFixed(1)} s`);
  }
} else {
  const [from, to] = rest.map((s) => Math.round(+s * FPS));
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", FPS, "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "14", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] });
  take = (b) => new Promise((yes) => (ff.stdin.write(b) ? yes() : ff.stdin.once("drain", yes)));
  const t = Date.now();
  for (let n = from; n < to; n++) {
    await draw(n);
    if ((n - from) % 90 === 89) console.log(`${n / FPS} s, ${((n - from + 1) / ((Date.now() - t) / 1000)).toFixed(2)} frames a second`);
  }
  ff.stdin.end();
  await new Promise((yes) => ff.on("close", yes));
}
await browser.close();
process.exit(0);
