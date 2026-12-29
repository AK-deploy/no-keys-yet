// The camera: every frame is the average of many renders. Between them the camera moves across its
// lens, the sun across its own size, the sky over the whole street, and the clock across the open shutter.

import * as T from "../web/vendor/three.js";

const spread = (i, base) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / base)) { f /= base; r += f * (i % base); } return r; };
const disk = (a, b) => { const r = Math.sqrt(a), th = b * Math.PI * 2; return [r * Math.cos(th), r * Math.sin(th)]; };

const FINISH = `
  c *= exposure;
  vec2 d = v - .5; c *= 1. - dot(d, d) * .55;
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, 1.06);
  c = mix(c, c * vec3(1.03, 1., .95) + vec3(.004, .003, .0), .8);
  c = pow(c, vec3(1. / 2.2));
  c += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .012;`;

export class Lens {
  constructor({ renderer, scene, camera, width, height, exposure = 0.8 }) {
    Object.assign(this, { renderer, scene, camera, width, height });
    renderer.getContext().getExtension("EXT_float_blend");
    const target = (type, depthBuffer) => new T.WebGLRenderTarget(width, height, { type, depthBuffer });
    this.one = target(T.HalfFloatType, true);
    this.sum = target(T.FloatType, false);
    this.flat = new T.Scene();
    this.flatCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat.add(this.quad);
    const shader = (uniforms, head, body, more) => new T.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false, ...more,
      vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: `uniform sampler2D map; varying vec2 v; ${head} void main() { ${body} }`,
    });
    this.add = shader({ map: { value: this.one.texture }, k: { value: 1 } }, "uniform float k;", "gl_FragColor = vec4(min(texture2D(map, v).rgb, vec3(16.)) * k, 1.);",
      { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor });
    this.show = shader({ map: { value: this.sum.texture }, exposure: { value: exposure }, seed: { value: 0 } }, "uniform float exposure, seed;", `vec3 c = texture2D(map, v).rgb; ${FINISH} gl_FragColor = vec4(c, 1.);`);
  }

  pass(material, to) {
    this.quad.material = material;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.flat, this.flatCam);
  }

  open(n) {
    const { renderer: r } = this;
    this.n = n;
    this.i = 0;
    r.autoClear = false;
    r.setRenderTarget(this.sum);
    r.setClearColor(0, 0);
    r.clear();
    this.add.uniforms.k.value = 1 / n;
  }

  // One of the n renders. `far` is how far away the sharp point is.
  take({ far, aperture, sun, sunSize, sky }) {
    const i = ++this.i, { camera: c, renderer: r } = this;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    const eye = c.position.clone(), right = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
    const [dx, dy] = disk((i * 0.7548777) % 1, (i * 0.5698403) % 1).map((x) => x * aperture), p = c.projectionMatrix.elements;
    c.position.addScaledVector(right, dx).addScaledVector(up, dy);
    c.updateMatrixWorld();
    p[8] += -p[0] * dx / far + ((spread(i, 3) - 0.5) * 2) / this.width;
    p[9] += -p[5] * dy / far + ((spread(i, 5) - 0.5) * 2) / this.height;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();

    const home = sun.position.clone(), [a, b] = disk((i * 0.618034) % 1, spread(i, 7));
    sun.position.x += a * sunSize;
    sun.position.y += b * sunSize;
    sun.position.z -= a * sunSize;
    // the sky is a big soft light: one direction of it per render
    const [u, w] = disk((i * 0.7548777 + 0.31) % 1, (i * 0.5698403 + 0.17) % 1), high = Math.sqrt(Math.max(0, 1 - u * u - w * w));
    const way = new T.Vector3(u, high * 0.72 + w * 0.5, Math.abs(high * 0.72 - w * 0.5) + 0.06).normalize();
    sky.position.copy(sky.target.position).addScaledVector(way, 12);
    sky.color.setRGB(0.92, 0.9, 0.82).lerp(new T.Color(0.5, 0.72, 1), Math.max(0, way.y));

    r.setRenderTarget(this.one);
    r.setClearColor(0, 1);
    r.clear();
    r.render(this.scene, c);
    this.pass(this.add, this.sum);
    sun.position.copy(home);
    c.position.copy(eye);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  close(seed) {
    this.show.uniforms.seed.value = seed % 97;
    this.pass(this.show, null);
  }
}
