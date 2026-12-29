// Which way of starting Chrome draws on the graphics card?
import { createRequire } from "node:module";
const { chromium } = createRequire(`${process.cwd()}/`)("playwright");
const tries = {
  vulkan: ["--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface"],
  "vulkan+webgpu": ["--use-angle=vulkan", "--enable-features=Vulkan", "--disable-vulkan-surface", "--enable-unsafe-webgpu"],
  egl: ["--use-gl=angle", "--use-angle=gl-egl"],
  gl: ["--use-gl=egl"],
};
for (const [name, args] of Object.entries(tries)) {
  let b;
  try {
    b = await chromium.launch({ channel: "chromium", timeout: 20_000, args: ["--no-sandbox", "--ignore-gpu-blocklist", "--enable-gpu", ...args] });
    const p = await b.newPage();
    const r = await Promise.race([p.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      return gl ? gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL) : "no webgl";
    }), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 20_000))]);
    console.log(name, "->", r);
  } catch (e) {
    console.log(name, "->", e.message.slice(0, 160).replaceAll("\n", " "));
  }
  await b?.close().catch(() => {});
}
process.exit(0);
