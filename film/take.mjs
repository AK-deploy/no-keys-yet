// Films the live site as it runs: node film/take.mjs visit|train
// The visit waits for somebody to open the link it writes to takes/visit/link.txt.
// SLOW=12   the page's clock runs 12 times slower, so a slow machine still films it at full sharpness
// AGAIN=ID  no new visit: the recorded moves of shift ID are played back to the same page
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(`${process.cwd()}/`)("playwright");
const name = process.argv[2], SITE = "https://no-keys-yet.pages.dev", dir = `film/takes/${name}`, FPS = 30;
const SLOW = +(process.env.SLOW ?? 1), { AGAIN } = process.env;
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: "chromium", args: ["--no-sandbox", "--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 576 }, deviceScaleFactor: 1.875 });
page.on("pageerror", (e) => console.log("!", e.message));
// this Chrome drops its first graphics context while the card wakes up
await page.evaluate(async () => {
  for (let i = 0; i < 6; i++) {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    await new Promise((yes) => setTimeout(yes, 1800));
    if (!gl.isContextLost()) break;
  }
});
const cdp = await page.context().newCDPSession(page), rest = (ms) => page.waitForTimeout(ms * SLOW), within = (ms) => ({ timeout: ms * SLOW });
if (SLOW > 1) {
  await page.addInitScript((slow) => {
    const now = performance.now.bind(performance), frame = requestAnimationFrame.bind(window), later = setTimeout.bind(window);
    performance.now = () => now() / slow;
    window.requestAnimationFrame = (f) => frame((t) => f(t / slow));
    window.setTimeout = (f, ms = 0, ...a) => later(f, ms * slow, ...a);
  }, SLOW);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / SLOW });
}
let began = Infinity;
if (AGAIN) {
  // when each recorded move reaches the page, in seconds, as near as the first take shows it
  const whole = await (await fetch(`${SITE}/api/shift/${AGAIN}`)).json(), came = [0, 0.5, 2, 4.5, 8.4, 10, 12.2, 13.8];
  if (!whole.closed || whole.steps !== came.length) throw new Error("not that shift");
  const upTo = (k) => {
    if (k === whole.steps) return whole;
    const { count, receipt, obs, ...open } = whole, turns = [];
    for (const t of whole.turns) {
      const steps = t.steps.slice(0, k - turns.reduce((n, u) => n + u.steps.length, 0));
      turns.push({ ...t, steps });
      if (steps.length < t.steps.length) break;
    }
    return { ...open, steps: k, closed: false, turns };
  };
  await page.route("**/api/shift", (r) => r.fulfill({ json: { id: AGAIN } }));
  await page.route(`**/api/shift/${AGAIN}`, (r) => r.fulfill({ json: upTo(came.filter((c) => c <= (Date.now() - began) / 1000 / SLOW).length) }));
}
await page.goto(`${SITE}/?seed=film-9`);
if (SLOW > 1) await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 / SLOW });
await page.waitForFunction("window.ready", null, within(60_000));
await rest(6000);
// note every noise the page makes, and when
await page.evaluate(async () => {
  const { sound } = await import("/sound.js");
  window.noises = [];
  for (const k of ["till", "ring", "blip", "print", "keys", "shutter"]) {
    const make = sound[k].bind(sound);
    sound[k] = (a) => (noises.push([k, Date.now() / 1000, a ?? null]), make(a));
  }
});

const shots = [], marks = {};
let t0;
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  t0 ??= metadata.timestamp;
  shots.push([(metadata.timestamp - t0) / SLOW, Buffer.from(data, "base64")]);
  cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});
const mark = (m) => ((marks[m] = (Date.now() / 1000 - t0) / SLOW), console.log(m, marks[m].toFixed(1)));
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 93, maxWidth: 1920, maxHeight: 1080 });
await page.mouse.move(512, 160);
await rest(700);
mark("roll");
const press = async (what) => {
  const box = await page.locator(what).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  await rest(150);
  await page.mouse.down();
  await rest(70);
  await page.mouse.up();
};
if (name === "visit") {
  await press("text=Your agent");
  await page.waitForSelector(".offer");
  mark("offer");
  await rest(2600);
  writeFileSync(`${dir}/link.txt`, (await page.textContent(".line-to-copy")).match(/https\S+/)[0]);
  if (AGAIN) began = Date.now() + 1000 * SLOW;
  await page.waitForSelector("text=It is working", within(120_000));
  mark("working");
  await page.waitForSelector("body[data-now=count]", within(240_000));
  mark("count");
  await page.waitForSelector("text=Again", within(60_000));
  mark("done");
  await rest(3000);
} else {
  await press("text=Train one");
  await page.waitForSelector("text=Train them");
  mark("open");
  await rest(2200);
  await press("text=Train them");
  mark("train");
  await page.waitForSelector("text=Open up", within(120_000));
  mark("trained");
  await rest(1500);
  await press("text=Open up");
  mark("shift");
  await page.waitForSelector("text=Pay for smiles", within(120_000));
  mark("done");
  await rest(3000);
}
mark("end");
await cdp.send("Page.stopScreencast");
let k = 0, n = 0;
for (; n / FPS < marks.end; n++) {
  while (k + 1 < shots.length && shots[k + 1][0] <= n / FPS) k++;
  writeFileSync(`${dir}/${String(n).padStart(5, "0")}.jpg`, shots[k][1]);
}
writeFileSync(`${dir}/marks.json`, JSON.stringify(marks));
writeFileSync(`${dir}/noises.json`, JSON.stringify((await page.evaluate("noises")).map(([k, t, a]) => [k, (t - t0) / SLOW, a])));
console.log(`${shots.length} pictures in ${marks.end.toFixed(1)} s, ${(shots.length / marks.end).toFixed(1)} a second; ${n} frames`);
await browser.close();
process.exit(0);
