// The Whiskly logo as liquid chocolate. Every letter is a signed distance
// field that can morph into a rounded box or a drop, melt into its neighbours
// and be lit as if it were puffed up.
import * as T from "three";
import { BRAND, clamp } from "./util.js";

const CELL = 128;
const COLS = 5;
const ROWS = 2;
export const N = 9; // whisk, 7 letters, gold plus

// Which pieces of the logo's SVG paths make up each shape
const PIECES = [
  [0, [0, 1, 2, 11]], // whisk
  [0, [7]], // W
  [0, [3]], // h
  [0, [5, 9]], // i
  [0, [8]], // s
  [0, [4]], // k
  [0, [6]], // l
  [0, [10]], // y
  [1, [0]], // plus
];
export const LOGO_W = 1087;
export const LOGO_H = 347;

// Exact distance transform (Felzenszwalb)
const INF = 1e12;
function edt(grid, n) {
  const f = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const pass = (off, step) => {
    for (let i = 0; i < n; i++) f[i] = grid[off + i * step];
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r));
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      grid[off + q * step] = f[v[k]] + (q - v[k]) ** 2;
    }
  };
  for (let x = 0; x < n; x++) pass(x, n);
  for (let y = 0; y < n; y++) pass(y * n, 1);
}

const FRAG = `
precision highp float;
#define N ${N}
uniform sampler2D sdf;
uniform vec4 uPos[N];   // x, y, rotation, scale
uniform vec4 uBox[N];   // half width, half height, corner, morph (0 box, 1 letter)
uniform vec4 uMeta[N];  // cell extent, on, melt group, stretch
uniform vec2 uRes, uOff;
uniform float uUnit, uMelt, uBevel, uPuff, uShadow, uAlpha;
uniform vec3 uChoc, uGold;

float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * h * k / 6.0;
}
float shape(int i, vec2 p) {
  vec4 o = uPos[i], b = uBox[i], m = uMeta[i];
  vec2 q = p - o.xy;
  float c = cos(o.z), s = sin(o.z);
  q = mat2(c, s, -s, c) * q / o.w;
  q *= vec2(1.0 / m.w, m.w);
  float bound = max(m.x, max(b.x, b.y)) * 1.5 + (90.0 + uMelt * 1.6) / o.w;
  float far = max(abs(q.x), abs(q.y));
  if (far > bound) return (far - bound) * o.w + 80.0 + uMelt * 1.6;
  float d0 = box(q, b.xy, b.z);
  if (b.w <= 0.0) return d0 * o.w;
  vec2 e = clamp(q / m.x, -1.0, 1.0);
  vec2 uv = (vec2(float(i - (i / ${COLS}) * ${COLS}), float(i / ${COLS})) + (e * 0.5 * ${(CELL - 1) / CELL} + 0.5)) / vec2(${COLS}.0, ${ROWS}.0);
  float d1 = texture2D(sdf, uv).r * m.x + length(q - e * m.x);
  return mix(d0, d1, b.w) * o.w;
}
vec2 field(vec2 p) {
  float a = 1e5, g = 1e5;
  for (int i = 0; i < N; i++) {
    if (uMeta[i].y < 0.5) continue;
    float d = shape(i, p);
    if (i == N - 1) g = d;
    else a = uMelt > 0.01 ? smin(a, d, uMelt) : min(a, d);
  }
  return vec2(a, g);
}
float dome(float d) {
  float w = clamp(-d / uBevel, 0.0, 1.0);
  return uBevel * sqrt(max(0.0, 1.0 - (1.0 - w) * (1.0 - w)));
}
vec3 light(vec3 base, vec3 n, float edge) {
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
  float top = smoothstep(0.28, 0.62, r.y) * smoothstep(0.98, 0.7, r.y) * smoothstep(0.9, 0.3, abs(r.x));
  float side = smoothstep(0.55, 0.85, -r.x) * 0.35 + smoothstep(0.7, 0.95, r.x) * 0.18;
  float bounce = smoothstep(0.35, 0.9, -r.y) * 0.16;
  float diff = 0.84 + 0.34 * n.y - 0.1 * n.x + 0.06 * (n.z - 1.0);
  vec3 warm = vec3(1.0, 0.93, 0.87);
  return base * diff + warm * (top * 0.5 + side + bounce) * 0.62;
}
void main() {
  vec2 p = ((gl_FragCoord.xy + uOff) - uRes * 0.5) * uUnit;
  vec2 f = field(p);
  float d = min(f.x, f.y);
  vec4 col = vec4(0.0);
  if (uShadow > 0.0) {
    vec2 s = field(p + vec2(0.0, 26.0));
    float sd = min(s.x, s.y);
    float sh = smoothstep(46.0, -26.0, sd);
    col = vec4(vec3(0.24, 0.13, 0.09), sh * sh * 0.3 * uShadow);
  }
  if (d < uUnit) {
    vec3 n = vec3(0.0, 0.0, 1.0);
    if (uPuff > 0.001) {
      vec2 e = vec2(1.6, 0.0);
      float gx, gy;
      vec2 a1 = field(p + e.xy), a2 = field(p - e.xy), b1 = field(p + e.yx), b2 = field(p - e.yx);
      gx = dome(min(a1.x, a1.y)) - dome(min(a2.x, a2.y));
      gy = dome(min(b1.x, b1.y)) - dome(min(b2.x, b2.y));
      n = normalize(vec3(-vec2(gx, gy) / 3.2 * uPuff, 1.0));
    }
    vec3 base = mix(uChoc, uGold, smoothstep(-0.7, 0.7, f.x - f.y));
    vec3 c = mix(base, light(base, n, d), clamp(uPuff * 1.2, 0.0, 1.0));
    float a = clamp(0.5 - d / uUnit, 0.0, 1.0);
    col = vec4(mix(col.rgb, c, a), max(col.a, a));
  }
  gl_FragColor = vec4(col.rgb * col.a, col.a) * uAlpha;
}`;

export async function makeLogo(svgText) {
  const doc = new DOMParser().parseFromString(svgText, "image/svg+xml");
  const paths = [...doc.querySelectorAll("path")].map((p) => p.getAttribute("d").split(/(?=M)/));
  const svgNS = "http://www.w3.org/2000/svg";
  const host = document.createElementNS(svgNS, "svg");
  document.body.append(host);
  const bbox = (d) => {
    const e = document.createElementNS(svgNS, "path");
    e.setAttribute("d", d);
    host.append(e);
    const b = e.getBBox();
    e.remove();
    return b;
  };

  const data = new Float32Array(CELL * COLS * CELL * ROWS);
  const shapes = PIECES.map(([p, ids], i) => {
    const d = ids.map((k) => paths[p][k]).join(" ");
    const b = bbox(d);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    const ext = Math.max(b.width, b.height) * 0.72; // half size of the cell
    // Rasterise large, then measure distances on the fine grid
    const S = 4;
    const n = CELL * S;
    const c = new OffscreenCanvas(n, n);
    const x = c.getContext("2d");
    x.setTransform(n / 2 / ext, 0, 0, n / 2 / ext, n / 2 - (cx * n) / 2 / ext, n / 2 - (cy * n) / 2 / ext);
    x.fill(new Path2D(d), "evenodd");
    const im = x.getImageData(0, 0, n, n).data;
    const out = new Float64Array(n * n);
    const inn = new Float64Array(n * n);
    for (let q = 0; q < n * n; q++) {
      const a = im[q * 4 + 3] / 255;
      out[q] = a >= 1 ? 0 : a <= 0 ? INF : Math.max(0, 0.5 - a) ** 2;
      inn[q] = a >= 1 ? INF : a <= 0 ? 0 : Math.max(0, a - 0.5) ** 2;
    }
    edt(out, n);
    edt(inn, n);
    for (let yy = 0; yy < CELL; yy++)
      for (let xx = 0; xx < CELL; xx++) {
        let s = 0;
        for (let v = 1; v < 3; v++) for (let u = 1; u < 3; u++) {
          const q = (yy * S + v) * n + xx * S + u;
          s += Math.sqrt(out[q]) - Math.sqrt(inn[q]);
        }
        const row = Math.floor(i / COLS) * CELL + (CELL - 1 - yy); // y up
        data[row * CELL * COLS + (i % COLS) * CELL + xx] = (s / 4 / n) * 2;
      }
    return { cx: cx - LOGO_W / 2, cy: LOGO_H / 2 - cy, w: b.width, h: b.height, ext, path: new Path2D(d) };
  });
  // BAKESHOP and its holes, letter by letter
  const small = [
    [12, 21, 24], [13, 23], [14], [15], [16], [17], [18, 20], [19, 22],
  ].map((ids) => {
    const d = ids.map((k) => paths[0][k]).join(" ");
    const b = bbox(paths[0][ids[0]]);
    return { path: new Path2D(d), cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
  });
  host.remove();

  const tex = new T.DataTexture(data, CELL * COLS, CELL * ROWS, T.RedFormat, T.FloatType);
  tex.minFilter = tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  const v4 = () => Array.from({ length: N }, () => new T.Vector4());
  // Colours are written straight to the canvas, so keep them in sRGB
  const raw = (h) => new T.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
  const CHOC = raw(BRAND.choc);
  const BLACK = raw("#0d0807");
  const u = {
    sdf: { value: tex }, uPos: { value: v4() }, uBox: { value: v4() }, uMeta: { value: v4() },
    uRes: { value: new T.Vector2(1920, 1080) }, uOff: { value: new T.Vector2() },
    uMelt: { value: 0 }, uUnit: { value: 1 }, uBevel: { value: 14 }, uPuff: { value: 1 }, uShadow: { value: 1 }, uAlpha: { value: 1 },
    uChoc: { value: CHOC.clone() }, uGold: { value: raw(BRAND.gold) },
  };
  const scene = new T.Scene();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: u, fragmentShader: FRAG, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
    transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
  }));
  quad.frustumCulled = false;
  scene.add(quad);
  const cam = new T.Camera();

  return {
    shapes, small,
    // Draws the logo in flat colours on a 2D canvas, centred on 0,0
    flat(x, { choc = BRAND.choc, gold = BRAND.gold, only, sub = 1 } = {}) {
      x.save();
      x.translate(-LOGO_W / 2, -LOGO_H / 2);
      shapes.forEach((s, i) => {
        if (only && !only.includes(i)) return;
        x.fillStyle = i === N - 1 ? gold : choc;
        x.fill(s.path, "evenodd");
      });
      if (!only && sub > 0) {
        x.globalAlpha *= sub;
        x.fillStyle = choc;
        for (const s of small) x.fill(s.path, "evenodd");
      }
      x.restore();
    },
    // items[i]: { x, y, rot, scale, w, h, r, morph, stretch } in pixels from the
    // middle of the frame, y up. Missing items aren't drawn.
    render(renderer, items, { melt = 0, bevel = 14, puff = 1, shadow = 1, alpha = 1, jitter = [0, 0], dark = 0 }) {
      u.uChoc.value.copy(CHOC).lerp(BLACK, dark);
      for (let i = 0; i < N; i++) {
        const o = items[i];
        const s = shapes[i];
        u.uMeta.value[i].set(s.ext, o ? 1 : 0, 0, o?.stretch ?? 1);
        if (!o) continue;
        u.uPos.value[i].set(o.x, o.y, o.rot ?? 0, Math.max(0.001, o.scale ?? 1));
        u.uBox.value[i].set(o.w ?? 20, o.h ?? 20, Math.min(o.r ?? 20, o.w ?? 20, o.h ?? 20), clamp(o.morph ?? 1));
      }
      renderer.getDrawingBufferSize(u.uRes.value);
      u.uOff.value.set(jitter[0], -jitter[1]);
      u.uUnit.value = 1920 / u.uRes.value.x;
      u.uMelt.value = melt;
      u.uBevel.value = bevel;
      u.uPuff.value = puff;
      u.uShadow.value = shadow;
      u.uAlpha.value = alpha;
      renderer.render(scene, cam);
    },
  };
}
