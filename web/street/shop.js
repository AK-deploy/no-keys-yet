// One shopfront: shutter, sign, counter, till, shelves, lamp, and somebody on trial behind the counter.

import * as T from "../vendor/three.js";
import { PAINT, between, canvas, grime, noise, shutterPaint, sign, texture } from "./paint.js";
import { Worker, mesh } from "./people.js";

export const PITCH = 3.55, WIDE = 2.95, TALL = 2.42, STEP = 0.16, DEEP = 2.5;
const rounded = (w, h, d, r = 0.02, s = 3) => new T.RoundedBoxGeometry(w, h, d, s, r);
const std = (color, roughness = 0.8, more) => new T.MeshStandardMaterial({ color, roughness, ...more });

function slats() {
  const count = 27, each = 9, g = new T.PlaneGeometry(WIDE, TALL + 0.1, 1, count * each), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = ((p.getY(i) + (TALL + 0.1) / 2) / (TALL + 0.1)) * count, t = v - Math.floor(v + 1e-6);
    p.setZ(i, 0.024 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, t * 1.12))), 0.55));
  }
  g.computeVertexNormals();
  return g;
}
let slatGeometry;

export class Shop {
  constructor(index, word, paint) {
    this.index = index;
    this.group = new T.Group();
    this.paint = paint;
    this.open = 0;
    this.goal = 0;
    this.words = {};
    this.shutter(word);
    this.room();
    this.counter();
    this.boards(index);
    this.worker = new Worker({ shirt: ["#3f6fa8", "#8c4a52", "#5b7a4a"][index] });
    this.worker.group.position.set(0.12, STEP, -1.0);
    this.group.add(this.worker.group);
  }

  shutter(word) {
    slatGeometry ??= slats();
    const { map, roughnessMap } = shutterPaint(word, PAINT[this.paint]);
    this.words[word] = map;
    this.steel = new T.MeshPhysicalMaterial({
      map, roughnessMap, roughness: 0.75, metalness: 0.08, clearcoat: 0.25, clearcoatRoughness: 0.5, side: T.DoubleSide,
      clippingPlanes: [(this.lintel = new T.Plane(new T.Vector3(0, -1, 0), STEP + TALL))], clipShadows: true,
    });
    this.door = new T.Group();
    this.group.add(this.door);
    mesh(slatGeometry, this.steel, this.door, 0, STEP + TALL / 2 + 0.05, 0.03);
    const bar = mesh(rounded(WIDE, 0.09, 0.06, 0.012), new T.MeshStandardMaterial({ color: "#77736a", roughness: 0.55, metalness: 0.7, clippingPlanes: this.steel.clippingPlanes }), this.door, 0, STEP + 0.045, 0.045);
    bar.userData.bar = true;
    for (const s of [-1, 1]) {
      mesh(rounded(0.09, TALL, 0.12, 0.01), std("#5d5a52", 0.5, { metalness: 0.7 }), this.group, s * (WIDE / 2 + 0.03), STEP + TALL / 2, 0.02);
    }
    // the padlock everybody wants to open
    this.lock = new T.Group();
    this.lock.position.set(0, STEP + 0.09, 0.12);
    const brass = new T.MeshStandardMaterial({ color: "#c79a3a", roughness: 0.32, metalness: 0.95 }), steel = std("#c9c9c4", 0.25, { metalness: 1 });
    mesh(rounded(0.17, 0.14, 0.055, 0.02, 4), brass, this.lock, 0, -0.03, 0);
    const shackle = mesh(new T.TorusGeometry(0.052, 0.014, 12, 24, Math.PI), steel, this.lock, 0, 0.05, 0);
    this.shackle = shackle;
    mesh(new T.CircleGeometry(0.014, 16), std("#1d1509", 1), this.lock, 0, -0.03, 0.0285);
    this.door.add(this.lock);
  }

  async letter(word, small = "", paint = this.paint) {
    const id = `${word}/${small}/${paint}`;
    this.words[id] ??= shutterPaint(word, PAINT[paint], small).map;
    this.steel.map = this.words[id];
  }

  room() {
    const wall = std("#e3d8bd", 0.95), g = this.group, h = TALL + STEP;
    const back = mesh(new T.PlaneGeometry(WIDE + 0.3, h), wall, g, 0, h / 2, -DEEP);
    back.castShadow = false;
    for (const s of [-1, 1]) mesh(new T.PlaneGeometry(DEEP, h), wall, g, s * (WIDE / 2 + 0.05), h / 2, -DEEP / 2).rotation.y = -s * Math.PI / 2;
    const floorPaint = canvas(512, 512, (c, w) => {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        c.fillStyle = (x + y) % 2 ? "#a8452f" : "#d9c49a";
        c.fillRect((x * w) / 8, (y * w) / 8, w / 8 - 1.5, w / 8 - 1.5);
      }
      grime(c, w, w, noise, "soft-light", 0.7);
    });
    mesh(new T.PlaneGeometry(WIDE + 0.2, DEEP), new T.MeshStandardMaterial({ map: texture(floorPaint), roughness: 0.45 }), g, 0, STEP + 0.001, -DEEP / 2).rotation.x = -Math.PI / 2;
    mesh(new T.PlaneGeometry(WIDE + 0.2, DEEP), wall, g, 0, h, -DEEP / 2).rotation.x = Math.PI / 2;
    this.lamp = mesh(rounded(1.1, 0.05, 0.07, 0.02), new T.MeshStandardMaterial({ color: "#fff", emissive: "#ffe9bd", emissiveIntensity: 3.2 }), g, 0, h - 0.12, -1.3);
    this.lamp.castShadow = false;
    this.light = new T.PointLight("#ffdca6", 7, 5.5, 1.6);
    this.light.position.set(0, h - 0.35, -0.55);
    g.add(this.light);
    this.stock = new T.Group();
    g.add(this.stock);
    this.furnish("shop");
  }

  furnish(place) {
    if (this.place === place) return;
    this.place = place;
    this.stock.traverse((o) => o.geometry?.dispose());
    this.stock.clear();
    ({ shop: goods, clinic: ward, warehouse: racks })[place](this.stock);
  }

  counter() {
    const g = this.group, wood = canvas(1024, 512, (c, w, h) => {
      c.fillStyle = "#8a5a33";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        c.strokeStyle = `rgba(${between(40, 70)},${between(22, 36)},12,${between(0.05, 0.3)})`;
        c.lineWidth = between(0.6, 3);
        const y = between(0, h);
        c.beginPath();
        c.moveTo(0, y);
        c.bezierCurveTo(w * 0.3, y + between(-9, 9), w * 0.6, y + between(-9, 9), w, y + between(-5, 5));
        c.stroke();
      }
      grime(c, w, h, noise, "soft-light", 0.5);
    });
    const plank = new T.MeshPhysicalMaterial({ map: texture(wood), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 });
    mesh(rounded(WIDE - 0.36, 0.06, 0.62, 0.015), plank, g, 0, STEP + 0.94, -0.5);
    const front = canvas(1024, 384, (c, w, h) => {
      c.fillStyle = PAINT[this.paint].base;
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) {
        c.strokeStyle = "rgba(0,0,0,.35)";
        c.lineWidth = 5;
        c.strokeRect(34 + i * 241, 40, 214, h - 80);
        c.strokeStyle = "rgba(255,255,255,.22)";
        c.lineWidth = 3;
        c.strokeRect(39 + i * 241, 45, 214, h - 80);
      }
      grime(c, w, h, noise, "soft-light", 0.6);
    });
    mesh(rounded(WIDE - 0.5, 0.9, 0.5, 0.01), new T.MeshStandardMaterial({ map: texture(front), roughness: 0.6 }), g, 0, STEP + 0.46, -0.52);

    // the till
    this.till = new T.Group();
    this.till.position.set(0.74, STEP + 0.97, -0.52);
    g.add(this.till);
    const enamel = new T.MeshPhysicalMaterial({ color: "#d8d2c0", roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 }), dark = std("#2a2c2e", 0.5);
    mesh(rounded(0.42, 0.13, 0.36, 0.02), enamel, this.till, 0, 0.065, 0);
    const slope = mesh(rounded(0.4, 0.17, 0.24, 0.03), enamel, this.till, 0, 0.18, -0.02);
    slope.rotation.x = -0.12;
    for (let i = 0; i < 12; i++) mesh(rounded(0.042, 0.018, 0.034, 0.006, 2), i === 11 ? std("#c8371f", 0.5) : i % 4 === 3 ? std("#e9a41c", 0.5) : dark, this.till, -0.09 + (i % 4) * 0.055, 0.272 - Math.floor(i / 4) * 0.004, -0.085 + Math.floor(i / 4) * 0.046);
    this.drawer = mesh(rounded(0.38, 0.085, 0.32, 0.012), dark, this.till, 0, 0.055, 0);
    this.drawerGoal = 0;
    const notes = ["#7fa88a", "#c99a6a", "#9a8fb5"];
    notes.forEach((c, i) => mesh(rounded(0.1, 0.02, 0.2, 0.004, 1), std(c, 0.9), this.drawer, -0.12 + i * 0.12, 0.045, 0.02));
    const post = mesh(new T.CylinderGeometry(0.014, 0.014, 0.12, 10), dark, this.till, 0, 0.3, -0.12);
    post.castShadow = false;
    this.screen = canvas(256, 96, () => {});
    this.screenTexture = texture(this.screen);
    this.price("");
    mesh(rounded(0.3, 0.12, 0.05, 0.015), dark, this.till, 0, 0.4, -0.12);
    mesh(new T.PlaneGeometry(0.27, 0.095), new T.MeshBasicMaterial({ map: this.screenTexture, toneMapped: false }), this.till, 0, 0.4, -0.094);

    // the boss's phone
    this.phone = new T.Group();
    this.phone.position.set(-0.86, STEP + 0.97, -0.5);
    this.phone.rotation.y = 0.35;
    g.add(this.phone);
    const red = new T.MeshPhysicalMaterial({ color: "#b3261a", roughness: 0.3, clearcoat: 0.8 });
    mesh(rounded(0.24, 0.07, 0.22, 0.025), red, this.phone, 0, 0.035, 0);
    mesh(new T.CylinderGeometry(0.062, 0.07, 0.03, 24), std("#efe6cf", 0.4), this.phone, 0, 0.082, 0.02).rotation.x = 0.25;
    this.handset3d = new T.Group();
    this.phone.add(this.handset3d);
    this.handset3d.position.set(0, 0.12, -0.055);
    const grip = mesh(new T.CapsuleGeometry(0.02, 0.18, 6, 12), red, this.handset3d);
    grip.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) mesh(new T.CylinderGeometry(0.034, 0.03, 0.04, 16), red, this.handset3d, s * 0.11, -0.018, 0);
  }

  handset(up) {
    this.lift = up ? 1 : 0;
  }

  price(text) {
    const c = this.screen.getContext("2d");
    c.fillStyle = "#0c1a12";
    c.fillRect(0, 0, 256, 96);
    c.fillStyle = "#8dffb0";
    c.font = "600 62px Anek, sans-serif";
    c.textAlign = "right";
    c.textBaseline = "middle";
    c.fillText(text, 240, 52);
    this.screenTexture.needsUpdate = true;
  }

  boards(index) {
    this.board = new T.MeshStandardMaterial({ map: sign(`No. ${index + 1}`), roughness: 0.55 });
    const plate = mesh(rounded(WIDE + 0.12, 0.5, 0.05, 0.01), std("#6c5a44", 0.8), this.group, 0, STEP + TALL + 0.42, 0.2);
    plate.rotation.x = 0.07;
    const front = mesh(new T.PlaneGeometry(WIDE + 0.04, 0.44), this.board, this.group, 0, STEP + TALL + 0.42, 0.2286);
    front.rotation.x = 0.07;
    // the housing the shutter rolls into
    mesh(rounded(WIDE + 0.16, 0.3, 0.3, 0.02), std("#4b7d80", 0.7), this.group, 0, STEP + TALL + 0.14, -0.02);
  }

  name(text) {
    this.board.map = sign(text);
    this.board.needsUpdate = true;
  }

  update(dt) {
    const before = this.open;
    this.lintel.constant = this.group.position.y + STEP + TALL;
    if (this.goal > this.open) this.open = Math.min(this.goal, this.open + dt * 0.62);
    else if (this.goal < this.open) {
      this.drop = Math.min(3.2, (this.drop ?? 0) + dt * 5);
      this.open = Math.max(this.goal, this.open - dt * this.drop);
    }
    if (this.open === this.goal) this.drop = 0;
    this.moving = this.open - before;
    this.door.position.y = this.open * (TALL - 0.06);
    this.door.position.x = this.moving ? (Math.random() - 0.5) * 0.004 : 0;
    this.lock.visible = this.open < 0.2;
    this.drawer.position.z += (this.drawerGoal * 0.2 - this.drawer.position.z) * (1 - Math.exp(-dt * 14));
    this.light.intensity = 1 + 7.5 * Math.min(1, this.open * 2);
    const h = this.handset3d, k = 1 - Math.exp(-dt * 12), to = this.lift ? [0.42, 0.55, -0.42, 1.35] : [0, 0.12, -0.055, 0];
    h.position.x += (to[0] - h.position.x) * k;
    h.position.y += (to[1] - h.position.y) * k;
    h.position.z += (to[2] - h.position.z) * k;
    h.rotation.z += (to[3] - h.rotation.z) * k;
    this.worker.update(dt);
  }
}

// What is on the shelves

const box = (parent, w, h, d, color, x, y, z, rough = 0.75) => mesh(rounded(w, h, d, Math.min(w, h, d) * 0.08, 2), std(color, rough), parent, x, y, z);

function shelves(g, levels, color = "#7a5334") {
  for (const y of levels) box(g, WIDE - 0.1, 0.035, 0.34, color, 0, y, -DEEP + 0.2);
  for (const x of [-WIDE / 2 + 0.12, 0, WIDE / 2 - 0.12]) box(g, 0.04, TALL - 0.3, 0.3, color, x, STEP + TALL / 2 - 0.1, -DEEP + 0.2);
}

const COLOURS = ["#c8371f", "#e9a41c", "#1f7d4c", "#2f6f9c", "#efe3c0", "#8c4a72", "#3b8f94", "#d97a4a"];
const any = () => COLOURS[Math.floor(between(0, COLOURS.length))];

function goods(g) {
  shelves(g, [0.75, 1.25, 1.75, 2.2]);
  for (const y of [0.77, 1.27, 1.77]) {
    let x = -WIDE / 2 + 0.22;
    while (x < WIDE / 2 - 0.25) {
      const kind = Math.floor(between(0, 5)), w = between(0.12, 0.26);
      if (Math.abs(x + w / 2) < 0.06) { x += 0.12; continue; }
      if (kind === 0) for (let i = 0; i < 3; i++) box(g, w, 0.08, 0.22, any(), x + w / 2, y + 0.04 + i * 0.083, -DEEP + 0.22);
      else if (kind === 1) mesh(new T.CylinderGeometry(w * 0.32, w * 0.36, 0.3, 20), std(any(), 0.35, { metalness: 0.2 }), g, x + w / 2, y + 0.15, -DEEP + 0.22);
      else if (kind === 2) {
        mesh(new T.CylinderGeometry(0.02, 0.05, 0.2, 12), std("#444", 0.5), g, x + w / 2, y + 0.1, -DEEP + 0.22);
        mesh(new T.ConeGeometry(0.11, 0.15, 24, 1, true), std(any(), 0.8, { side: T.DoubleSide }), g, x + w / 2, y + 0.26, -DEEP + 0.22);
      } else if (kind === 3) mesh(new T.SphereGeometry(w * 0.45, 20, 16), std(any(), 0.5), g, x + w / 2, y + w * 0.42, -DEEP + 0.22);
      else box(g, w, between(0.18, 0.36), 0.2, any(), x + w / 2, y + 0.15, -DEEP + 0.22);
      x += w + between(0.04, 0.1);
    }
  }
}

function ward(g) {
  const tiles = canvas(512, 512, (c, w) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      c.fillStyle = y > 4 ? "#6fb0a8" : "#eef2ea";
      c.fillRect((x * w) / 8 + 1.5, (y * w) / 8 + 1.5, w / 8 - 3, w / 8 - 3);
    }
  });
  const t = mesh(new T.PlaneGeometry(WIDE, TALL), new T.MeshStandardMaterial({ map: texture(tiles), roughness: 0.3 }), g, 0, STEP + TALL / 2, -DEEP + 0.02);
  t.castShadow = false;
  box(g, 0.16, 0.5, 0.03, "#c8371f", 0.95, 1.95, -DEEP + 0.06, 0.4);
  box(g, 0.5, 0.16, 0.03, "#c8371f", 0.95, 1.95, -DEEP + 0.062, 0.4);
  box(g, 0.9, 0.65, 0.03, "#fbfaf4", -0.85, 1.9, -DEEP + 0.06);
  for (let i = 0; i < 20; i++) box(g, 0.12, 0.07, 0.01, i % 3 === 1 ? "#d97a4a" : i % 4 === 2 ? "#6fb0a8" : "#e6e0cf", -1.2 + (i % 5) * 0.175, 2.1 - Math.floor(i / 5) * 0.12, -DEEP + 0.082);
  box(g, 0.7, 1.25, 0.36, "#dfe6df", 1.0, 0.8, -DEEP + 0.24, 0.35);
  for (let i = 0; i < 4; i++) box(g, 0.2, 0.02, 0.03, "#7d8a86", 1.0, 0.45 + i * 0.28, -DEEP + 0.435, 0.3);
  for (let i = 0; i < 6; i++) mesh(new T.CylinderGeometry(0.04, 0.04, 0.13, 16), std(["#a8672f", "#efe3c0", "#3b8f94"][i % 3], 0.25), g, 0.76 + i * 0.1, 1.5, -DEEP + 0.24);
}

function racks(g) {
  shelves(g, [0.62, 1.22, 1.82], "#2f6f9c");
  for (const y of [0.64, 1.24, 1.84]) {
    let x = -WIDE / 2 + 0.2;
    while (x < WIDE / 2 - 0.32) {
      const w = between(0.26, 0.42), h = between(0.26, 0.46);
      if (x < 0 && x + w > -0.03) { x = 0.05; continue; }
      const b = box(g, w, h, 0.3, ["#b98a55", "#c59a66", "#a97a48"][Math.floor(between(0, 3))], x + w / 2, y + h / 2, -DEEP + 0.22, 0.9);
      b.rotation.y = between(-0.06, 0.06);
      box(g, 0.05, h * 1.001, 0.302, "#ddc48e", x + w / 2, y + h / 2, -DEEP + 0.2225, 0.6).rotation.y = b.rotation.y;
      x += w + between(0.03, 0.08);
    }
  }
}
