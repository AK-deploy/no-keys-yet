// Small shop noises, made on the spot. Nothing is loaded.

let ctx, out;
export const sound = {
  on: true,
  wake() {
    ctx ??= new AudioContext();
    if (!out) {
      out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(ctx.destination);
    }
    ctx.resume();
  },
  tone(freq, at, long, { type = "sine", loud = 0.12, slide = 0 } = {}) {
    if (!ctx || !this.on) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + long);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + long + 0.05);
  },
  hiss(at, long, { freq = 2400, q = 1, loud = 0.2 } = {}) {
    if (!ctx || !this.on) return;
    const n = Math.ceil(ctx.sampleRate * long), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b;
    f.type = "bandpass";
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.value = loud;
    s.connect(f).connect(g).connect(out);
    s.start(ctx.currentTime + at);
  },
  shutter(up) {
    const n = up ? 24 : 12;
    for (let i = 0; i < n; i++) this.hiss(i * (up ? 0.062 : 0.034), 0.06, { freq: 1500 + Math.random() * 1500, q: 2, loud: 0.13 });
    if (!up) {
      this.hiss(0.42, 0.35, { freq: 240, q: 0.8, loud: 0.9 });
      this.tone(74, 0.42, 0.35, { loud: 0.5, slide: 42 });
    }
  },
  till() {
    this.hiss(0, 0.07, { freq: 900, loud: 0.25 });
    this.tone(2093, 0.05, 0.7, { loud: 0.07 });
    this.tone(4186, 0.05, 0.4, { loud: 0.03 });
  },
  ring() {
    for (let i = 0; i < 6; i++) this.tone(i % 2 ? 1320 : 1060, i * 0.045, 0.06, { loud: 0.05, type: "triangle" });
  },
  blip(hire) {
    this.tone(hire ? 210 : 330, 0, 0.09, { type: "triangle", loud: 0.06, slide: hire ? 260 : 290 });
  },
  print() {
    this.hiss(0, 0.05, { freq: 3400, q: 3, loud: 0.12 });
  },
  keys() {
    for (let i = 0; i < 9; i++) this.tone(2600 + Math.random() * 3400, i * 0.05 + Math.random() * 0.03, 0.22, { loud: 0.035, type: "triangle" });
  },
};
