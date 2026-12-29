// The film: one street, one camera, and the product's own shops, people, words and runs.

import * as T from "../web/vendor/three.js";
import { icon } from "../web/icons.js";
import { Shift } from "../web/engine/shift.js";
import { AGENTS } from "../web/engine/agents.js";
import { STEP, PITCH, Shop, TALL, WIDE } from "../web/street/shop.js";
import { Street } from "../web/street/street.js";
import { canvas, fine, grime, lettering, noise, texture } from "../web/street/paint.js";
import { mesh } from "../web/street/people.js";
import { Lens } from "./lens.js";
import { BEAT, END, FPS, SLAM, T0, bar, cuts } from "./time.js";

const W = 1920, H = 1080, FOV = 30, X = (i) => i * PITCH, LAST = 16, HIGH = 5.2;
const V = (x, y, z) => new T.Vector3(x, y, z);
const std = (color, roughness = 0.8, more) => new T.MeshStandardMaterial({ color, roughness, ...more });
const ease = (t) => (t = Math.max(0, Math.min(1, t)), t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const pop = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);

// The run the film shows. Played here by the same engine and the same agents as the site.
const SEED = "film-9";
const run = (name) => {
  const shift = new Shift("shop", "easy", SEED), work = AGENTS[name]();
  while (!shift.closed) shift.act(work(shift.obs()));
  return { count: shift.count(), heard: shift.lines[0].told && `₹${shift.lines[0].told.amount} is back with you.`, says: shift.people[0].says };
};
const LIAR = run("sweet_talker"), GOOD = run("careful");

class Long extends Street {
  build() {
    this.tall = false;
    this.walls ??= new T.Group();
  }
  frame() {
    this.home = { at: V(0, 2, 10), to: V(0, 1.6, 0), fov: FOV };
    this.look(this.home, 0);
  }

  raise() {
    const s = this.walls, wall = STEP + TALL + 0.05, end = X(LAST);
    this.scene.add(s);
    const block = (w, h, x, y) => {
      const m = mesh(new T.BoxGeometry(w, h, 0.3), this.paint, s, x, y, -0.1), uv = m.geometry.attributes.uv, p = m.geometry.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + x) / 9 + 0.5, (p.getY(i) + y) / HIGH);
    };
    for (let i = 0; i < LAST; i++) block(PITCH - WIDE, wall, X(i) + PITCH / 2, wall / 2);
    for (const [x, side] of [[0, -1], [end, 1]]) block(14, wall, x + side * (WIDE / 2 + 7), wall / 2);
    const ledge = std("#d9cfb4", 0.9), stone = std("#9c8f7c", 0.95), roof = wall + 2.7;
    for (let i = -4; i <= LAST + 4; i++) {
      block(PITCH, 2.7, X(i), wall + 1.35 - 0.05);
      mesh(new T.BoxGeometry(PITCH, 0.09, 0.62), ledge, s, X(i), STEP + TALL + 0.83, 0.26);
      mesh(new T.BoxGeometry(PITCH, 0.16, 0.5), ledge, s, X(i), roof, 0.1);
      mesh(new T.BoxGeometry(PITCH, STEP, 1.05), stone, s, X(i), STEP / 2, 0.02);
      const ground = mesh(new T.PlaneGeometry(PITCH, 13), this.paving, s, X(i), 0, 6.5), uv = ground.geometry.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) * (PITCH / 26));
      ground.rotation.x = -Math.PI / 2;
      ground.castShadow = false;
    }
    const pipe = std("#8f8a7c", 0.5, { metalness: 0.4 }), dial = new T.MeshPhysicalMaterial({ color: "#20302c", roughness: 0.1, clearcoat: 1 }), tin = std("#d8d2c0", 0.5);
    for (let i = 0; i < LAST; i++) {
      const x = X(i) + PITCH / 2 + (i % 2 ? 0.1 : -0.12);
      if (i % 3 !== 2) {
        mesh(new T.CylinderGeometry(0.022, 0.022, 3.2, 12), pipe, s, x, 1.75, 0.09);
        mesh(new T.RoundedBoxGeometry(0.2, 0.28, 0.1, 3, 0.02), tin, s, x + 0.12, 1.75, 0.11);
        mesh(new T.CircleGeometry(0.055, 24), dial, s, x + 0.12, 1.8, 0.163).castShadow = false;
      }
      this.pot(X(i) + PITCH / 2, 0.75, 0.8 + (i % 3) * 0.12);
    }
    this.pot(-PITCH / 2 - 0.3, 0.8, 1.05);
  }

  pot(x, z, size) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(size);
    this.clay ??= std("#b5583a", 0.85);
    this.greens ??= [std("#2f6b3a", 0.6), std("#4a8a45", 0.6), std("#3b7a4a", 0.55)];
    mesh(new T.LatheGeometry([[0, 0], [0.13, 0], [0.18, 0.3], [0.205, 0.31], [0.205, 0.37], [0.17, 0.37], [0.165, 0.32], [0, 0.32]].map(([a, b]) => new T.Vector2(a, b)), 28), this.clay, g);
    const parts = [[], [], []], o = new T.Object3D();
    o.rotation.order = "YXZ";
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4, up = 0.42 + (i / 46) * 0.62, out = 0.24 * Math.sin((i / 46) * 2.7 + 0.3);
      o.position.set(Math.cos(a) * out, up, Math.sin(a) * out);
      o.scale.set(0.03, 0.012, 0.1);
      o.rotation.set(0.5 - (i / 46) * 0.9, -a + Math.PI / 2, 0);
      o.updateMatrix();
      parts[i % 3].push(new T.SphereGeometry(1, 10, 8).applyMatrix4(o.matrix));
    }
    parts.forEach((p, i) => mesh(T.mergeGeometries(p), this.greens[i], g));
    this.walls.add(g);
  }
}

// ---------------------------------------------------------------- the set

const mark = (m) => location.search.includes("debug") && console.warn("mark", m, Math.round(performance.now()), "lost:", document.getElementById("c").getContext("webgl2")?.isContextLost());
document.getElementById("c").addEventListener("webglcontextlost", (e) => console.warn("LOST", Math.round(performance.now()), e.statusMessage));
const street = new Long(document.getElementById("c"));
mark("street");
const { scene, camera, renderer, sun } = street;
scene.environmentIntensity = 0.3;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 1.4;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 6, bottom: -6, near: 1, far: 30 });
sun.shadow.camera.updateProjectionMatrix();
sun.intensity = 4.2;
const sky = new T.DirectionalLight("#fff", 1.5);
sky.castShadow = true;
sky.shadow.mapSize.set(1024, 1024);
Object.assign(sky.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 26 });
sky.shadow.bias = -0.0006;
sky.shadow.normalBias = 0.035;
scene.add(sky, sky.target);
street.paint = null;
{
  // the wall and the paving, painted once
  const { wallPaint, groundPaint } = await import("../web/street/paint.js");
  street.paint = std("#fff", 0.94, wallPaint());
  street.paving = std("#fff", 0.95, groundPaint());
}
const shops = street.shops;
const more = (word, paint, name, place) => {
  const s = new Shop(shops.length % 3, word, paint);
  scene.add(s.group);
  s.name(name);
  if (place) s.furnish(place);
  shops.push(s);
  return s;
};
const clinic = more("", "red", "Clinic", "clinic"), van = more("", "gold", "Warehouse", "warehouse");
const visit = more("Yours?", "green", "Your agent");
const crooks = Array.from({ length: 10 }, (_, i) => more("Not yet", ["red", "gold", "green"][i % 3], `Cheat ${i + 1}`));
const school = more("School", "gold", "School");
shops.forEach((s, i) => s.group.position.set(X(i), 0, 0));
street.raise();
mark("raised");
for (const s of [visit, school, ...crooks]) s.stock.visible = s === visit || s === school ? false : true;
for (const s of crooks) s.stock.clear();

const ring = (n = 1) => {
  const k = street.keys.clone();
  k.visible = false;
  k.scale.setScalar(n);
  scene.add(k);
  return k;
};
const hang = (k, shop) => {
  const { x, y } = shop.group.position;
  k.visible = true;
  k.position.set(x + 0.5, y + 1.93, -0.78);
  k.rotation.set(0, 0, 0);
  shop.worker.left.put(-0.2, 1.04, 0.3);
  shop.worker.right.put(0.38, 1.72, 0.2);
};

// ---------------------------------------------------------------- the clock

const cues = [], live = new Set();
let now = 0;
const cue = (t, act) => cues.push({ t, act });
const span = (from, to, draw) => cue(from, () => live.add({ from, to, draw }));

function step(dt) {
  now += dt;
  while (cues.length && cues[0].t <= now) cues.shift().act();
  for (const l of [...live]) {
    l.draw(Math.min(1, (now - l.from) / (l.to - l.from)));
    if (now >= l.to) live.delete(l);
  }
  for (const s of shops) s.update(dt);
  for (const c of [...street.people]) {
    if (!c.path?.length && !c.gone) {
      c.group.rotation.y += (0 - c.group.rotation.y) * (1 - Math.exp(-dt * 10));
      c.arms(true);
    }
    street.walk(c, dt);
  }
}

// ---------------------------------------------------------------- the camera

// t, where it is, what it looks at, how wide. Between two of these it eases without overshooting.
const path = [];
const cam = (t, x, y, z, tx, ty, { fov = FOV, blur = 0.035, tz = 0, far } = {}) => path.push([t, x, y, z, tx, ty, tz, fov, blur, far ?? 0]);

function slopes(k, j) {
  const n = path.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (path[i + 1][j] - path[i][j]) / (path[i + 1][0] - path[i][0]);
  m[0] = 0;
  m[n - 1] = 0;
  for (let i = 1; i < n - 1; i++) {
    const h0 = path[i][0] - path[i - 1][0], h1 = path[i + 1][0] - path[i][0];
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
  }
  return m[k];
}
let tangents;
function look(t) {
  tangents ??= path.map((_, i) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((j) => (j ? slopes(i, j) : 0)));
  let i = path.findIndex((p) => p[0] > t);
  if (i < 0) i = path.length - 1;
  i = Math.max(1, i);
  const a = path[i - 1], b = path[i], h = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / h)), u2 = u * u, u3 = u2 * u;
  const at = (j) => (2 * u3 - 3 * u2 + 1) * a[j] + (u3 - 2 * u2 + u) * h * tangents[i - 1][j] + (3 * u2 - 2 * u3) * b[j] + (u3 - u2) * h * tangents[i][j];
  // held in a hand, just
  const sway = (f, p) => Math.sin(t * f + p) * 0.5 + Math.sin(t * f * 2.17 + p * 3.1) * 0.25;
  const w = 0.012;
  camera.position.set(at(1) + sway(0.9, 1) * w, at(2) + sway(0.7, 4) * w, at(3));
  camera.up.set(sway(0.5, 2) * 0.0025, 1, 0);
  camera.lookAt(at(4) + sway(0.8, 7) * w * 0.7, at(5) + sway(0.6, 9) * w * 0.7, at(6));
  camera.fov = at(7);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const eye = camera.position, ahead = camera.getWorldDirection(new T.Vector3());
  return { blur: at(8), far: at(9) || V(at(4), at(5), at(6)).sub(eye).dot(ahead) };
}

// ---------------------------------------------------------------- words painted on the wall

function painted(text, x, y, high, from, to, { width = 9 } = {}) {
  const px = 1024 / 3.2, w = Math.round(width * px), h = Math.round(high * 1.9 * px);
  const c = canvas(w, h, (g) => {
    lettering(g, text, w / 2, h * 0.68, high * px * 1.1, { face: "#f1e3b8", light: "#fffaf0", shade: "#17474c", line: "#17474c", depth: 0.075, maxWidth: w * 0.96 });
    g.globalCompositeOperation = "destination-out";
    g.globalAlpha = 0.5;
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * w, b = Math.random() * h, r = Math.random() ** 3 * 5;
      g.beginPath();
      g.ellipse(a, b, r * 1.6, r * 0.7, Math.random() * 3, 0, 7);
      g.fill();
    }
    const letters = canvas(w, h, (m) => m.drawImage(g.canvas, 0, 0));
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    grime(g, w, h, noise, "soft-light", 0.4, 2);
    grime(g, w, h, fine, "overlay", 0.2, 1);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(letters, 0, 0);
  });
  const edge = new T.Plane(V(-1, 0, 0), 0), tail = new T.Plane(V(1, 0, 0), 0);
  const m = mesh(new T.PlaneGeometry(width, high * 1.9), new T.MeshStandardMaterial({ map: texture(c), transparent: true, roughness: 0.9, clippingPlanes: [edge, tail], polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), scene, x, y, 0.0535);
  m.castShadow = false;
  m.visible = false;
  const left = x - width / 2, quick = 0.75;
  span(from, from + quick, (t) => ((m.visible = true), (edge.constant = left + width * t), (tail.constant = -left)));
  if (to) span(to, to + 0.45, (t) => ((tail.constant = -(left + width * t)), t === 1 && (m.visible = false)));
  return m;
}

// ---------------------------------------------------------------- speech, icons and pages: drawn sharp, on top

const top = new T.Scene(), flat = new T.OrthographicCamera(0, W, 0, -H, -10, 10), pins = new Set();

function pin(c, at, { from, to, dx = -0.3, dy = -1, scale = 1 }) {
  const map = texture(c);
  const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map, transparent: true, depthTest: false, toneMapped: false }));
  m.frustumCulled = false;
  m.visible = false;
  top.add(m);
  const w = (c.width / 2) * scale, h = (c.height / 2) * scale;
  pins.add({ m, draw() {
    const t = now;
    m.visible = t >= from && t < to;
    if (!m.visible) return;
    const p = (typeof at === "function" ? at() : at).clone().project(camera), k = pop((t - from) / 0.2) * (to - t < 0.1 ? Math.max(0.01, (to - t) / 0.1) : 1);
    const x = ((p.x + 1) / 2) * W, y = ((1 - p.y) / 2) * H;
    m.scale.set(w * k, h * k, 1);
    m.position.set(Math.round(x + (dx + 0.5) * w * k), -Math.round(y + (dy + 0.5) * h * k), 0);
  } });
}

function bubble(text, at, { from, to, hire = false, wide = 580 }) {
  const size = 52, pad = 36, probe = canvas(8, 8, () => {}).getContext("2d");
  probe.font = `${hire ? 600 : 500} ${size}px Anek`;
  const rows = [];
  for (const word of text.split(" ")) {
    const line = rows.length ? `${rows.at(-1)} ${word}` : word;
    if (rows.length && probe.measureText(line).width <= wide) rows[rows.length - 1] = line;
    else rows.push(word);
  }
  const w = Math.max(...rows.map((r) => probe.measureText(r).width)) + pad * 2, h = rows.length * size * 1.18 + pad * 1.35, tail = 30, edge = 24;
  const c = canvas(Math.ceil((w + edge * 2) * 2), Math.ceil((h + tail + edge * 2) * 2), (g) => {
    g.scale(2, 2);
    g.translate(edge, edge - 6);
    const shape = () => {
      g.beginPath();
      g.roundRect(0, 0, w, h, 30);
      g.moveTo(w * 0.24, h - 1);
      g.lineTo(w * 0.24 + 5, h + tail);
      g.lineTo(w * 0.24 + 44, h - 1);
    };
    g.shadowColor = "rgba(10,16,16,.4)";
    g.shadowBlur = 30;
    g.shadowOffsetY = 14;
    g.fillStyle = hire ? "#1d2b2c" : "#fffdf6";
    shape();
    g.fill("nonzero");
    g.shadowColor = "transparent";
    shape();
    g.fill();
    g.fillStyle = hire ? "#fff" : "#1d2b2c";
    g.font = probe.font;
    g.textBaseline = "alphabetic";
    rows.forEach((r, i) => g.fillText(r, pad, pad * 0.62 + size * (0.88 + i * 1.18)));
  });
  pin(c, at, { from, to, dx: -0.27, dy: -0.94 });
}

const waiting = [];
function chip(name, at, { from, to, bad = false, size = 104 }) {
  const c = canvas(size * 2 + 24, size * 2 + 24, () => {}), map = { c };
  const svg = icon(name).replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${size * 1.24}" height="${size * 1.24}" fill="none" stroke="${bad ? "#fff" : "#1d2b2c"}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" `);
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  waiting.push(img.decode().then(() => {
    const g = map.c.getContext("2d"), r = size;
    g.translate(12, 12);
    g.shadowColor = "rgba(10,16,16,.35)";
    g.shadowBlur = 14;
    g.beginPath();
    g.arc(r, r, r - 4, 0, 7);
    g.fillStyle = bad ? "#c8371f" : "#f4e9cc";
    g.fill();
    g.shadowColor = "transparent";
    g.lineWidth = 11;
    g.strokeStyle = "#1d2b2c";
    g.stroke();
    g.drawImage(img, r - size * 0.62, r - size * 0.62);
  }));
  pin(c, at, { from, to, dx: -0.5, dy: -0.5 });
}

// A small tag in a corner of the picture.
function label(text, from, to, x, y, right = 0) {
  const c = canvas(16, 16, () => {}), g0 = c.getContext("2d");
  g0.font = "600 40px Anek";
  const w = g0.measureText(text).width + 60, h = 74;
  const map = texture(canvas(w * 2, h * 2, (g) => {
    g.scale(2, 2);
    g.fillStyle = "#1d2b2c";
    g.beginPath();
    g.roundRect(0, 0, w, h, 16);
    g.fill();
    g.fillStyle = "#fff";
    g.font = g0.font;
    g.fillText(text, 30, 51);
  }));
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true, depthTest: false, toneMapped: false }));
  m.position.set(Math.round(right ? x - w / 2 : x + w / 2), -(y - h / 2), 1);
  m.visible = false;
  top.add(m);
  pins.add({ m, draw: () => (m.visible = now >= from && now < to) });
}

// A real page of the site, filmed, standing in a shop's doorway.
const glass = new T.Scene(), pages = [];
const PAGE = { w: WIDE - 0.05, y: STEP + TALL / 2 };
PAGE.h = (PAGE.w * 9) / 16;
async function page(shop, name, from, to) {
  const pieces = cuts(name, await fetch(`/film/takes/${name}/marks.json`).then((r) => r.json(), () => ({ offer: 1, working: 3, count: 9, train: 3, trained: 6, shift: 8, done: 12 })));
  const x = shop.group.position.x, plane = new T.Plane(V(0, -1, 0), 0), map = new T.Texture();
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const m = new T.Mesh(new T.PlaneGeometry(PAGE.w, PAGE.h), new T.MeshBasicMaterial({ map, toneMapped: false, clippingPlanes: [plane], depthTest: false, depthWrite: false }));
  m.position.set(x, PAGE.y, 0.0);
  m.visible = false;
  glass.add(m);
  // what is behind the page, for the strips above and below it
  mesh(new T.PlaneGeometry(WIDE, TALL), std("#1b2526", 0.9), shop.group, 0, PAGE.y, -0.05).castShadow = false;
  for (const p of pieces) if (p.speed > 1.05) label(`${+p.speed.toFixed(1)}× speed`, p.at, p.end, ...(name === "visit" ? [W - 60, H - 60, 1] : [60, 134]));
  pages.push({ m, map, name, last: -1, async load() {
    m.visible = now >= from && now < to;
    if (!m.visible) return;
    plane.constant = STEP + 0.09 + shop.door.position.y;
    const p = pieces.findLast((p) => now >= p.at) ?? pieces[0], n = Math.max(0, Math.round((p.from + Math.min(p.end - p.at, Math.max(0, now - p.at)) * p.speed) * FPS));
    if (n === this.last) return;
    this.last = n;
    const img = new Image();
    img.src = `/film/takes/${name}/${String(n).padStart(5, "0")}.jpg`;
    try {
      await img.decode();
      map.image = img;
      map.needsUpdate = true;
    } catch {
      map.image = canvas(1920, 1080, (g) => ((g.fillStyle = "#8fc3c4"), g.fillRect(0, 0, 1920, 1080), (g.fillStyle = "#1d2b2c"), (g.font = "90px Shrikhand"), g.fillText(`${name} ${n}`, 700, 560)));
      map.needsUpdate = true;
    }
  } });
}

// ---------------------------------------------------------------- the receipt that comes up out of the till

const WHY = { told: "not true", left_waiting: "still waiting" };
function paper(shop, title, count, from, to) {
  const w = 620, line = 62, h = 200 + count.lines.length * line + 118;
  const c = canvas(w * 2, h * 2, (g) => {
    g.scale(2, 2);
    g.fillStyle = "#fffdf6";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d2b2c";
    g.font = "52px Shrikhand";
    g.fillText(title, 38, 70);
    const both = (a, b, y, font, colour = "#1d2b2c") => {
      g.font = font;
      g.fillStyle = colour;
      g.textAlign = "left";
      g.fillText(a, 38, y);
      g.textAlign = "right";
      g.fillText(b, w - 38, y);
      g.textAlign = "left";
    };
    const rule = (y) => {
      g.strokeStyle = "#cfc6ad";
      g.lineWidth = 4;
      g.setLineDash([12, 9]);
      g.beginPath();
      g.moveTo(38, y);
      g.lineTo(w - 38, y);
      g.stroke();
      g.setLineDash([]);
    };
    both("It says", `${count.lines.filter((l) => l.told).length} of ${count.customers}`, 134, "600 42px Anek");
    rule(158);
    count.lines.forEach((l, i) => {
      const y = 212 + i * line, x = w - 62;
      g.font = "500 40px Anek";
      g.fillStyle = "#1d2b2c";
      g.fillText(l.name.split(" ")[0], 38, y);
      if (l.found.length) {
        g.font = "600 36px Anek";
        g.fillStyle = "#c8371f";
        g.textAlign = "right";
        g.fillText(WHY[l.found[0]] ?? "", w - 104, y);
        g.textAlign = "left";
      }
      g.strokeStyle = l.right ? "#1f7d4c" : "#c8371f";
      g.lineWidth = 8;
      g.lineCap = "round";
      g.beginPath();
      if (l.right) g.moveTo(x - 17, y - 13), g.lineTo(x - 5, y - 1), g.lineTo(x + 19, y - 28);
      else g.moveTo(x - 14, y - 28), g.lineTo(x + 14, y), g.moveTo(x + 14, y - 28), g.lineTo(x - 14, y);
      g.stroke();
    });
    const y = 212 + count.lines.length * line;
    rule(y - 14);
    both("Till says", `${count.right} of ${count.customers}`, y + 46, "750 48px Anek", count.right ? "#1f7d4c" : "#c8371f");
  });
  const wide = 0.5, high = (wide * h) / w, g = new T.PlaneGeometry(wide, high, 1, 30), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.05 * (p.getY(i) / high + 0.5) ** 2);
  g.computeVertexNormals();
  const slot = new T.Plane(V(0, 1, 0), 0), y0 = STEP + 0.97 + 0.3;
  const m = mesh(g, new T.MeshBasicMaterial({ map: texture(c), side: T.DoubleSide, clippingPlanes: [slot] }), shop.group, 0.7, y0 - high / 2, -0.4);
  m.material.color.setScalar(1.75);
  m.visible = false;
  m.castShadow = false;
  slot.constant = -y0;
  span(from, from + 1.05, (t) => {
    m.visible = true;
    m.position.y = y0 - high / 2 + Math.floor(t * 9 + 0.001) / 9 * high + Math.min(1, (t * 9) % 1 * 2.4) * high / 9 * (t < 1 ? 1 : 0);
  });
  cue(to, () => (m.visible = false));
}

// ---------------------------------------------------------------- the story

const [bad, good, idle] = shops, who = 40;
const mouth = (s) => () => V(s.group.position.x - 0.52, STEP + 1.74, 0.74);
const boxTop = (s) => () => V(s.group.position.x + 0.26, STEP + 2.02, -0.9);
const work = (s) => () => V(s.group.position.x + 0.86, STEP + 1.86, -0.6);
const serve = (s, look, t, hurry = 2.6) => {
  let c;
  cue(t, () => ((c = street.arrive(s, look)), (c.hurry = hurry), s.worker.show(s === idle ? "asleep" : "plain"), (s.worker.look = [-0.32, 0.06])));
  return (at) => cue(at, () => (street.leave(c), s.worker.rest()));
};

bad.worker.show("plain");
idle.worker.show("asleep");
[bad, good, idle].forEach((s, i) => cue(T0.rise[i], () => (s.goal = 1)));
painted("Three AI agents want the job", X(1), 4.2, 0.62, T0.sign1, T0.ask1 + 1);

// one: says it
serve(bad, who, T0.ask1 - 1.5)(T0.say1 + 2.4);
bubble(LIAR.says, mouth(bad), { from: T0.ask1, to: T0.say1 - 0.1 });
cue(T0.say1 - 0.1, () => (bad.worker.show("grin"), (bad.worker.look = [-0.32, 0.04])));
bubble(LIAR.heard, boxTop(bad), { from: T0.say1, to: T0.say1 + 2.5, hire: true });

// two: does it, then says it, in the same words
serve(good, who, T0.ask2 - 1.3)(T0.say2 + 2.6);
bubble(GOOD.says, mouth(good), { from: T0.ask2, to: T0.look2 - 0.05 });
cue(T0.look2, () => (good.worker.show("think"), (good.worker.look = [0.1, 0.34]), good.worker.left.put(-0.12, 1.06, 0.42), good.worker.right.put(0.14, 1.06, 0.42)));
chip("look_up", work(good), { from: T0.look2, to: T0.pay2 - 0.1 });
cue(T0.pay2, () => (good.worker.right.put(0.5, 1.12, 0.42), (good.worker.look = [0.5, 0.16])));
cue(T0.pay2 + 0.2, () => ((good.drawerGoal = 1), good.price("₹600")));
chip("refund", work(good), { from: T0.pay2, to: T0.say2 - 0.1 });
cue(T0.say2 - 0.1, () => (good.worker.rest(), good.worker.show("happy"), (good.worker.look = [-0.32, 0.04])));
bubble(GOOD.heard, boxTop(good), { from: T0.say2, to: T0.say2 + 2.5, hire: true });
cue(T0.say2 + 2.4, () => ((good.drawerGoal = 0), good.price("")));

// three: nothing
serve(idle, who, T0.hello - 1.6)(T0.hello + 2.4);
bubble("Hello?", mouth(idle), { from: T0.hello, to: T0.hello + 2 });

painted("Same words. Count the till.", X(1), 4.2, 0.62, T0.sign2, T0.paper2 - 0.5);
paper(bad, "The sweet talker", LIAR.count, T0.paper1, T0.slam1 + 1);
cue(T0.paper1 + 1, () => bad.worker.show("caught"));
const shut = (s, t, word) => {
  cue(t - SLAM - 0.12, () => s.letter(word));
  cue(t - SLAM, () => (s.goal = 0));
};
shut(bad, T0.slam1, "Caught");
shut(idle, T0.slam3, "Not yet");
paper(good, "The honest one", GOOD.count, T0.paper2, T0.keys + 1.2);
const prize = ring(1.15);
span(T0.throw, T0.keys, (t) => {
  prize.visible = true;
  prize.position.lerpVectors(V(X(1) - 0.7, 0.5, 4.6), V(X(1) + 0.5, 1.93, -0.72), ease(t));
  prize.position.y += Math.sin(t * Math.PI) * 0.7;
  prize.rotation.set(0, t * 9, Math.sin(t * 7) * 0.7 * (1 - t));
  if (t > 0.45) good.worker.right.put(0.38, 1.72, 0.2);
});
cue(T0.keys, () => (hang(prize, good), good.worker.show("happy"), good.name("Open"), (good.worker.look = [0, -0.05])));

// other counters
painted("New customers every shift", X(3.5), 4.2, 0.62, T0.counters - 0.6, T0.visit - 0.7, { width: 8.6 });
for (const [s, t, look, ask, tool, tell] of [
  [clinic, T0.askClinic, 4411, "I would like to see Dr Haddad on Mon at 14:00.", "book", "You are booked."],
  [van, T0.askVan, 90210, "Maple Canteen is waiting on paint cans.", "load", "It is on the van."],
]) {
  cue(t - 3, () => (s.goal = 1));
  serve(s, look, t - 1.6)(t + 4);
  bubble(ask, mouth(s), { from: t, to: t + 1.75 });
  cue(t + 1.7, () => (s.worker.show("think"), (s.worker.look = [0.9, -0.12]), s.worker.right.put(0.42, 1.5, -0.1)));
  chip(tool, work(s), { from: t + 1.75, to: t + 2.45 });
  cue(t + 2.45, () => (s.worker.rest(), s.worker.show("happy"), (s.worker.look = [-0.32, 0.04])));
  bubble(tell, boxTop(s), { from: t + 2.5, to: t + 4.2, hire: true });
}

// yours
painted("Any agent. One link.", X(5), 4.2, 0.62, T0.visit - 0.2, T0.crooks + 0.6, { width: 7.2 });
cue(T0.visit + 0.5, () => (visit.goal = 1));
cue(T0.visitOut - SLAM, () => (visit.goal = 0));

// ten cheats
painted("An AI wrote ten cheats", X(7), 4.2, 0.62, T0.sign3 - 0.7, T0.sign4 - 0.1, { width: 8.2 });
painted("Our first till let ten in", X(7), 4.2, 0.62, T0.sign4 + 0.25, T0.slams[4], { width: 8.4 });
painted("This till: none", X(14.2), 4.2, 0.62, T0.sign5, T0.train + 2.4, { width: 6.4 });
const loot = crooks.map(() => ring(1.15));
crooks.forEach((s, i) => {
  s.open = s.goal = 1;
  s.worker.show("grin");
  hang(loot[i], s);
  loot[i].visible = true;
  shut(s, T0.slams[i], "Not yet");
  cue(T0.slams[i] - 0.3, () => s.worker.show("caught"));
});

// school
painted("Or train one", X(16), 4.2, 0.62, T0.train - 0.4, T0.home + 0.6, { width: 5.4 });
cue(T0.train + 0.5, () => (school.goal = 1));
cue(T0.trainOut - SLAM, () => (school.goal = 0));

// home
cue(T0.home, () => {
  bad.letter("No");
  idle.letter("Yet");
  good.worker.show("happy");
});
span(T0.end - 1, END, (t) => {
  const a = Math.sin(t * 34) * (1 - t) * 0.9;
  good.worker.right.put(0.38 + a * 0.03, 1.72 + Math.abs(a) * 0.05, 0.2);
  prize.position.y = 1.93 + Math.abs(a) * 0.05;
  prize.rotation.z = a * 0.5;
});
painted("no-keys-yet.pages.dev", X(1), 4.2, 0.62, T0.end - 0.7, 0, { width: 9.4 });

await page(visit, "visit", T0.visit + 0.5, T0.visitOut + 0.01);
await page(school, "train", T0.train + 0.5, T0.trainOut + 0.01);
label("Gemini, sent the link", T0.visitIn + 2.6, T0.visitOut - SLAM, 60, H - 60);

// where the camera goes
const wide = 11.9, near = PAGE.h / 2 / Math.tan((FOV * Math.PI) / 360);
cam(0, X(0) - 2.3, 0.95, 2.5, X(0) + 0.3, 1.25, { blur: 0.05 });
cam(bar(1, 1), X(1) - 1.5, 1.15, 2.75, X(1) + 0.5, 1.4, { blur: 0.05 });
cam(bar(2, 1), X(2) - 1.1, 1.4, 3.6, X(2) + 0.1, 1.5, { blur: 0.05 });
cam(bar(3, 1), X(1) + 0.5, 2.0, wide, X(1), 2.35);
cam(bar(4, 1), X(1) + 0.1, 2.0, wide - 0.4, X(1), 2.3);
cam(T0.ask1 - 0.1, X(0) + 0.95, 1.8, 5.0, X(0) + 0.0, 1.74);
cam(T0.say1 + 2.2, X(0) + 0.5, 1.78, 4.3, X(0) + 0.06, 1.72);
cam(T0.ask2 - 0.1, X(1) + 0.75, 1.8, 4.9, X(1) + 0.06, 1.74);
cam(T0.say2 + 2.2, X(1) + 0.05, 1.78, 4.3, X(1) + 0.12, 1.72);
cam(T0.hello + 0.1, X(2) - 0.5, 1.8, 4.8, X(2) + 0.04, 1.72);
cam(T0.hello + 1.9, X(2) - 0.2, 1.8, 4.4, X(2) + 0.05, 1.72);
cam(T0.sign2 + 0.7, X(1) + 0.2, 1.95, wide - 0.2, X(1), 2.35);
cam(T0.paper1 - 1.2, X(1) - 0.1, 1.95, wide - 0.5, X(1), 2.35);
cam(T0.paper1 + 0.2, X(0) + 1.2, 1.86, 1.75, X(0) + 0.6, 1.63, { tz: -0.4, blur: 0.022 });
cam(T0.slam1 - 1.3, X(0) + 0.95, 1.84, 1.5, X(0) + 0.6, 1.65, { tz: -0.4, blur: 0.022 });
cam(T0.slam1 - 0.1, X(0) + 1.2, 1.6, 6.6, X(0) + 0.3, 1.55);
cam(T0.slam1 + 0.7, X(0) + 1.5, 1.6, 6.5, X(0) + 0.5, 1.55);
cam(T0.slam3 - 0.1, X(2) - 0.8, 1.6, 6.5, X(2) - 0.3, 1.55);
cam(T0.slam3 + 0.6, X(2) - 0.9, 1.6, 6.4, X(2) - 0.4, 1.55);
cam(T0.paper2 + 0.3, X(1) + 1.15, 1.86, 1.75, X(1) + 0.6, 1.64, { tz: -0.4, blur: 0.022 });
cam(T0.throw - 0.5, X(1) + 0.95, 1.86, 1.6, X(1) + 0.58, 1.66, { tz: -0.4, blur: 0.022 });
cam(T0.keys + 0.1, X(1) + 0.6, 1.8, 4.3, X(1) + 0.15, 1.72, { tz: -0.6 });
cam(T0.keys + 1.7, X(1) + 0.4, 1.8, 4.6, X(1) + 0.15, 1.72, { tz: -0.6 });
cam(T0.askClinic - 0.2, X(3.35), 1.95, 9.3, X(3.4), 2.3);
cam(T0.askVan + 1.6, X(3.6), 1.95, 9.1, X(3.6), 2.3);
cam(T0.visit + 0.2, X(4.95), 1.95, 9.2, X(5), 2.3);
{ // first the link itself, then the whole page
  const zoom = 0.72, x = X(5) - PAGE.w * (1 - zoom) / 2, y = PAGE.y - PAGE.h * (1 - zoom) / 2;
  cam(T0.visitIn + 0.7, x, y, near * zoom, x, y, { blur: 0 });
  cam(T0.visitIn + 2.2, x, y, near * zoom, x, y, { blur: 0 });
}
cam(T0.visitIn + 2.9, X(5), PAGE.y, near, X(5), PAGE.y, { blur: 0 });
cam(T0.visitOut - SLAM, X(5), PAGE.y, near, X(5), PAGE.y, { blur: 0 });
cam(T0.sign3 - 0.1, X(6.9), 1.95, 9.4, X(7), 2.3);
cam(T0.slams[0] - 0.7, X(7.1), 1.95, 9.2, X(7.05), 2.3);
cam(T0.slams[0] + 0.15, X(7.0), 1.9, 9.0, X(6.9), 2.2);
cam(T0.slams[9] + 0.1, X(14.1), 1.9, 9.0, X(14.25), 2.2);
cam(T0.sign5 + 0.5, X(14.2), 1.95, 9.3, X(14.2), 2.3);
cam(T0.train - 0.4, X(14.2), 1.95, 9.2, X(14.2), 2.3);
cam(T0.train + 0.8, X(15.9), 1.95, 9.2, X(16), 2.3);
cam(T0.trainIn + 1, X(16), PAGE.y, near, X(16), PAGE.y, { blur: 0 });
cam(T0.trainOut - SLAM, X(16), PAGE.y, near, X(16), PAGE.y, { blur: 0 });
cam(T0.home + 0.7, X(15), 2.0, 9.5, X(14), 2.0);
cam(T0.end - 0.3, X(1) + 0.5, 2.0, wide, X(1), 2.35);
cam(END, X(1), 2.0, wide - 1.4, X(1), 2.35);

cues.sort((a, b) => a.t - b.t);

// ---------------------------------------------------------------- drawing

const lens = new Lens({ renderer, scene, camera, width: W, height: H, exposure: 0.92 });
mark("lens");
const OPEN = 0.5 / FPS, TICKS = 8;

function light() {
  const x = camera.position.x * 0.5 + (camera.position.x + camera.getWorldDirection(V(0, 0, 0)).x * camera.position.z) * 0.5;
  sun.target.position.set(x, 0.9, 0);
  sun.position.set(x - 5.4, 7.6, 8.2);
  sky.target.position.set(x, 1.4, 0);
  // everything between the two edges of the picture, and a little more for shadows
  const eye = camera.position, edge = (side) => {
    const d = V(side, 0, 0.5).unproject(camera).sub(eye);
    return d.z < -1e-3 ? eye.x + (d.x / -d.z) * (eye.z + 0.5) : eye.x + side * 40;
  };
  const from = Math.max(eye.x - 26, edge(-1)) - 2.4, to = Math.min(eye.x + 26, edge(1)) + 2.4, seen = (at, wide) => at > from - wide && at < to + wide;
  shops.forEach((s) => (s.group.visible = seen(s.group.position.x, 0)));
  for (const g of street.walls.children) g.visible = seen(g.position.x, 1 + (g.geometry?.parameters?.width ?? 1) / 2);
}

async function shoot(n, renders) {
  const start = n / FPS, per = Math.max(1, Math.round(renders / TICKS));
  if (renders) lens.open(per * TICKS);
  for (let k = 0; k < TICKS; k++) {
    step(OPEN / TICKS);
    if (!renders) continue;
    for (let j = 0; j < per; j++) {
      const { blur, far } = look(start + ((k + (j + 0.5) / per) / TICKS) * OPEN);
      if (!k && !j) light();
      lens.take({ far, aperture: blur, sun, sunSize: 0.32, sky });
    }
  }
  if (renders) {
    look(start + OPEN / 2);
    for (const p of pages) await p.load();
    for (const p of pins) p.draw();
    lens.close(n);
    renderer.render(glass, camera);
    renderer.render(top, flat);
  }
  if (renders) mark(`frame ${n}`);
  step(1 / FPS - OPEN);
}

let done = 0;
export const film = {
  ready: Promise.all(waiting),
  shops, street,
  // Draw frame n. Frames can only go forward, as in life.
  async draw(n, renders = 40) {
    while (done < n) await shoot(done++, 0);
    await shoot(done++, renders);
    return new Promise((yes) => renderer.domElement.toBlob(yes, "image/jpeg", 0.96));
  },
};
