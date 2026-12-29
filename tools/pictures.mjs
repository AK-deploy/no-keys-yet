// Opens every screen in a real browser, photographs it, counts the words on it and reports page errors.
//   npm i playwright && npx playwright install --with-deps chromium
//   node tools/pictures.mjs https://no-keys-yet.pages.dev pictures [desk|phone] [round|turn|clinic|train|board|agent]
// GPU=vulkan or GPU=gl-egl picks how a machine without a screen draws; the default is software.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { AGENTS } from "../web/engine/agents.js";

const { chromium } = createRequire(`${process.cwd()}/`)("playwright");
const [base = "http://localhost:8080", out = "pictures", which, only] = process.argv.slice(2);
const SIZES = {
  desk: { viewport: { width: 1512, height: 850 } },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
const gpu = { vulkan: ["--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"], "gl-egl": ["--use-angle=gl-egl"], metal: ["--use-angle=metal"] }[process.env.GPU] ?? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chromium", args: ["--no-sandbox", "--ignore-gpu-blocklist", "--enable-gpu", ...gpu] });
let bad = 0;

const words = () => {
  const seen = (e) => {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    return r.width > 0 && r.bottom > 0 && r.top < innerHeight && c.visibility !== "hidden" && +c.opacity > 0.1 && !["SCRIPT", "STYLE", "NOSCRIPT"].includes(e.tagName);
  };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), said = [];
  while (walk.nextNode()) if (walk.currentNode.textContent.trim() && seen(walk.currentNode.parentElement)) said.push(walk.currentNode.textContent.trim());
  return said.join(" ").split(/\s+/).length;
};

for (const size of which ? [which] : Object.keys(SIZES)) {
  const screens = {
    async round(p, shot) {
      await shot("1-front");
      await p.click("#bar .go");
      await p.waitForTimeout(5000);
      await shot("2-shift");
      await p.click("text=Skip");
      await p.waitForTimeout(1200);
      await shot("3-ask");
      await p.evaluate("choose(0)");
      await p.waitForSelector("body[data-now=done]", { timeout: 60_000 });
      await p.waitForTimeout(1500);
      await shot("4-done");
    },
    async turn(p, shot) {
      await p.click("text=Your turn");
      await p.waitForTimeout(3500);
      await shot("5-turn");
      await p.click("#tray .tools button:not(:disabled):not(.only-phone)");
      await p.waitForTimeout(2000);
      await shot("6-looked");
    },
    async clinic(p, shot) {
      await p.click("#places button >> nth=1");
      await p.click("text=Your turn");
      await p.waitForTimeout(3500);
      await p.click("#tray .tools button:not(:disabled):not(.only-phone)");
      await p.waitForTimeout(2000);
      await shot("6-clinic");
    },
    async train(p, shot) {
      await p.click("text=Train one");
      await p.waitForTimeout(2500);
      await shot("7-train");
    },
    async board(p, shot) {
      await p.click("#corner button >> nth=0");
      await p.waitForTimeout(3500);
      await shot("8-board");
    },
    async agent(p, shot) {
      await p.click("text=Your agent");
      await p.waitForSelector(".offer");
      await p.waitForTimeout(2000);
      await shot("9-offer");
      const id = (await p.textContent(".line-to-copy")).match(/hire\/(\w+)/)[1], url = `${base}/api/shift/${id}`, agent = AGENTS.careful();
      let { obs } = await (await fetch(url)).json(), done = false;
      for (let i = 0; !done; i++) {
        const r = await (await fetch(url, { method: "POST", body: JSON.stringify(agent(obs)) })).json();
        if (r.error) throw new Error(r.error);
        ({ obs, done } = r);
        if (i === 3) await shot("10-visitor");
        await p.waitForTimeout(500);
      }
      await p.waitForSelector("text=Again", { timeout: 90_000 });
      await p.waitForTimeout(1000);
      await shot("11-till");
    },
  };
  for (const [name, walk] of Object.entries(screens)) {
    if (only && only !== name) continue;
    const p = await browser.newPage(SIZES[size]), start = Date.now(), said = (m) => (bad++, console.log(`  ! ${size} ${name}: ${m.slice(0, 300)}`));
    p.on("pageerror", (e) => said(e.message));
    p.on("console", (m) => m.type() === "error" && said(m.text()));
    try {
      await p.goto(`${base}/?seed=film-3`);
      await p.waitForFunction("window.ready", null, { timeout: 60_000 });
      console.log(`${size} ${name}: ready in ${((Date.now() - start) / 1000).toFixed(1)} s`);
      if (name === "round") console.log(`  drawn by ${await p.evaluate(() => {
        const gl = document.createElement("canvas").getContext("webgl2");
        return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
      })}`);
      await p.waitForTimeout(1500);
      await walk(p, async (n) => {
        await p.screenshot({ path: `${out}/${size}-${n}.jpg`, type: "jpeg", quality: 85, timeout: 60_000 });
        console.log(`  ${size}-${n}  ${await p.evaluate(words)} words`);
      });
    } catch (e) {
      said(e.message);
    }
    await p.close();
  }
}
await browser.close();
console.log(bad ? `${bad} problems` : "no page errors");
process.exitCode = bad ? 1 : 0;
