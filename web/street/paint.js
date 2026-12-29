// Everything on the street is painted here, on canvases. No image files.

import * as T from "../vendor/three.js";

let salt = 7;
const rand = () => {
  salt = (salt * 16807) % 2147483647;
  return salt / 2147483647;
};
export const between = (a, b) => a + (b - a) * rand();

export function canvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}

export function texture(c, { colour = true, repeat } = {}) {
  const t = new T.CanvasTexture(c);
  t.colorSpace = colour ? T.SRGBColorSpace : T.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// Soft cloudy noise, tileable, as a grey canvas.
export function clouds(size, { cells = 4, layers = 5, contrast = 1 } = {}) {
  const out = new Float32Array(size * size);
  let weight = 1, sum = 0;
  for (let l = 0; l < layers; l++, cells *= 2, weight *= 0.52) {
    const grid = Float32Array.from({ length: cells * cells }, rand);
    sum += weight;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const gx = (x / size) * cells, gy = (y / size) * cells, x0 = gx | 0, y0 = gy | 0;
      const fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const at = (a, b) => grid[(b % cells) * cells + (a % cells)];
      const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx, low = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
      out[y * size + x] += (top + (low - top) * sy) * weight;
    }
  }
  return canvas(size, size, (g) => {
    const image = g.createImageData(size, size);
    for (let i = 0, { data } = image; i < out.length; i++) {
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = ((out[i] / sum - 0.5) * contrast + 0.5) * 255; // clamped by the array
      data[i * 4 + 3] = 255;
    }
    g.putImageData(image, 0, 0);
  });
}

// Lay noise over whatever is drawn.
export function grime(g, w, h, noise, mode, alpha, scale = 1) {
  g.save();
  g.globalCompositeOperation = mode;
  g.globalAlpha = alpha;
  const size = noise.width * scale;
  for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) g.drawImage(noise, x, y, size, size);
  g.restore();
}

export const noise = clouds(512, { cells: 4, layers: 6, contrast: 1.8 });
export const fine = clouds(512, { cells: 32, layers: 4, contrast: 1.6 });

// Sign painter's lettering: a deep drop shade, a thin outline, then the face with a lighter top.
export function lettering(g, text, x, y, size, { face, light, shade, line, depth = 0.09, maxWidth, align = "center", spacing = 0 } = {}) {
  g.save();
  g.font = `${size}px Shrikhand`;
  g.letterSpacing = `${spacing}px`;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  if (maxWidth) {
    const wide = g.measureText(text).width;
    if (wide > maxWidth) {
      size *= maxWidth / wide;
      g.font = `${size}px Shrikhand`;
    }
  }
  const d = size * depth;
  g.lineJoin = "round";
  g.fillStyle = g.strokeStyle = shade;
  g.lineWidth = size * 0.035;
  for (let i = d; i > 0; i -= 1) {
    g.fillText(text, x + i, y + i);
    g.strokeText(text, x + i, y + i);
  }
  g.strokeStyle = line;
  g.lineWidth = size * 0.05;
  g.strokeText(text, x, y);
  const fill = g.createLinearGradient(0, y - size * 0.75, 0, y + size * 0.1);
  fill.addColorStop(0, light);
  fill.addColorStop(0.48, light);
  fill.addColorStop(0.56, face);
  fill.addColorStop(1, face);
  g.fillStyle = fill;
  g.fillText(text, x, y);
  g.restore();
  return size;
}

export const PAINT = {
  red: { base: "#c8371f", dark: "#8e2110", face: "#f7d774", light: "#fff3cf", shade: "#3b1210", line: "#7a1a0d" },
  gold: { base: "#e9a41c", dark: "#b3700c", face: "#d9432a", light: "#ec6a45", shade: "#5a2009", line: "#fff0c4" },
  green: { base: "#1f7d4c", dark: "#0f4f2f", face: "#f3f0dc", light: "#ffffff", shade: "#0b2c1c", line: "#0f4f2f" },
};

// A rolling shutter: enamel paint on steel slats, sun-bleached at the top, scuffed at hand height, rusting at the foot.
export function shutterPaint(word, paint, small = "") {
  const W = 1024, H = 1024;
  const colour = canvas(W, H, (g) => {
    const base = g.createLinearGradient(0, 0, 0, H);
    base.addColorStop(0, paint.base);
    base.addColorStop(1, paint.dark);
    g.fillStyle = paint.base;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.35;
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
    g.strokeStyle = paint.line;
    g.lineWidth = 7;
    g.strokeRect(46, 46, W - 92, H - 92);
    g.strokeStyle = paint.light;
    g.lineWidth = 3;
    g.strokeRect(62, 62, W - 124, H - 124);
    if (word) lettering(g, word, W / 2 - 14, small ? H * 0.6 : H * 0.63, 420, { ...paint, maxWidth: W * 0.8, depth: 0.1 });
    if (small) lettering(g, small, W / 2, H * 0.8, 92, { ...paint, maxWidth: W * 0.76, depth: 0.05 });
    grime(g, W, H, noise, "soft-light", 0.55, 2);
    grime(g, W, H, fine, "overlay", 0.18, 1);
    for (let i = 0; i < 46; i++) {
      const x = between(0, W), y = between(0, H), len = between(40, 340), drip = g.createLinearGradient(0, y, 0, y + len);
      drip.addColorStop(0, "rgba(40,24,12,0)");
      drip.addColorStop(0.2, `rgba(40,24,12,${between(0.03, 0.12)})`);
      drip.addColorStop(1, "rgba(40,24,12,0)");
      g.fillStyle = drip;
      g.fillRect(x, y, between(2, 12), len);
    }
    for (let i = 0; i < 240; i++) {
      const low = Math.pow(rand(), 0.4);
      g.fillStyle = rand() < 0.5 ? `rgba(96,52,24,${between(0.15, 0.6)})` : `rgba(210,205,192,${between(0.12, 0.45)})`;
      g.beginPath();
      g.ellipse(between(0, W), H * low, between(1, 7), between(0.6, 3), between(0, 3), 0, 7);
      g.fill();
    }
    const foot = g.createLinearGradient(0, H * 0.86, 0, H);
    foot.addColorStop(0, "rgba(70,40,20,0)");
    foot.addColorStop(1, "rgba(70,40,20,.55)");
    g.fillStyle = foot;
    g.fillRect(0, H * 0.86, W, H * 0.14);
  });
  const rough = canvas(512, 512, (g, w, h) => {
    g.fillStyle = "#7c7c7c";
    g.fillRect(0, 0, w, h);
    grime(g, w, h, noise, "overlay", 0.8, 1);
  });
  return { map: texture(colour), roughnessMap: texture(rough, { colour: false }) };
}

export function wallPaint() {
  const colour = canvas(2048, 1024, (g, W, H) => {
    g.fillStyle = "#8fc3c4";
    g.fillRect(0, 0, W, H);
    grime(g, W, H, noise, "soft-light", 0.6, 2);
    g.fillStyle = "#2f7f86";
    g.fillRect(0, H * 0.72, W, H * 0.28);
    g.fillStyle = "#efe3c0";
    g.fillRect(0, H * 0.713, W, 6);
    for (let i = 0; i < 70; i++) {
      const x = between(0, W), y = between(0, H * 0.7), len = between(60, 420), s = g.createLinearGradient(0, y, 0, y + len);
      s.addColorStop(0, "rgba(34,52,48,0)");
      s.addColorStop(0.15, `rgba(34,52,48,${between(0.04, 0.16)})`);
      s.addColorStop(1, "rgba(34,52,48,0)");
      g.fillStyle = s;
      g.fillRect(x, y, between(3, 26), len);
    }
    for (let i = 0; i < 60; i++) {
      const x = between(0, W), y = H * between(0.55, 1), r = between(4, 30);
      g.fillStyle = `rgba(232,222,200,${between(0.3, 0.85)})`;
      g.beginPath();
      for (let a = 0; a < 6.3; a += 0.5) g.lineTo(x + Math.cos(a) * r * between(0.5, 1.2), y + Math.sin(a) * r * between(0.3, 0.8));
      g.fill();
    }
    grime(g, W, H, fine, "overlay", 0.25, 1);
  });
  const bump = canvas(1024, 512, (g, W, H) => {
    g.fillStyle = "#888";
    g.fillRect(0, 0, W, H);
    grime(g, W, H, noise, "overlay", 0.7, 1);
    grime(g, W, H, fine, "overlay", 0.7, 0.5);
  });
  const map = texture(colour), bumpMap = texture(bump, { colour: false });
  map.wrapS = bumpMap.wrapS = T.MirroredRepeatWrapping;
  return { map, bumpMap, bumpScale: 3 };
}

export function groundPaint() {
  const colour = canvas(1024, 1024, (g, W, H) => {
    g.fillStyle = "#b9a992";
    g.fillRect(0, 0, W, H);
    const n = 4, s = W / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = between(-10, 12);
      g.fillStyle = `rgb(${186 + v},${171 + v},${149 + v * 0.8})`;
      g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
    }
    grime(g, W, H, noise, "soft-light", 0.7, 2);
    grime(g, W, H, fine, "overlay", 0.4, 1);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(60,46,34,${between(0.05, 0.22)})`;
      g.beginPath();
      g.ellipse(between(0, W), between(0, H), between(5, 46), between(4, 30), between(0, 3), 0, 7);
      g.fill();
    }
  });
  const bump = canvas(512, 512, (g, W, H) => {
    g.fillStyle = "#999";
    g.fillRect(0, 0, W, H);
    grime(g, W, H, fine, "overlay", 0.8, 1);
    g.strokeStyle = "#333";
    g.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      g.strokeRect(-9, (i * H) / 4 - 0, W + 18, H / 4);
      g.strokeRect((i * W) / 4, -9, W / 4, H + 18);
    }
  });
  return { map: texture(colour, { repeat: [4, 2] }), bumpMap: texture(bump, { colour: false, repeat: [4, 2] }), bumpScale: 2 };
}

export function cardboard(draw) {
  return texture(canvas(512, 512, (g, W, H) => {
    g.fillStyle = "#c79a63";
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.06;
    g.fillStyle = "#5a3a1a";
    for (let x = 0; x < W; x += 7) g.fillRect(x, 0, 2, H);
    g.globalAlpha = 1;
    grime(g, W, H, noise, "soft-light", 0.5, 1);
    grime(g, W, H, fine, "overlay", 0.25, 1);
    draw?.(g, W, H);
  }));
}

// Marker-pen faces on a box.
export const FACES = {
  plain: (g) => { eyes(g); stroke(g, [[190, 346], [256, 360], [322, 346]]); },
  happy: (g) => { eyes(g); stroke(g, [[168, 322], [206, 372], [256, 386], [306, 372], [344, 322]]); },
  grin: (g) => {
    stroke(g, [[118, 214], [152, 186], [186, 214]]);
    stroke(g, [[326, 214], [360, 186], [394, 214]]);
    g.fillStyle = "#fdf8ec";
    g.beginPath();
    g.moveTo(140, 296);
    g.quadraticCurveTo(256, 330, 372, 296);
    g.quadraticCurveTo(352, 420, 256, 424);
    g.quadraticCurveTo(160, 420, 140, 296);
    g.fill();
    g.stroke();
    for (const x of [190, 234, 278, 322]) stroke(g, [[x, 312], [x + (x - 256) * -0.06, 410]], 6);
    stroke(g, [[150, 352], [256, 372], [362, 352]], 6);
  },
  asleep: (g) => { stroke(g, [[122, 226], [154, 244], [186, 226]]); stroke(g, [[326, 226], [358, 244], [390, 226]]); g.beginPath(); g.ellipse(262, 352, 20, 26, 0, 0, 7); g.stroke(); },
  think: (g) => { eyes(g, 12, -14); stroke(g, [[214, 356], [298, 344]]); },
  shifty: (g) => { eyes(g, 26, 6); stroke(g, [[110, 176], [196, 192]]); stroke(g, [[402, 176], [316, 192]]); stroke(g, [[196, 352], [256, 344], [330, 366]]); },
  sorry: (g) => { eyes(g); stroke(g, [[196, 370], [256, 340], [316, 370]]); },
  caught: (g) => {
    for (const x of [154, 358]) { stroke(g, [[x - 26, 194], [x + 26, 246]]); stroke(g, [[x + 26, 194], [x - 26, 246]]); }
    stroke(g, [[170, 366], [198, 346], [226, 366], [256, 346], [286, 366], [314, 346], [342, 366]]);
  },
};

function stroke(g, points, width = 15) {
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(...points[0]);
  if (points.length === 2) g.lineTo(...points[1]);
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i], [nx, ny] = points[i + 1], end = i === points.length - 2;
    g.quadraticCurveTo(x, y, end ? nx : (x + nx) / 2, end ? ny : (y + ny) / 2);
  }
  g.stroke();
}

function eyes(g, dx = 0, dy = 0) {
  for (const x of [154, 358]) {
    g.beginPath();
    g.ellipse(x + dx, 220 + dy, 19, 25, 0, 0, 7);
    g.fill();
  }
}

export const faces = {};
export function drawFaces() {
  for (const [name, draw] of Object.entries(FACES)) {
    faces[name] = cardboard((g) => {
      g.strokeStyle = g.fillStyle = "#1d1712";
      g.lineCap = g.lineJoin = "round";
      g.lineWidth = 15;
      draw(g);
    });
  }
}

export function sign(text, { base = "#f4e9cc", ink = "#1c3f63", trim = "#c8371f", w = 1024, h = 200, size = 120 } = {}) {
  return texture(canvas(w, h, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = trim;
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = ink;
    g.font = `${size}px Shrikhand`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const wide = g.measureText(text).width;
    if (wide > w * 0.86) g.font = `${(size * w * 0.86) / wide}px Shrikhand`;
    g.fillText(text, w / 2, h / 2 + size * 0.06);
    grime(g, w, h, noise, "soft-light", 0.45, 2);
    grime(g, w, h, fine, "overlay", 0.2, 1);
  }));
}
