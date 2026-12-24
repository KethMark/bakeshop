// The treats, modelled in code after the shop's own product photos.
import * as T from "three";
import { TAU, clamp, lerp, noise, rng } from "./util.js";

export const mat = (color, roughness = 0.6, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness, ...extra });

export const glossy = (color, roughness = 0.3, extra = {}) =>
  new T.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.6, clearcoatRoughness: 0.2, ...extra });

export const mesh = (geo, material, x = 0, y = 0, z = 0) => {
  const m = new T.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};

// A surface of revolution whose radius can vary with the angle.
// f(angle, v) → [radius, y]
export function rev(f, na = 96, nv = 40, color) {
  const pos = [];
  const col = [];
  const idx = [];
  const c = new T.Color();
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i < na; i++) {
      const a = (i / na) * TAU;
      const [r, y] = f(a, j / nv);
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      if (color) {
        c.set(color(a, j / nv, r));
        col.push(c.r, c.g, c.b);
      }
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < na; i++) {
      const a = j * na + i;
      const b = j * na + ((i + 1) % na);
      idx.push(a, a + na, b, b, a + na, b + na);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  if (color) g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Piped cream: a star-shaped nozzle section swept along a rising spiral
export function piped({ turns = 2.6, r0 = 0.5, r1 = 0.02, h = 0.8, tube0 = 0.24, tube1 = 0.07, lobes = 6, depth = 0.2, twist = 5, pow = 1, n = 150, m = 36 }) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * TAU;
    const R = lerp(r0, r1, t ** pow);
    const y = h * t ** 0.92;
    const cap = Math.min(1, Math.sqrt(clamp(t / 0.03) + 0.02)) * (t > 0.9 ? Math.sqrt(Math.max(0, 1 - ((t - 0.9) / 0.1) ** 1.6)) * 0.98 + 0.02 : 1);
    const tube = lerp(tube0, tube1, t) * cap;
    for (let j = 0; j < m; j++) {
      const b = (j / m) * TAU;
      const rr = tube * (1 + depth * Math.cos(lobes * b + twist * a));
      const out = Math.cos(b) * rr;
      pos.push(Math.cos(a) * (R + out), y + Math.sin(b) * rr, Math.sin(a) * (R + out));
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      idx.push(a, b, a + m, b, b + m, a + m);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Places many small copies of a shape at once
export function scatter(geo, material, places, colors) {
  const im = new T.InstancedMesh(geo, material, places.length);
  const o = new T.Object3D();
  places.forEach((p, i) => {
    o.position.set(...p.pos);
    o.rotation.set(...(p.rot ?? [0, 0, 0]));
    if (p.up) o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...p.up)).multiply(new T.Quaternion().setFromEuler(new T.Euler(...(p.rot ?? [0, 0, 0]))));
    o.scale.setScalar(1);
    if (p.scale) Array.isArray(p.scale) ? o.scale.set(...p.scale) : o.scale.setScalar(p.scale);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
    if (colors) im.setColorAt(i, new T.Color(colors[i % colors.length]));
  });
  im.castShadow = im.receiveShadow = true;
  im.frustumCulled = false;
  return im;
}

// Random spots on a mesh's surface
const spots = (geo, n, seed, keep = () => true) => {
  const r = rng(seed);
  const p = geo.attributes.position;
  const q = geo.attributes.normal;
  const out = [];
  let guard = 0;
  while (out.length < n && guard++ < n * 60) {
    const i = Math.floor(r() * p.count);
    const pos = [p.getX(i), p.getY(i), p.getZ(i)];
    const up = [q.getX(i), q.getY(i), q.getZ(i)];
    if (keep(pos, up)) out.push({ pos, up });
  }
  return out;
};

// A layer cake's iced body: soft edges, spread by hand
const body = (h, { ridges = 7, amp = 0.022, wobble = 0.008, R = 1, loose = 0.04 } = {}) =>
  rev(
    (a, v) => {
      const k = 0.09;
      if (v < 0.04) return [R * (v / 0.04) * 0.99, 0];
      if (v > 0.8) {
        const s = (v - 0.8) / 0.2;
        const r = R * (1 - s) * (1 - k) ;
        return [Math.max(0.0001, r), h + 0.006 * noise(a * 2, s * 7)];
      }
      const s = (v - 0.04) / 0.76;
      const y = s * h;
      const edge = clamp((h - y) / k);
      const round = (1 - Math.sqrt(1 - (1 - edge) ** 2)) * k;
      const saw = Math.abs((s * ridges + 2 + loose * (Math.sin(a * 2) + noise(a * 1, s * 5) * 1.2)) % 1);
      return [R * (1 + amp * (Math.sin(saw * Math.PI) ** 0.7 - 0.5) + wobble * (Math.sin(a * 3 + y * 6) + Math.sin(a * 5 - y * 9 + 2)) * 0.5) - round, y];
    },
    128,
    110,
  );

const shredGeo = (l = 0.2, w = 0.018) => {
  const g = new T.BoxGeometry(l, w, w * 1.6, 4, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) / l) ** 2 * l * 0.35);
  g.computeVertexNormals();
  return g;
};

const rosetteGeo = piped({ turns: 2.1, r0: 0.17, r1: 0.0, h: 0.26, tube0: 0.105, tube1: 0.05, lobes: 5, depth: 0.24, twist: 4, n: 90, m: 26 });
const dollopGeo = piped({ turns: 1.9, r0: 0.09, r1: 0, h: 0.22, tube0: 0.085, tube1: 0.03, lobes: 5, depth: 0.25, twist: 4, n: 60, m: 20 });

const ring = (n, R, y, o = {}) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + (o.off ?? 0);
    return { pos: [Math.cos(a) * R, y, Math.sin(a) * R], rot: [0, -a + (o.spin ?? 0), 0], scale: o.scale ?? 1 };
  });

export const CAKE_H = 1.18;

// Ube Coconut Cake: lavender buttercream, halaya swirls, toasted coconut
export function ubeCake() {
  const g = new T.Group();
  const top = CAKE_H;
  g.add(mesh(body(top), mat("#bda3dc", 0.62)));
  const purple = mat("#4a2473", 0.42);
  g.add(scatter(rosetteGeo, purple, ring(8, 0.68, top + 0.06)));
  const r = rng(4);
  const tones = ["#fff6e4", "#ffeecb", "#f3cf95", "#dd9f57", "#fff8ea", "#eebb78"];
  const flakes = [];
  for (let i = 0; i < 210; i++) {
    const a = r() * TAU;
    const R = Math.sqrt(r()) * 0.46;
    flakes.push({ pos: [Math.cos(a) * R, top + 0.03 + r() * 0.13 * (1 - R), Math.sin(a) * R], rot: [r() * 0.8 - 0.4, r() * TAU, r() * 1 - 0.5], scale: 0.7 + r() * 0.5 });
  }
  for (let i = 0; i < 70; i++) {
    const k = Math.floor(r() * 8);
    const a = (k / 8) * TAU + (r() - 0.5) * 0.5;
    const R = 0.66 + (r() - 0.5) * 0.4;
    flakes.push({ pos: [Math.cos(a) * R, top + 0.26 + r() * 0.06 - Math.abs(R - 0.68) * 0.55, Math.sin(a) * R], rot: [r() * 1.2 - 0.6, r() * TAU, r() * 1.4 - 0.7], scale: 0.6 + r() * 0.4 });
  }
  g.add(scatter(shredGeo(), mat("#ffffff", 0.7), flakes, tones));
  return g;
}

// Classic Chocolate Fudge Cake: glossy fudge, chocolate shavings
export function fudgeCake() {
  const g = new T.Group();
  g.add(mesh(body(CAKE_H, { ridges: 9, amp: 0.026, wobble: 0.014, loose: 0.42 }), glossy("#5e2b12", 0.4, { clearcoat: 0.35, envMapIntensity: 0.75 })));
  const r = rng(9);
  const flake = new T.CylinderGeometry(0.13, 0.13, 0.075, 7, 1, true, 0, 1.25);
  flake.translate(0, 0, -0.115);
  flake.rotateX(Math.PI / 2);
  const places = [];
  for (let i = 0; i < 520; i++) {
    const a = r() * TAU;
    const R = Math.sqrt(r()) * 0.9;
    places.push({ pos: [Math.cos(a) * R, CAKE_H + 0.02 + r() * 0.15 * (1 - R * 0.6), Math.sin(a) * R], rot: [r() * 0.9 - 0.45, r() * TAU, r() * 0.9 - 0.45], scale: 0.55 + r() * 0.75 });
  }
  g.add(scatter(flake, mat("#ffffff", 0.45, { side: T.DoubleSide }), places, ["#4d2613", "#3c1b0d", "#60311b", "#754226"]));
  return g;
}

const berryGeo = rev((a, v) => {
  const y = v;
  const r = 0.36 * Math.sin(Math.PI * clamp(v) ** 0.72) ** 0.75 * (1 - 0.25 * v);
  return [Math.max(0.0001, r), (1 - y) * 0 + y * 0.78];
}, 24, 16);
const seedSpots = spots(berryGeo, 60, 3, (p) => p[1] > 0.08 && p[1] < 0.7);

function strawberry(s = 1) {
  const g = new T.Group();
  g.add(mesh(berryGeo, glossy("#d3141f", 0.28)));
  g.add(scatter(new T.SphereGeometry(0.016, 6, 5), mat("#f6d06b", 0.5), seedSpots));
  g.scale.setScalar(s);
  return g;
}

const leafGeo = (() => {
  const g = new T.SphereGeometry(0.1, 8, 6);
  g.scale(1, 0.18, 0.45);
  g.translate(0.09, 0, 0);
  return g;
})();

// Strawberry Shortcake: whipped cream, a crown of strawberries
export function strawberryCake() {
  const g = new T.Group();
  const cream = mat("#fff9f0", 0.6);
  g.add(mesh(body(CAKE_H * 0.92, { ridges: 1, amp: 0.004 }), cream));
  const h = CAKE_H * 0.92;
  g.add(scatter(dollopGeo, cream, ring(18, 0.86, h + 0.05, { scale: 1.15 })));
  g.add(scatter(dollopGeo, cream, ring(26, 1.02, 0.04, { scale: 0.9 })));
  for (const [n, R, y, tilt] of [[9, 0.52, h, 0.5], [5, 0.24, h + 0.1, 0.25], [1, 0, h + 0.24, 0]])
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + n;
      const b = strawberry(0.52);
      b.position.set(Math.cos(a) * R, y, Math.sin(a) * R);
      b.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
      g.add(b);
    }
  g.add(scatter(leafGeo, mat("#3f8a34", 0.55), ring(7, 0.62, h + 0.1, { off: 0.3 })));
  return g;
}

const mangoGeo = (() => {
  const g = new T.SphereGeometry(0.24, 14, 10);
  g.scale(1, 0.3, 0.42);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + p.getX(i) ** 2 * 1.6);
  g.computeVertexNormals();
  return g;
})();

const mangoFlower = (y, R = 0.7) => {
  const g = new T.Group();
  const m = glossy("#ffb01f", 0.24);
  for (const [n, r, dy, tilt, s] of [[16, R, 0, 0.35, 1.15], [11, R * 0.62, 0.07, 0.5, 1], [6, R * 0.28, 0.13, 0.75, 0.8]])
    g.add(scatter(mangoGeo, m, Array.from({ length: n }, (_, i) => {
      const a = (i / n) * TAU + dy * 5;
      return { pos: [Math.cos(a) * r, y + dy, Math.sin(a) * r], rot: [tilt, -a + 0.75, 0.1], scale: s };
    })));
  return g;
};

// Mango Cream Cake
export function mangoCake() {
  const g = new T.Group();
  const cream = mat("#fffaf2", 0.6);
  const h = CAKE_H * 0.86;
  g.add(mesh(body(h, { ridges: 12, amp: 0.012 }), cream));
  g.add(scatter(dollopGeo, cream, ring(20, 0.9, h + 0.04, { scale: 1.05 })));
  g.add(scatter(dollopGeo, cream, ring(26, 1.02, 0.04, { scale: 0.85 })));
  g.add(mangoFlower(h + 0.04, 0.6));
  return g;
}

// Matcha Cream Cake
export function matchaCake() {
  const g = new T.Group();
  g.add(mesh(body(CAKE_H * 0.95, { ridges: 1, amp: 0.004 }), mat("#b9cc86", 0.62)));
  g.add(scatter(rosetteGeo, mat("#a5bd6b", 0.6), ring(14, 0.8, CAKE_H * 0.95 + 0.04, { scale: 0.8 })));
  g.add(mesh(new T.CylinderGeometry(0.66, 0.66, 0.03, 40), mat("#7d9a3c", 0.95), 0, CAKE_H * 0.95 + 0.01, 0));
  g.add(scatter(dollopGeo, mat("#fffaf0", 0.6), [...ring(6, 0.46, CAKE_H * 0.95 + 0.05, { scale: 0.8 }), { pos: [0, CAKE_H * 0.95 + 0.05, 0], scale: 0.8 }]));
  return g;
}

const wrapperGeo = rev((a, v) => {
  const tri = Math.abs(((a / TAU) * 34) % 1 - 0.5) * 2;
  if (v < 0.08) return [0.52 * (v / 0.08), 0];
  const s = (v - 0.08) / 0.92;
  return [lerp(0.52, 0.74, s) * (1 + 0.05 * (tri - 0.5)), s * 0.72];
}, 204, 12);
const spongeGeo = rev((a, v) => {
  const s = v;
  return [Math.max(0.0001, 0.785 * Math.sqrt(Math.max(0, 1 - s ** 2.6)) * (1 + 0.012 * noise(a * 6, s * 9))), 0.68 + 0.2 * s ** 0.8];
}, 64, 16);
const swirlGeo = piped({ turns: 3.2, r0: 0.47, r1: 0, h: 0.86, tube0: 0.25, tube1: 0.09, lobes: 6, depth: 0.2, twist: 1.6, pow: 0.95, n: 230, m: 48 });
const coreGeo = new T.ConeGeometry(0.5, 0.9, 24);

export function cupcake({ wrap = "#f3e3c8", sponge = "#e2b36a", cream = "#fff6e6", top = "none" } = {}) {
  const g = new T.Group();
  g.add(mesh(wrapperGeo, mat(wrap, 0.7, { side: T.DoubleSide })));
  g.add(mesh(spongeGeo, mat(sponge, 0.85)));
  const cm = mat(cream, 0.5);
  g.add(mesh(swirlGeo, cm, 0, 0.96, 0));
  g.add(mesh(coreGeo, cm, 0, 1.23, 0));
  const on = (n, seed) => spots(swirlGeo, n, seed, (p, u) => u[1] > 0.1 && Math.hypot(p[0], p[2]) > 0.15).map((s) => ({ ...s, pos: [s.pos[0], s.pos[1] + 0.96, s.pos[2]] }));
  if (top === "sprinkles")
    g.add(scatter(new T.CapsuleGeometry(0.018, 0.07, 3, 6).rotateZ(Math.PI / 2), mat("#ffffff", 0.35), on(80, 7).map((s, i) => ({ ...s, rot: [0, i, 0] })), ["#e8365d", "#ffb01f", "#3aa6dd", "#58b04a", "#8a4fc0", "#ff7a2f"]));
  if (top === "crumbs")
    g.add(scatter(new T.DodecahedronGeometry(0.034), mat("#8c1420", 0.8), on(95, 8).map((s, i) => ({ ...s, rot: [i, i, 0], scale: 0.6 + (i % 5) * 0.2 }))));
  if (top === "cheese")
    g.add(scatter(shredGeo(0.24, 0.024), mat("#ffe9a8", 0.6), on(75, 5).map((s, i) => ({ ...s, rot: [0, i * 1.7, 0.2] }))));
  if (top === "strawberry") {
    const b = strawberry(0.62);
    b.position.set(0, 1.72, 0);
    g.add(b);
    g.add(scatter(leafGeo, mat("#4b9a3a", 0.5), ring(6, 0.02, 1.78, { scale: 1.1 })));
  }
  return g;
}

export const cupcakes = {
  redVelvet: () => cupcake({ wrap: "#b3161f", sponge: "#6d1318", cream: "#fff7e8", top: "crumbs" }),
  ube: () => cupcake({ wrap: "#5a2c82", sponge: "#4a2070", cream: "#c3a4e4", top: "cheese" }),
  strawberry: () => cupcake({ wrap: "#f4d49a", sponge: "#e3ad5c", cream: "#ffc2cb", top: "strawberry" }),
  sprinkle: () => cupcake({ wrap: "#f7e8d2", sponge: "#ecc987", cream: "#fffaf0", top: "sprinkles" }),
  matcha: () => cupcake({ wrap: "#7d9440", sponge: "#6f8a35", cream: "#bccf86" }),
};

const crust = (a, v, r) => new T.Color("#c07a35").lerp(new T.Color("#eec27c"), clamp(0.5 + 0.5 * noise(Math.cos(a) * 9, v * 12, Math.sin(a) * 9) + (v > 0.75 ? 0.2 : 0)));

// Classic Egg Tart
export function eggTart() {
  const g = new T.Group();
  g.add(mesh(rev((a, v) => {
    if (v < 0.1) return [0.6 * (v / 0.1), 0];
    const s = (v - 0.1) / 0.9;
    const out = s < 0.72 ? s / 0.72 : 1;
    const inn = s < 0.72 ? 0 : (s - 0.72) / 0.28;
    const flake = 0.028 * Math.sin(s * 60 + Math.sin(a * 3) * 2) * (1 - inn) + 0.03 * noise(a * 5, s * 6);
    return [lerp(0.6, 1, out ** 0.8) - inn * 0.2 + flake, out * 0.62 - inn * 0.14 + 0.03 * noise(a * 4)];
  }, 110, 60, crust), mat("#ffffff", 0.75, { vertexColors: true })));
  g.add(mesh(rev((a, v) => [Math.max(0.0001, 0.84 * (1 - v)), 0.5 + 0.06 * Math.sin((v * Math.PI) / 2)], 64, 24, (a, v) => {
    const n = noise(Math.cos(a) * (1 - v) * 4 + 1, Math.sin(a) * (1 - v) * 4);
    return new T.Color("#ffc52e").lerp(new T.Color("#a3560f"), clamp((n - 0.62) * 2.4) * 0.85);
  }), glossy("#ffffff", 0.16, { vertexColors: true })));
  return g;
}

// Mango Tart
export function mangoTart() {
  const g = new T.Group();
  g.add(mesh(rev((a, v) => {
    if (v < 0.1) return [0.85 * (v / 0.1), 0];
    const s = (v - 0.1) / 0.9;
    const out = clamp(s / 0.7);
    const inn = clamp((s - 0.7) / 0.3);
    return [lerp(0.85, 1.05, out) * (1 + 0.022 * Math.cos(a * 36)) - inn * 0.1, out * 0.42 - inn * 0.12];
  }, 216, 20, crust), mat("#ffffff", 0.78, { vertexColors: true })));
  g.add(mesh(new T.CylinderGeometry(0.95, 0.95, 0.04, 48), mat("#ffe08a", 0.5), 0, 0.33, 0));
  g.add(mangoFlower(0.39, 0.74));
  return g;
}

// Softbox studio for reflections
export function studio(renderer, ambient = 0.62) {
  const s = new T.Scene();
  const box = (w, h, x, y, z, i, c = "#ffffff") => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), new T.MeshBasicMaterial({ color: new T.Color("#fff4ea").multiplyScalar(ambient), side: T.BackSide })));
  box(9, 5, 0, 10, 2, 4.2);
  box(3, 9, -9, 3, 5, 3.6, "#fff6ee");
  box(2, 8, 10, 2, 3, 2.6, "#fff0e4");
  box(14, 4, 0, -9, 0, 0.5, "#eadfd8");
  box(8, 3, 0, 3, -11, 2);
  const p = new T.PMREMGenerator(renderer);
  const tex = p.fromScene(s, 0.03).texture;
  p.dispose();
  return tex;
}

// Key light with a soft shadow. The light is nudged on every sub-frame, so the
// averaged frame has the wide penumbra of a real softbox.
export function rig(scene, { env, size = 6, map = 1024, intensity = 2.1, envI = 0.62, dir = [-3.2, 8, 5], soft = 0.5 }) {
  scene.environment = env;
  scene.environmentIntensity = envI;
  const l = new T.DirectionalLight("#fff6ec", intensity);
  l.castShadow = true;
  l.shadow.mapSize.set(map, map);
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: 60 });
  l.shadow.bias = -0.0006;
  l.shadow.normalBias = 0.02;
  l.shadow.radius = 3;
  scene.add(l, l.target);
  const base = new T.Vector3(...dir);
  l.userData.at = (x, y, z, j = [0, 0]) => {
    l.target.position.set(x, y, z);
    l.position.set(x + base.x + j[0] * soft * 2, y + base.y, z + base.z + j[1] * soft * 2);
  };
  l.userData.at(0, 0, 0);
  return l;
}

let blobTex;
// Soft contact shadow that keeps things from floating
export function contact(r = 1, opacity = 0.35) {
  if (!blobTex) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(50,28,20,${(0.5 + 0.5 * Math.cos((i / 10) * Math.PI)) ** 1.3})`);
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    blobTex = new T.CanvasTexture(c);
  }
  const m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), new T.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}
