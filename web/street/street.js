// The street: light, wall, pavement, camera, and three shops in a row.

import * as T from "../vendor/three.js";
import { drawFaces, groundPaint, wallPaint } from "./paint.js";
import { Customer, mesh } from "./people.js";
import { PITCH, STEP, Shop, TALL, WIDE } from "./shop.js";

const FLOOR = 3.42;
const BEAT = 0.05;

// What to give up, in order, when a computer cannot keep up.
const LIGHTER = [
  { ratio: 1, shade: 2048 },
  { ratio: 0.75, shade: 1024 },
  { ratio: 0.5, shade: 512, plain: true },
];

const std = (color, roughness = 0.8, more) => new T.MeshStandardMaterial({ color, roughness, ...more });

function sky(renderer) {
  const s = new T.Scene(), dome = new T.Mesh(new T.SphereGeometry(20, 32, 16), new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader: "varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: "varying vec3 p; void main(){ float h = p.y; vec3 c = mix(vec3(.95,.86,.72), vec3(.38,.62,.92), smoothstep(-.02,.65,h)); c = mix(vec3(.42,.34,.26), c, smoothstep(-.08,.03,h)); float sun = pow(max(dot(p, normalize(vec3(-.55,.62,.56))),0.), 90.); gl_FragColor = vec4(c + sun*vec3(9.,7.,4.6), 1.); }",
  }));
  s.add(dome);
  const g = new T.PMREMGenerator(renderer), map = g.fromScene(s, 0.02).texture;
  g.dispose();
  return map;
}

export class Street {
  constructor(canvas, { quality = 1 } = {}) {
    this.renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    const r = this.renderer;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.78;
    r.localClippingEnabled = true;
    this.quality = quality;
    drawFaces();
    const s = (this.scene = new T.Scene());
    s.environment = sky(r);
    s.environmentIntensity = 0.55;
    s.background = new T.Color("#8fc3c4");
    this.camera = new T.PerspectiveCamera(30, 1, 0.1, 60);
    this.eye = { at: new T.Vector3(0, 1.7, 11.6), to: new T.Vector3(0, 1.5, 0), fov: 30 };
    this.view = { at: this.eye.at.clone(), to: this.eye.to.clone(), fov: 30 };

    const sun = (this.sun = new T.DirectionalLight("#ffe2b4", 4.6));
    sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096);
    Object.assign(sun.shadow.camera, { near: 2, far: 24 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 2.4;
    s.add(sun, sun.target);

    this.shops = [["No", "red"], ["Keys", "gold"], ["Yet", "green"]].map(([word, paint], i) => {
      const shop = new Shop(i, word, paint);
      s.add(shop.group);
      return shop;
    });
    this.people = new Set();
    this.build(innerWidth / innerHeight < 0.9);
    this.key();

    this.composer = new T.EffectComposer(r, new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }));
    this.composer.addPass(new T.RenderPass(s, this.camera));
    this.ao = new T.GTAOPass(s, this.camera, 1, 1);
    this.ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.6, thickness: 1, scale: 1.1, samples: 16 });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 9, rings: 2, samples: 16 });
    this.composer.addPass(this.ao);
    this.composer.addPass(new T.OutputPass());
    this.clock = new T.Clock();
    this.ticks = new Set();
    this.resize();
    addEventListener("resize", () => this.resize());
  }

  // Wide windows get three shops in a row. Tall ones get a building with a shop on every floor.
  build(tall) {
    this.tall = tall;
    const s = (this.walls = new T.Group()), high = 5.2;
    this.scene.add(s);
    this.paint ??= new T.MeshStandardMaterial({ ...wallPaint(), roughness: 0.94 });
    this.paving ??= new T.MeshStandardMaterial({ ...groundPaint(), roughness: 0.95 });
    const block = (w, h, x, y) => {
      const m = mesh(new T.BoxGeometry(w, h, 0.3), this.paint, s, x, y, -0.1), uv = m.geometry.attributes.uv, p = m.geometry.attributes.position;
      const base = tall ? Math.floor((y + 0.01) / FLOOR) * FLOOR : 0;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + x) / 9 + 0.5 + base * 0.13, (p.getY(i) + y - base) / high);
    };
    const wall = STEP + TALL + 0.05, ledge = std("#d9cfb4", 0.9), stone = std("#9c8f7c", 0.95);
    this.shops.forEach((shop, i) => shop.group.position.set(tall ? 0 : (i - 1) * PITCH, tall ? (2 - i) * FLOOR : 0, 0));
    if (tall) {
      for (let f = 0; f < 3; f++) {
        for (const side of [-1, 1]) block(6, wall, side * (WIDE / 2 + 3), f * FLOOR + wall / 2);
        block(15, f === 2 ? 5 : FLOOR - wall, 0, f * FLOOR + wall + (f === 2 ? 5 : FLOOR - wall) / 2);
        mesh(new T.BoxGeometry(15, STEP, f ? 1.75 : 1.05), stone, s, 0, f * FLOOR + STEP / 2, f ? 0.37 : 0.02);
      }
      mesh(new T.BoxGeometry(15, 0.09, 0.62), ledge, s, 0, 2 * FLOOR + STEP + TALL + 0.83, 0.26);
    } else {
      for (const x of [-0.5, 0.5]) block(PITCH - WIDE, wall, x * PITCH, wall / 2);
      for (const side of [-1, 1]) block(12, wall, side * (PITCH + WIDE / 2 + 6), wall / 2);
      block(36, 4, 0, wall + 2 - 0.05);
      mesh(new T.BoxGeometry(36, 0.09, 0.62), ledge, s, 0, STEP + TALL + 0.83, 0.26);
      mesh(new T.BoxGeometry(36, STEP, 1.05), stone, s, 0, STEP / 2, 0.02);
    }
    const ground = mesh(new T.PlaneGeometry(26, 13), this.paving, s, 0, 0, 6.5);
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    const pipe = std("#8f8a7c", 0.5, { metalness: 0.4 });
    const meter = (x, y) => {
      mesh(new T.RoundedBoxGeometry(0.2, 0.28, 0.1, 3, 0.02), std("#d8d2c0", 0.5), s, x + 0.12, y, 0.11);
      mesh(new T.CircleGeometry(0.055, 24), new T.MeshPhysicalMaterial({ color: "#20302c", roughness: 0.1, clearcoat: 1 }), s, x + 0.12, y + 0.05, 0.163).castShadow = false;
    };
    const run = tall ? 3 * FLOOR : 3.2;
    for (const x of tall ? [WIDE / 2 + 0.34] : [-PITCH / 2 - 0.12, PITCH / 2 + 0.1]) {
      mesh(new T.CylinderGeometry(0.022, 0.022, run, 12), pipe, s, x, run / 2 + 0.15, 0.09);
      for (let f = 0; f < (tall ? 3 : 1); f++) meter(x, f * FLOOR + 1.75);
    }
    const pot = (x, y, z, size) => {
      const g = new T.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(size);
      mesh(new T.LatheGeometry([[0, 0], [0.13, 0], [0.18, 0.3], [0.205, 0.31], [0.205, 0.37], [0.17, 0.37], [0.165, 0.32], [0, 0.32]].map(([a, b]) => new T.Vector2(a, b)), 28), std("#b5583a", 0.85), g);
      const leaf = new T.SphereGeometry(1, 10, 8), green = [std("#2f6b3a", 0.6), std("#4a8a45", 0.6), std("#3b7a4a", 0.55)];
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4, up = 0.42 + (i / 46) * 0.62, out = 0.24 * Math.sin((i / 46) * 2.7 + 0.3);
        const l = mesh(leaf, green[i % 3], g, Math.cos(a) * out, up, Math.sin(a) * out);
        l.scale.set(0.03, 0.012, 0.1);
        l.rotation.set(0.5 - (i / 46) * 0.9, -a + Math.PI / 2, 0);
        l.rotation.order = "YXZ";
      }
      s.add(g);
    };
    if (tall) for (let f = 0; f < 3; f++) pot(WIDE / 2 + 0.62, f * FLOOR + (f ? STEP : 0), 0.5, 0.9 - f * 0.08);
    else {
      pot(-PITCH / 2, 0, 0.75, 0.95);
      pot(PITCH / 2 + 0.05, 0, 0.72, 0.8);
      pot(PITCH * 1.5 + 0.35, 0, 0.8, 1.1);
      pot(-PITCH * 1.5 - 0.4, 0, 0.8, 1.05);
    }
    const sun = this.sun, up = tall ? FLOOR * 1.5 : 0.8;
    sun.position.set(-5.4, 6.6 + up, 8.2);
    sun.target.position.set(0, up, 0);
    Object.assign(sun.shadow.camera, tall ? { left: -5, right: 5, top: 7, bottom: -7 } : { left: -8, right: 8, top: 5, bottom: -5 });
    sun.shadow.camera.updateProjectionMatrix();
  }

  key() {
    const brass = new T.MeshStandardMaterial({ color: "#d8a83c", roughness: 0.26, metalness: 1 }), k = (this.keys = new T.Group());
    for (const [tilt, scale] of [[0.25, 1], [-0.22, 0.85]]) {
      const g = new T.Group();
      mesh(new T.TorusGeometry(0.075, 0.019, 14, 32), brass, g, 0, -0.075, 0);
      mesh(new T.CylinderGeometry(0.017, 0.017, 0.27, 14), brass, g, 0, -0.29, 0);
      for (const [y, w] of [[-0.35, 0.075], [-0.4, 0.055]]) mesh(new T.BoxGeometry(w, 0.026, 0.016), brass, g, w / 2, y, 0);
      g.rotation.z = tilt;
      g.scale.setScalar(scale);
      k.add(g);
    }
    mesh(new T.TorusGeometry(0.06, 0.008, 10, 32), std("#c9c9c4", 0.25, { metalness: 1 }), k, 0, 0.045, 0);
    k.visible = false;
    this.scene.add(k);
  }

  resize() {
    this.fit();
    this.frame();
  }

  fit() {
    const c = this.renderer.domElement, w = c.clientWidth || innerWidth, h = c.clientHeight || innerHeight;
    const ratio = Math.min(devicePixelRatio, this.most ?? 2) * this.quality;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
  }

  // Keep all three shops in the picture whatever the window's shape.
  frame() {
    const a = this.camera.aspect, tall = a < 0.9, slope = 2 * Math.tan((30 * Math.PI) / 360);
    if (tall !== this.tall) {
      this.scene.remove(this.walls);
      this.build(tall);
    }
    const d = tall ? Math.max((3 * FLOOR + 4.5) / slope, 3.3 / (slope * a)) : Math.max(8.2, (3 * PITCH + 0.35) / (slope * a));
    const y = tall ? 1.5 * FLOOR - 0.3 : 1.62;
    this.home = { at: new T.Vector3(0, y + (tall ? 0 : 0.13), d), to: new T.Vector3(0, y, 0), fov: 30 };
    this.look(this.again?.() ?? this.home, 0);
  }

  // One shop, filling most of the picture. `low` leaves room underneath it.
  close(shop, { aside = 0.35, low = 0 } = {}) {
    const a = this.camera.aspect, slope = 2 * Math.tan((30 * Math.PI) / 360), p = shop.group.position;
    const d = Math.max(5.4 + low * 2, (WIDE + (this.tall ? 0.9 : 0.5)) / (slope * a));
    const x = p.x + (this.tall ? 0 : aside), y = p.y + 1.45 - low;
    return { at: new T.Vector3(x, y + 0.2, d), to: new T.Vector3(x, y, 0), again: () => this.close(shop, { aside, low }) };
  }

  look({ at, to, fov = 30, again }, seconds = 1.2) {
    this.again = again; // the same view, worked out afresh when the window changes shape
    this.eye = { at: at.clone(), to: to.clone(), fov };
    this.pull = seconds && !matchMedia("(prefers-reduced-motion: reduce)").matches ? 3 / seconds : Infinity;
  }

  arrive(shop, look) {
    const c = new Customer(look), { x: at, y } = shop.group.position, x = at - 0.58, up = y ? STEP : 0;
    c.shop = shop;
    c.floor = y + up;
    c.group.position.set(x - (this.tall ? 1.7 : 0.5), c.floor, this.tall ? 0.9 : 3);
    c.path = [new T.Vector3(x, c.floor, 0.74)];
    c.fade(0);
    this.scene.add(c.group);
    this.people.add(c);
    return c;
  }

  leave(c) {
    c.gone = true;
    c.arms(false);
    const { x } = c.group.position, y = c.floor;
    c.path = this.tall ? [new T.Vector3(x - 0.5, y, 0.95), new T.Vector3(x - 1.8, y, 0.95)] : [new T.Vector3(x - 0.35, y, 1.5), new T.Vector3(x - 1.5, y, 2.6)];
  }

  walk(c, dt) {
    const goal = c.path?.[0], p = c.group.position;
    if (!goal) {
      c.update(dt, false);
      return;
    }
    const way = goal.clone().sub(p), left = way.length(), pace = (c.hurry ?? 2.6) * dt;
    if (left <= pace) {
      p.copy(goal);
      c.path.shift();
      if (!c.path.length) c.arrived?.();
    } else p.addScaledVector(way.normalize(), pace);
    const facing = c.path?.length || left > 0.3 ? Math.atan2(-way.x, -way.z) : 0;
    let turn = facing - c.group.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    c.group.rotation.y += turn * (1 - Math.exp(-dt * 10));
    c.update(dt, true);
    c.fade(c.gone ? c.see - (c.path.length < 2 ? dt * 2.4 : 0) : c.see + dt * 3.2);
    if (c.gone && !c.path.length) {
      this.scene.remove(c.group);
      this.people.delete(c);
    }
  }

  // Where a point in the street lands on the page.
  spot(v) {
    const p = v.clone().project(this.camera), c = this.renderer.domElement;
    return [((p.x + 1) / 2) * c.clientWidth, ((1 - p.y) / 2) * c.clientHeight];
  }

  step(dt) {
    const k = this.pull === Infinity ? 1 : 1 - Math.exp(-dt * this.pull);
    this.view.at.lerp(this.eye.at, k);
    this.view.to.lerp(this.eye.to, k);
    this.view.fov += (this.eye.fov - this.view.fov) * k;
    this.camera.position.copy(this.view.at);
    this.camera.lookAt(this.view.to);
    this.camera.fov = this.view.fov;
    this.camera.updateProjectionMatrix();
    for (const shop of this.shops) shop.update(dt);
    for (const c of [...this.people]) {
      if (!c.path?.length && !c.gone) {
        c.group.rotation.y += (0 - c.group.rotation.y) * (1 - Math.exp(-dt * 10));
        c.arms(true);
      }
      this.walk(c, dt);
    }
    for (const t of [...this.ticks]) t(dt);
  }

  draw() {
    this.composer.render();
  }

  // Too slow to look alive? Draw less in every frame.
  pace(ms) {
    if (ms > 2500 || !LIGHTER.length) return; // the tab was asleep
    const p = (this.felt ??= { frames: -4, ms: 0 });
    if (++p.frames <= 0) return;
    p.ms += ms;
    if (p.frames < 3 || (p.frames < 24 && p.ms < 1500)) return;
    this.felt = null;
    if (p.ms / p.frames > 45) this.lighten(LIGHTER.shift());
  }

  lighten({ ratio, shade, plain }) {
    this.most = ratio;
    this.ao.enabled = false;
    const { shadow } = this.sun;
    shadow.mapSize.set(shade, shade);
    shadow.map?.dispose();
    shadow.map = null;
    if (plain) for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      t.samples = 0;
      t.dispose();
    }
    this.fit();
  }

  run() {
    let last = 0, skip = false;
    this.renderer.setAnimationLoop((now) => {
      if (last) this.pace(now - last);
      last = now;
      // Nobody walking and the camera at rest: half the frames will do.
      skip = !skip && !this.people.size && this.view.at.distanceTo(this.eye.at) < 0.004;
      if (skip) return;
      for (let left = Math.min(0.6, this.clock.getDelta()); left > 0; left -= BEAT) this.step(Math.min(BEAT, left));
      this.draw();
    });
  }
}
