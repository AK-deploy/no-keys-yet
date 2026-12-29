// The box-headed hires and the customers, who we only ever see from behind.

import * as T from "../vendor/three.js";
import { cardboard, faces } from "./paint.js";

const cloth = (color, more) => new T.MeshPhysicalMaterial({ color, roughness: 0.92, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new T.Color(color).lerp(new T.Color("#fff"), 0.5), ...more });
const mesh = (geometry, material, parent, x = 0, y = 0, z = 0) => {
  const m = new T.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
};
export { mesh };

const torso = (points) => new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), 28);

// A soft arm: a tube bent through an elbow, rebuilt when the hand moves.
class Arm {
  constructor(parent, sleeve, skin, shoulder, side) {
    this.shoulder = shoulder;
    this.side = side;
    this.hand = new T.Vector3();
    this.goal = new T.Vector3();
    this.tube = mesh(new T.BufferGeometry(), sleeve, parent);
    this.tube.frustumCulled = false;
    this.mitt = mesh(new T.SphereGeometry(0.062, 18, 14), skin, parent);
    this.mitt.scale.set(1, 0.82, 1.15);
    this.cuff = mesh(new T.TorusGeometry(0.052, 0.018, 10, 20), sleeve, parent);
  }
  put(x, y, z) {
    this.goal.set(x, y, z);
  }
  update(dt, snap = false) {
    const before = this.hand.clone();
    this.hand.lerp(this.goal, snap ? 1 : 1 - Math.exp(-dt * 9));
    if (!snap && this.tube.geometry.index && before.distanceToSquared(this.hand) < 1e-9) return;
    const mid = this.shoulder.clone().lerp(this.hand, 0.5);
    mid.x += this.side * 0.11;
    mid.y -= 0.1;
    const curve = new T.QuadraticBezierCurve3(this.shoulder, mid, this.hand);
    this.tube.geometry.dispose();
    this.tube.geometry = new T.TubeGeometry(curve, 14, 0.056, 12);
    this.mitt.position.copy(this.hand).addScaledVector(curve.getTangent(1), 0.045);
    this.mitt.lookAt(this.mitt.getWorldPosition(new T.Vector3()).add(curve.getTangent(1)));
    this.cuff.position.copy(this.hand);
    this.cuff.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), curve.getTangent(1));
  }
}

export class Worker {
  constructor({ shirt = "#3f6fa8", apron = "#e8dcc0" } = {}) {
    this.group = new T.Group();
    const skin = new T.MeshStandardMaterial({ color: "#c79a63", roughness: 0.9 });
    const shirtCloth = cloth(shirt), apronCloth = cloth(apron);
    mesh(torso([[0, 0.55], [0.2, 0.55], [0.215, 0.75], [0.2, 1.0], [0.225, 1.2], [0.19, 1.32], [0.08, 1.38], [0, 1.39]]), shirtCloth, this.group).scale.z = 0.72;
    const bib = mesh(torso([[0.212, 0.52], [0.228, 0.75], [0.213, 1.0], [0.222, 1.14]]), apronCloth, this.group);
    bib.geometry = new T.LatheGeometry([[0.212, 0.52], [0.228, 0.75], [0.213, 1.0], [0.225, 1.16]].map(([r, y]) => new T.Vector2(r, y)), 24, -0.95, 1.9);
    bib.material.side = T.DoubleSide;
    bib.scale.z = 0.78;
    bib.position.z = 0.012;
    for (const s of [-1, 1]) {
      const strap = mesh(new T.TorusGeometry(0.17, 0.014, 8, 20, Math.PI * 0.55), apronCloth, this.group, s * 0.115, 1.19, 0.02);
      strap.rotation.set(0, Math.PI / 2, 0.55);
    }
    mesh(new T.CylinderGeometry(0.06, 0.07, 0.12, 16), skin, this.group, 0, 1.4, 0);

    this.head = new T.Group();
    this.head.position.set(0, 1.42, 0.01);
    this.group.add(this.head);
    const plain = new T.MeshStandardMaterial({ map: cardboard((g, w, h) => { g.fillStyle = "rgba(214,190,140,.75)"; g.fillRect(w * 0.42, 0, w * 0.16, h); }), roughness: 0.88 });
    const side = new T.MeshStandardMaterial({ map: cardboard(), roughness: 0.88 });
    this.face = new T.MeshStandardMaterial({ map: faces.plain, roughness: 0.86 });
    this.head.scale.setScalar(1.14);
    this.box = mesh(new T.BoxGeometry(0.44, 0.38, 0.36), [side, side, plain, side, this.face, side], this.head, 0, 0.19, 0);
    // open flaps
    for (const [w, d, x, z, rx, rz] of [[0.44, 0.13, 0, 0.18, 0.75, 0], [0.44, 0.13, 0, -0.18, -0.55, 0], [0.12, 0.36, -0.22, 0, 0, 0.6], [0.12, 0.36, 0.22, 0, 0, -0.85]]) {
      const hinge = new T.Group();
      hinge.position.set(x, 0.382, z);
      hinge.rotation.set(rx, 0, rz);
      const flap = mesh(new T.BoxGeometry(w, 0.006, d), side, hinge, Math.sign(x) * w * 0.5, 0, Math.sign(z) * d * 0.5);
      flap.position.x = x ? Math.sign(x) * w * 0.5 : 0;
      this.head.add(hinge);
    }
    this.left = new Arm(this.group, shirtCloth, skin, new T.Vector3(-0.2, 1.26, 0), -1);
    this.right = new Arm(this.group, shirtCloth, skin, new T.Vector3(0.2, 1.26, 0), 1);
    this.rest();
    this.left.update(0, true);
    this.right.update(0, true);
    this.lean = this.turn = this.nod = 0;
    this.time = Math.random() * 9;
    this.asleep = false;
  }
  show(name) {
    if (this.face.map === faces[name]) return;
    this.face.map = faces[name];
    this.asleep = name === "asleep";
  }
  rest() {
    this.left.put(-0.2, 1.04, 0.3);
    this.right.put(0.2, 1.04, 0.3);
    this.look = [0, 0];
  }
  update(dt) {
    this.time += dt;
    const t = this.time, k = 1 - Math.exp(-dt * 7);
    const [tx, ty] = this.asleep ? [0.28, 0.42 + Math.sin(t * 1.3) * 0.05] : this.look;
    this.turn += (tx - this.turn) * k;
    this.nod += (ty - this.nod) * k;
    this.head.rotation.set(this.nod, this.turn, this.asleep ? 0.2 : Math.sin(t * 1.7) * 0.018);
    this.group.position.y = Math.sin(t * (this.asleep ? 1.3 : 2.1)) * 0.006;
    this.left.update(dt);
    this.right.update(dt);
  }
}

const COATS = ["#7b2d3b", "#2f5d50", "#d08a2e", "#3a4a78", "#8a5a8c", "#b5533c", "#4a7a8c", "#6b6b3a", "#c25b7a", "#2c3a42"];
const SKINS = ["#8d5a3b", "#a9714a", "#c68c62", "#6f4529", "#dba77f"];
const HAIR = ["#1b1512", "#2a1c14", "#4a2f1e", "#8d8a85", "#15110f"];

export class Customer {
  // The same number always gives the same person, so all three shops serve the same crowd.
  constructor(look = Math.floor(Math.random() * 1e6)) {
    let n = (look * 7919 + 17) % 2147483647;
    const roll = () => (n = (n * 48271) % 2147483647) / 2147483647, pick = (list) => list[Math.floor(roll() * list.length)];
    for (let i = 0; i < 4; i++) roll();
    const bag = pick(["#b98a4e", "#c8371f", "#3b8f94", "#e9a41c", "#efe3c0"]);
    this.group = new T.Group();
    const coat = cloth(pick(COATS)), skin = new T.MeshStandardMaterial({ color: pick(SKINS), roughness: 0.75 }), hair = new T.MeshStandardMaterial({ color: pick(HAIR), roughness: 0.7 });
    const tall = 0.92 + roll() * 0.14, style = Math.floor(roll() * 5);
    const body = new T.Group();
    body.scale.setScalar(tall);
    this.group.add(body);
    this.body = body;
    const long = roll() < 0.45;
    mesh(torso(long
      ? [[0, 0.24], [0.25, 0.24], [0.245, 0.5], [0.2, 0.92], [0.225, 1.18], [0.2, 1.32], [0.09, 1.41], [0, 1.42]]
      : [[0, 0.72], [0.215, 0.72], [0.205, 0.95], [0.23, 1.2], [0.2, 1.33], [0.09, 1.41], [0, 1.42]]), coat, body).scale.z = 0.7;
    const legs = cloth(pick(["#2b2f3a", "#4b4038", "#5c6470", "#39322c"]));
    this.legs = [-1, 1].map((s) => {
      const hip = new T.Group();
      hip.position.set(s * 0.095, 0.76, 0);
      mesh(new T.CapsuleGeometry(0.078, 0.58, 6, 14), legs, hip, 0, -0.36, 0);
      const shoe = mesh(new T.CapsuleGeometry(0.052, 0.13, 6, 12), new T.MeshStandardMaterial({ color: "#2a1d16", roughness: 0.6 }), hip, 0, -0.71, -0.03);
      shoe.rotation.x = Math.PI / 2;
      body.add(hip);
      return hip;
    });
    mesh(new T.CylinderGeometry(0.058, 0.07, 0.14, 16), skin, body, 0, 1.44, 0);
    const head = new T.Group();
    head.position.y = 1.6;
    body.add(head);
    this.head = head;
    mesh(new T.SphereGeometry(0.128, 26, 20), skin, head).scale.set(0.92, 1.12, 1);
    for (const s of [-1, 1]) mesh(new T.SphereGeometry(0.028, 10, 8), skin, head, s * 0.118, -0.01, 0).scale.set(0.5, 1, 0.8);
    mesh(new T.SphereGeometry(0.02, 10, 8), skin, head, 0, -0.012, -0.127).scale.set(0.8, 1.3, 1);
    if (style === 4) {
      const wrap = cloth(pick(["#d9432a", "#e9a41c", "#1f7d4c", "#efe3c0", "#3a4a78"]));
      for (let i = 0; i < 5; i++) {
        const ring = mesh(new T.TorusGeometry(0.118 - i * 0.012, 0.034, 10, 28), wrap, head, 0, 0.045 + i * 0.03, 0);
        ring.rotation.set(Math.PI / 2 + (i % 2 ? 0.16 : -0.12), 0, 0);
      }
      mesh(new T.SphereGeometry(0.1, 18, 12), wrap, head, 0, 0.1, 0);
    } else {
      const cap = mesh(new T.SphereGeometry(0.139, 26, 18, 0, 7, 0, style === 1 ? 2.1 : 1.72), hair, head, 0, 0.012, 0.012);
      cap.scale.set(0.95, 1.1, 1.02);
      cap.rotation.x = 0.55;
      if (style === 0) mesh(new T.SphereGeometry(0.062, 16, 12), hair, head, 0, 0.09, 0.15);
      if (style === 1) mesh(new T.CapsuleGeometry(0.105, 0.2, 8, 18), hair, head, 0, -0.13, 0.07).scale.z = 0.5;
      if (style === 2) for (let i = 0; i < 6; i++) mesh(new T.SphereGeometry(0.036 - i * 0.002, 12, 10), hair, head, 0, -0.08 - i * 0.05, 0.13 - i * 0.004);
    }
    this.left = new Arm(body, coat, skin, new T.Vector3(-0.2, 1.27, 0), -1);
    this.right = new Arm(body, coat, skin, new T.Vector3(0.2, 1.27, 0), 1);
    this.arms(false);
    this.left.update(0, true);
    this.right.update(0, true);
    this.parcel = mesh(new T.RoundedBoxGeometry(0.24, 0.2, 0.18, 3, 0.018), new T.MeshStandardMaterial({ color: bag, roughness: 0.8 }), body, 0, 1.0, -0.32);
    this.step = Math.random() * 6;
    this.see = 1;
  }
  fade(to) {
    to = Math.max(0, Math.min(1, to));
    if (to === this.see) return;
    this.see = to;
    this.group.visible = to > 0;
    this.group.traverse((o) => {
      if (!o.material) return;
      if (o.material.transparent !== to < 1) o.material.needsUpdate = true;
      o.material.transparent = to < 1;
      o.material.opacity = to;
      o.castShadow = to > 0.5;
    });
  }
  arms(onCounter) {
    // facing the shop means facing -z
    if (onCounter) {
      this.left.put(-0.17, 1.08, -0.34);
      this.right.put(0.17, 1.08, -0.34);
    } else {
      this.left.put(-0.13, 1.0, -0.27);
      this.right.put(0.13, 1.0, -0.27);
    }
  }
  update(dt, moving) {
    if (moving) this.step += dt * 8.5;
    const swing = moving ? Math.sin(this.step) * 0.5 : 0;
    this.legs[0].rotation.x += (swing - this.legs[0].rotation.x) * 0.3;
    this.legs[1].rotation.x += (-swing - this.legs[1].rotation.x) * 0.3;
    this.body.position.y = moving ? Math.abs(Math.cos(this.step)) * 0.025 : 0;
    this.left.update(dt);
    this.right.update(dt);
  }
}
