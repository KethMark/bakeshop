// 18.0 – 26.95s  The ride: a Bohol town grows around the moped
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BRAND, E, TAU, clamp, keys, lerp, rng, seg, spring } from "./util.js";
import * as M from "./models.js";
import { at, cakeBox, canvasTex, fadeable, moped, rbox, riderModel } from "./props.js";
import { headline, label, rr } from "./text.js";
import { icon } from "./icons.js";
import { HAND, orbit } from "./layout.js";

const G = 18; // from one street to the next
const X0 = 10;
const ROAD = 5.2;
const LANE = 1.15;
const DEST = [73, -36 + LANE];
const PTS = [[0, LANE], [28 + LANE, LANE], [28 + LANE, -36 + LANE], DEST];
const TURN = 3.2;
const T0 = 18.0, T1 = 25.55;

// The way there, with rounded corners, measured along its length
function route() {
  const out = [];
  const push = (x, z) => {
    const p = out.at(-1);
    if (!p || Math.hypot(p[0] - x, p[1] - z) > 1e-4) out.push([x, z]);
  };
  for (let i = 0; i < PTS.length; i++) {
    const p = PTS[i];
    if (i === 0 || i === PTS.length - 1) { push(...p); continue; }
    const dir = (q) => { const d = [q[0] - p[0], q[1] - p[1]]; const l = Math.hypot(...d); return d.map((v) => v / l); };
    const a = dir(PTS[i - 1]), b = dir(PTS[i + 1]);
    for (let k = 0; k <= 16; k++) {
      const u = k / 16;
      const w = [(1 - u) ** 2 * TURN, u ** 2 * TURN];
      push(p[0] + a[0] * w[0] + b[0] * w[1], p[1] + a[1] * w[0] + b[1] * w[1]);
    }
  }
  const s = [0];
  for (let i = 1; i < out.length; i++) s.push(s[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  const L = s.at(-1);
  const pos = (d) => {
    d = clamp(d, 0, L);
    let i = 1;
    while (i < s.length - 1 && s[i] < d) i++;
    const u = (d - s[i - 1]) / (s[i] - s[i - 1]);
    return [lerp(out[i - 1][0], out[i][0], u), lerp(out[i - 1][1], out[i][1], u)];
  };
  const heading = (d) => {
    const a = pos(d - 0.7), b = pos(d + 0.7);
    return Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  };
  return { L, pos, heading };
}

// Distance covered: pulls away, cruises, brakes
function progress(L) {
  const v0 = 4.7, up = 1.3, down = 1.5, D = T1 - T0;
  const vc = (L - (v0 * up) / 2) / (up / 2 + (D - up - down) + down / 2);
  return (t) => {
    const p = clamp(t - T0, 0, D);
    let s = 0;
    const a = Math.min(p, up);
    s += v0 * a + ((vc - v0) * a * a) / (2 * up);
    if (p > up) s += vc * (Math.min(p, D - down) - up);
    if (p > D - down) { const q = p - (D - down); s += vc * q - (vc * q * q) / (2 * down); }
    return s;
  };
}

export function riderFace(kit) {
  if (kit.face) return kit.face;
  const { renderer, env } = kit;
  const s = new T.Scene();
  M.rig(s, { env, size: 2, map: 512, dir: [5, 5, 3], intensity: 1.8 });
  s.add(riderModel());
  const cam = new T.PerspectiveCamera(16, 1, 0.1, 20);
  cam.position.set(5.6, 2.75, 1.5);
  cam.lookAt(0.12, 2.5, 0);
  const c = document.createElement("canvas");
  c.width = c.height = 320;
  renderer.setViewport(0, 0, 320, 320);
  renderer.setScissor(0, 0, 320, 320);
  renderer.setScissorTest(true);
  renderer.clear();
  renderer.render(s, cam);
  c.getContext("2d").drawImage(renderer.domElement, 0, kit.size[1] - 320, 320, 320, 0, 0, 320, 320);
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, ...kit.size);
  return (kit.face = c);
}

const avatar = (x, face, cx, cy, r, ring = 6) => {
  x.save();
  x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = "#fff"; x.fill();
  x.beginPath(); x.arc(cx, cy, r - ring, 0, 7); x.fillStyle = "#f4cf8f"; x.fill();
  x.clip();
  x.drawImage(face, cx - r * 1.02, cy - r * 0.98, r * 2.04, r * 2.04);
  x.restore();
};

const TERRACOTTA = "#c8694a";
const ROOFS = [TERRACOTTA, "#b4533c", "#5d7f86", "#d58a55", "#8a5a48", "#6f8f73"];
const WALLS = ["#fff4e3", "#ffe3c4", "#f7d9d3", "#e6eedd", "#fdf0d0", "#e3ecee"];

export function makeTown(kit) {
  if (kit.town) return kit.town;
  const { renderer, env, logo, photos, size } = kit;
  const face = riderFace(kit);
  const scene = new T.Scene();
  const light = M.rig(scene, { env, size: 34, map: 2048, dir: [-16, 34, 14], intensity: 1.75, envI: 0.66, soft: 1.6 });
  light.shadow.camera.far = 90;
  light.shadow.camera.updateProjectionMatrix();
  const cam = new T.PerspectiveCamera(25, 1920 / 1080, 1, 260);
  const way = route();
  const dist = progress(way.L);

  // Shapes are collected by colour and merged, so the town is a few draws
  const bins = new Map();
  const put = (color, geo) => {
    if (!bins.has(color)) bins.set(color, []);
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    bins.get(color).push(g);
  };
  const boxAt = (color, w, h, d, x, y, z, ry = 0) => put(color, at(new T.BoxGeometry(w, h, d), x, y, z, ry));
  const r = rng(77);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const palms = [], trees = [], hills = [];

  const gable = (w, h, d) => {
    const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]);
    return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  };
  const local = (x, z, ry) => (lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  function house(x, z, ry, w = 4.4, d = 4, h = 2.5, wall = pick(WALLS), roof = pick(ROOFS)) {
    const L = local(x, z, ry);
    boxAt(wall, w, h, d, x, 0.2 + h / 2, z, ry);
    const rg = gable(d + 1, 1.5, w + 0.8).rotateY(Math.PI / 2);
    put(roof, at(rg, x, 0.2 + h, z, ry));
    const p = L(0, d / 2 + 0.03);
    boxAt("#7a4a36", 0.8, 1.5, 0.08, p[0], 0.95, p[1], ry);
    for (const lx of [-1.4, 1.4]) {
      const q = L(lx, d / 2 + 0.03);
      boxAt("#fffaf2", 1.02, 1.0, 0.07, q[0], 1.6, q[1], ry);
      boxAt("#7fa3b3", 0.8, 0.78, 0.12, q[0], 1.6, q[1], ry);
    }
    for (const s of [-1, 1]) {
      const q = L((s * w) / 2, 0);
      boxAt("#7fa3b3", 0.1, 0.8, 1.2, q[0], 1.6, q[1], ry);
    }
  }
  function shop(x, z, ry, color) {
    const L = local(x, z, ry);
    boxAt(pick(WALLS), 5, 3.4, 4.2, x, 1.9, z, ry);
    boxAt("#efe2d6", 5.2, 0.25, 4.4, x, 3.7, z, ry);
    boxAt("#d9cbbf", 1.1, 0.5, 1.1, ...((q) => [q[0], 4.05, q[1]])(L(-1.2, -0.7)), ry);
    boxAt("#7fa3b3", 3.6, 1.3, 0.1, ...((q) => [q[0], 1.25, q[1]])(L(0, 2.12)), ry);
    for (let i = 0; i < 8; i++) {
      const q = L(-2.1 + i * 0.6, 2.5);
      const g = new T.BoxGeometry(0.6, 0.07, 0.95).rotateX(0.35);
      put(i % 2 ? "#fff8ee" : color, at(g, q[0], 2.35, q[1], ry));
    }
  }
  function church(x, z) {
    boxAt("#e9d8bd", 5.4, 4, 8, x, 2.2, z);
    put("#a9523b", at(gable(6.2, 2.2, 8.6), x, 4.2, z));
    boxAt("#dfcbab", 2.4, 7, 2.4, x - 3.6, 3.7, z + 2.8);
    put("#a9523b", at(new T.ConeGeometry(2, 2, 4).rotateY(Math.PI / 4), x - 3.6, 8.2, z + 2.8));
    boxAt("#7a4a36", 1.4, 2.4, 0.1, x, 1.4, z + 4.04);
    put("#7fa3b3", at(new T.CylinderGeometry(0.7, 0.7, 0.1, 24).rotateX(Math.PI / 2), x, 4.2, z + 4.05));
    boxAt("#7a4a36", 1, 1.4, 0.1, x - 3.6, 5.6, z + 4.02);
  }

  // Ground, streets and blocks
  const ground = new T.Mesh(new T.PlaneGeometry(400, 400), M.mat("#b9bcc4", 0.95));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const slab = (w, d, rad, h, x, z, y0 = 0) => {
    const s = new T.Shape();
    const a = -w / 2, b = -d / 2;
    s.moveTo(a + rad, b).lineTo(a + w - rad, b).absarc(a + w - rad, b + rad, rad, -Math.PI / 2, 0).lineTo(a + w, b + d - rad).absarc(a + w - rad, b + d - rad, rad, 0, Math.PI / 2).lineTo(a + rad, b + d).absarc(a + rad, b + d - rad, rad, Math.PI / 2, Math.PI).lineTo(a, b + rad).absarc(a + rad, b + rad, rad, Math.PI, Math.PI * 1.5);
    return new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(x, y0, z);
  };
  const SEA = X0 + G * 4; // the coast road
  const kind = (k, m) => {
    if (k === 3 && m === -3) return "home";
    if (k === 1 && m === 0) return "court";
    if ((m === 0 && k < 1) || (m === -2 && k > 1)) return "garden";
    if (k === 1 && m === -2) return "hills";
    if (k === 0 && m === -3) return "church";
    if (k === 2 && m === -3) return "park";
    if (k === 2 && m === -1) return "grove";
    if (m <= -5) return "hills";
    if (k === 2 && m === -4) return "hills";
    return "homes";
  };
  for (let k = -4; k < 4; k++)
    for (let m = -7; m < 4; m++) {
      const cx = X0 + G * k + G / 2;
      const cz = G * m + G / 2;
      const w = G - ROAD;
      const what = kind(k, m);
      put("#ece4da", slab(w, w, 1.6, 0.14, cx, cz));
      put(what === "hills" ? "#a8c47c" : "#b9d38f", slab(w - 1.5, w - 1.5, 1.1, 0.07, cx, cz, 0.14));
      if (what === "hills") {
        for (const [a, b, q] of [[-3.6, -3.4, 0.86], [0.5, -3.9, 1], [4, -2.6, 0.8], [-3.9, 1, 0.92], [0.2, 0.5, 1.12], [3.9, 1.8, 0.88], [-0.6, 4.2, 0.78]]) hills.push({ pos: [cx + a + r() * 0.5, 0.15, cz + b + r() * 0.5], scale: [2.45 * q, 2.5 * q + r() * 0.35, 2.45 * q] });
        for (const [a, b] of [[-5, -5], [5, 5], [-5, 5]]) palms.push([cx + a, cz + b]);
      } else if (what === "court") {
        put("#c9765a", at(new T.BoxGeometry(11, 0.05, 6.6), cx, 0.23, cz));
        for (const [w2, d2, a, b] of [[10.4, 0.1, 0, 3], [10.4, 0.1, 0, -3], [0.1, 6.1, -5.2, 0], [0.1, 6.1, 5.2, 0], [0.1, 6.1, 0, 0], [0.1, 2.2, -3.2, 0], [0.1, 2.2, 3.2, 0], [2, 0.1, -4.2, 1.1], [2, 0.1, -4.2, -1.1], [2, 0.1, 4.2, 1.1], [2, 0.1, 4.2, -1.1]]) boxAt("#fff6ec", w2, 0.02, d2, cx + a, 0.265, cz + b);
        for (const s of [-1, 1]) { boxAt("#8d827b", 0.12, 2, 0.12, cx + s * 5.3, 1.2, cz); boxAt("#fffaf2", 0.08, 0.8, 1.3, cx + s * 5.1, 2.3, cz); }
      } else if (what === "garden") {
        put("#e8d6b5", at(new T.CylinderGeometry(2.4, 2.4, 0.05, 40), cx, 0.23, cz));
        put("#d9c4a0", at(new T.CylinderGeometry(0.9, 1, 0.5, 32), cx, 0.45, cz));
        for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; put(i % 2 ? "#d9527a" : "#f2b04a", at(new T.SphereGeometry(0.42, 12, 8), cx + Math.cos(a) * 3.6, 0.34, cz + Math.sin(a) * 3.6)); }
        for (const [a, b] of [[-5, 4.6], [5, 4.8], [-5, -1], [5, 0]]) put("#7db65a", at(new T.SphereGeometry(0.75, 14, 10), cx + a, 0.5, cz + b));
      } else if (what === "grove" || what === "park") {
        for (let i = 0; i < 9; i++) (i % 3 ? palms : trees).push([cx + ((i % 3) - 1) * 4 + r() * 2 - 1, cz + (Math.floor(i / 3) - 1) * 4 + r() * 2 - 1]);
        if (what === "park") put("#e8d6b5", at(new T.CylinderGeometry(2, 2, 0.06, 32), cx, 0.23, cz));
      } else if (what === "church") {
        church(cx + 1, cz - 0.5);
        for (const [a, b] of [[-5, -4], [5, 5], [5, -5], [-5, 5.2]]) palms.push([cx + a, cz + b]);
      } else if (what === "home") {
        // Home: a porch, a path and a mango tree
        house(cx, cz - 1.7, 0, 6.4, 4.6, 2.7, "#fff3e0", "#a5503a");
        boxAt("#e6d9cb", 4.4, 0.22, 2, cx, 0.3, cz + 1.6);
        put("#b35a42", at(new T.BoxGeometry(4.9, 0.1, 2.3).rotateX(0.2), cx, 2.42, cz + 1.7));
        for (const s of [-1, 1]) boxAt("#fffaf2", 0.16, 2.1, 0.16, cx + s * 2, 1.3, cz + 2.5);
        boxAt("#ece4da", 1.5, 0.05, 3.6, cx, 0.23, cz + 4.4);
        palms.push([cx - 5, cz - 3.6], [cx + 5, cz + 3.8]);
        trees.push([cx + 5, cz - 3], [cx - 4.8, cz + 2.6]);
      } else {
        for (const [a, b, ry] of [[-3, 3, 0], [3.1, 3, 0], [-3, -3, -Math.PI / 2], [3.1, -3.1, Math.PI / 2]]) {
          const q = r();
          if (q < 0.62) house(cx + a, cz + b, ry);
          else if (q < 0.84) shop(cx + a, cz + b, ry, pick([BRAND.berry, "#c98a3c", "#4f8a7f"]));
          else { trees.push([cx + a, cz + b]); palms.push([cx + a + 1.8, cz + b - 1.4]); }
        }
        for (const [a, b] of [[-5.5, 0], [5.5, 0.3], [0, 5.6]]) if (r() < 0.8) (r() < 0.6 ? palms : trees).push([cx + a, cz + b]);
      }
    }
  // No palm growing through a tree
  const clear = palms.filter(([a, b]) => trees.every(([d, e]) => Math.hypot(a - d, b - e) > 3.2));
  palms.splice(0, palms.length, ...clear);
  // The sea beyond the coast road
  boxAt("#f1dfbd", 6, 0.12, 300, SEA + ROAD / 2 + 3, 0.06, -40);
  boxAt("#e9f5f2", 1.2, 0.05, 300, SEA + ROAD / 2 + 6.2, 0.06, -40);
  boxAt("#86cbd0", 80, 0.06, 300, SEA + ROAD / 2 + 46, 0.04, -40);
  for (let i = 0; i < 16; i++) palms.push([SEA + ROAD / 2 + 1.6 + r() * 2, -84 + i * 6 + r() * 2]);
  for (const [bx, bz] of [[SEA + 13, -45], [SEA + 17, -31]]) {
    put("#fff3e4", at(new T.SphereGeometry(1, 20, 10).scale(0.42, 0.35, 2.2), bx, 0.25, bz, 0.5));
    for (const s of [-1, 1]) put("#c98a3c", at(new T.CapsuleGeometry(0.06, 3.4, 4, 8).rotateX(Math.PI / 2).translate(s * 1.3, 0, 0), bx, 0.22, bz, 0.5));
    for (const s of [-1, 1]) put("#c98a3c", at(new T.CapsuleGeometry(0.045, 2.6, 4, 8).rotateZ(Math.PI / 2).translate(0, 0, s * 0.8), bx, 0.5, bz, 0.5));
  }

  // Road paint
  const dash = [], zebra = [];
  const streets = (fn) => { for (let k = -4; k <= 4; k++) fn(X0 + G * k, true); for (let m = -7; m <= 4; m++) fn(G * m, false); };
  streets((c, vert) => {
    for (let s = -136; s < 100; s += 2.2) {
      const cell = vert ? ((((s % G) + G) % G)) : ((((s - X0) % G) + G) % G);
      if (cell < ROAD * 0.95 || cell > G - ROAD * 0.95) continue;
      if (!vert && (s > SEA || s < X0 - G * 4)) continue;
      dash.push(vert ? { pos: [c, 0.012, s], rot: [0, 0, 0] } : { pos: [s, 0.012, c], rot: [0, Math.PI / 2, 0] });
    }
  });
  for (let k = -4; k <= 4; k++)
    for (let m = -7; m <= 4; m++)
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
        const o = (i - 2.5) * 0.78;
        const cx = X0 + G * k, cz = G * m;
        zebra.push({ pos: [cx + s * (ROAD / 2 + 0.95), 0.014, cz + o], rot: [0, Math.PI / 2, 0] }, { pos: [cx + o, 0.014, cz + s * (ROAD / 2 + 0.95)], rot: [0, 0, 0] });
      }
  const paint = M.mat("#ffffff", 0.9);
  scene.add(M.scatter(new T.BoxGeometry(0.13, 0.01, 1.1), M.mat("#f3c766", 0.9), dash));
  scene.add(M.scatter(new T.BoxGeometry(0.42, 0.01, 1.35), paint, zebra));

  for (const [color, list] of bins) {
    const m = M.mesh(mergeGeometries(list), M.mat(color, 0.82));
    scene.add(m);
  }

  // Coconut palms
  const trunk = (() => {
    const g = new T.CylinderGeometry(0.11, 0.18, 4, 8, 8).translate(0, 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (p.getY(i) / 4) ** 2 * 0.7);
    g.computeVertexNormals();
    return g;
  })();
  const frond = (() => {
    const pos = [], idx = [];
    const n = 9;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const w = 0.42 * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)) ** 0.7 * (i % 2 ? 1 : 0.8);
      const y = 0.55 * Math.sin(u * 2.1) - u * u * 1.35;
      pos.push(u * 2.1, y - 0.12 * (w / 0.42), -w, u * 2.1, y + 0.03, 0, u * 2.1, y - 0.12 * (w / 0.42), w);
      if (i < n) { const a = i * 3; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  })();
  const crown = [], stems = [], nuts = [];
  palms.forEach(([x, z]) => {
    const s = 0.8 + r() * 0.35, a = r() * TAU;
    stems.push({ pos: [x, 0.18, z], rot: [0, a, 0], scale: s });
    const tx = x + Math.cos(a) * 0.7 * s, tz = z - Math.sin(a) * 0.7 * s, ty = 0.18 + 4 * s;
    for (let i = 0; i < 9; i++) crown.push({ pos: [tx, ty, tz], rot: [0, a + (i / 9) * TAU + r() * 0.2, (i % 2 ? 0.22 : -0.1)], scale: s * (0.9 + r() * 0.2) });
    for (let i = 0; i < 3; i++) nuts.push({ pos: [tx + Math.cos(i * 2.1) * 0.2, ty - 0.18, tz + Math.sin(i * 2.1) * 0.2], scale: 0.15 });
  });
  scene.add(M.scatter(trunk, M.mat("#a98261", 0.9), stems));
  scene.add(M.scatter(frond, M.mat("#ffffff", 0.7, { side: T.DoubleSide }), crown, ["#5ea04b", "#6fb055", "#4f8f43", "#7cba5c"]));
  scene.add(M.scatter(new T.SphereGeometry(1, 10, 8), M.mat("#8a5a34", 0.8), nuts));
  const puffs = [];
  trees.forEach(([x, z]) => {
    const s = 0.9 + r() * 0.5;
    for (const [a, b, c, k] of [[0, 1.75, 0, 1.15], [0.6, 1.4, 0.3, 0.8], [-0.55, 1.45, 0.35, 0.78], [0.05, 1.4, -0.6, 0.8]]) puffs.push({ pos: [x + a * s, b * s + 0.1, z + c * s], scale: k * s });
  });
  scene.add(M.scatter(new T.IcosahedronGeometry(1, 3), M.mat("#ffffff", 0.85), puffs, ["#6fa84f", "#7db65a", "#639a48"]));
  // Chocolate Hills
  scene.add(M.scatter(M.rev((a, v) => [Math.max(0.0001, 1 - v), 0.5 - 0.5 * Math.cos(Math.PI * v ** 0.86)], 36, 18), M.mat("#ffffff", 0.95), hills, ["#b08a55", "#a27a48", "#bb9a62", "#a6985a"]));

  // Traffic
  const cars = [];
  const COLORS = ["#fffaf4", "#d9a441", "#5b8f9b", "#e9e1da", "#8c5b48", "#c0cdd2"];
  const carGeo = [[rbox(2.5, 0.62, 1.25, 0.25, 4).translate(0, 0.62, 0), 0], [rbox(1.45, 0.55, 1.1, 0.24, 4).translate(-0.12, 1.12, 0), 1]];
  const LINES = [["x", -LANE, -1, 4.2, 4], ["x", -36 - LANE, -1, 4.6, 34], ["z", 28 - LANE, 1, 4.4, -20], ["z", 46 - LANE, 1, 4, -50], ["z", 46 + LANE, -1, 4.8, 8], ["x", -18 + LANE, 1, 4.2, 10], ["x", -18 - LANE, -1, 4.4, 40], ["z", 64 - LANE, 1, 4, -60], ["x", -54 + LANE, 1, 3.8, 40], ["z", 10 - LANE, 1, 4, -30], ["x", -LANE, -1, 4.2, 38], ["x", -36 - LANE, -1, 4.6, 62]];
  LINES.forEach(([axis, c, dir, v, s0], i) => {
    const g = new T.Group();
    g.add(M.mesh(carGeo[0][0], M.glossy(COLORS[i % 6], 0.35)), M.mesh(carGeo[1][0], M.mat("#4d5b63", 0.2)));
    const top = M.mesh(rbox(1.2, 0.1, 1.02, 0.05), M.glossy(COLORS[i % 6], 0.35), -0.12, 1.41, 0);
    g.add(top);
    for (const a of [-0.8, 0.8]) for (const b of [-0.56, 0.56]) { const w = M.mesh(new T.CylinderGeometry(0.27, 0.27, 0.18, 16), M.mat("#2b2320", 0.7), a, 0.28, b); w.rotation.x = Math.PI / 2; g.add(w); }
    scene.add(g);
    cars.push({ g, axis, c, dir, v, s0 });
  });

  // The line still to ride, eaten up from behind
  const line = (() => {
    const pos = [], uv = [], idx = [];
    const n = 400;
    for (let i = 0; i <= n; i++) {
      const d = (i / n) * way.L;
      const p = way.pos(d), a = way.heading(d);
      const nx = Math.sin(a), nz = Math.cos(a);
      for (const s of [-1, 1]) { pos.push(p[0] + nx * s * 0.72, 0.05, p[1] + nz * s * 0.72); uv.push(d, s * 0.5 + 0.5); }
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new T.ShaderMaterial({
      transparent: true, side: T.DoubleSide,
      uniforms: { from: { value: 0 }, to: { value: 0 }, end: { value: way.L }, a: { value: 1 }, time: { value: 0 }, col: { value: new T.Color(BRAND.berry) } },
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform float from,to,a,time,end;uniform vec3 col;void main(){
        float y=abs(v.y-.5)*2.;float e=min(end,to);if(v.x<from||v.x>e)discard;
        float rim=smoothstep(.8,.86,y);float k=fract((v.x-time*2.)/3.4)*3.4;float c=abs(k-1.2+y*.55);
        float chev=(1.-smoothstep(.13,.18,c))*(1.-smoothstep(.5,.56,y));
        vec3 q=mix(col,vec3(1.),max(rim*.95,chev*.95));gl_FragColor=vec4(q,a);
        #include <colorspace_fragment>
      }`,
    });
    const o = new T.Mesh(g, m);
    o.userData.noFade = true;
    scene.add(o);
    return m.uniforms;
  })();

  const bike = moped(logo);
  bike.traverse((o) => (o.userData.noFade = true));
  scene.add(bike);
  bike.userData.door.rotation.z = 0;
  const box = cakeBox(logo);
  box.traverse((o) => (o.userData.noFade = true));
  box.userData.pose({});
  const BS = 0.34;
  const homeX = X0 + G * 3 + G / 2;
  const homeZ = -G * 3 + G / 2;
  const spot = [homeX + 0.35, 0.41, homeZ + 1.95];
  scene.add(box);
  const boxShade = M.contact(BS * 2.6, 0.32);
  boxShade.userData.noFade = true;
  boxShade.position.set(spot[0], spot[1] + 0.012, spot[2]);
  scene.add(boxShade);
  const fade = fadeable(scene);
  const v = new T.Vector3();
  const project = (a, b, c) => { v.set(a, b, c).project(cam); return [(v.x * 0.5 + 0.5) * 1920, (0.5 - v.y * 0.5) * 1080]; };

  // Shift any car that would meet the bike, or another car, on the way
  const carAt = (c, t) => { const q = c.s0 + c.dir * c.v * (t - 18); return c.axis === "x" ? [q, c.c] : [c.c, q]; };
  cars.forEach((c, i) => {
    const meets = () => {
      for (let t = 18; t < 26.6; t += 0.04) {
        const [a, b] = carAt(c, t);
        const [px, pz] = way.pos(dist(t));
        if (Math.hypot(a - px, b - pz) < 3.6) return true;
        for (let j = 0; j < i; j++) { const [d, e] = carAt(cars[j], t); if (Math.hypot(a - d, b - e) < 3.2) return true; }
      }
      return false;
    };
    for (let n = 0; n < 24 && meets(); n++) c.s0 -= c.dir * 3;
  });

  const world = (t, jit, lj, mini) => {
    const s = dist(t);
    const [px, pz] = way.pos(s);
    const a = way.heading(s);
    bike.position.set(px, 0, pz);
    const turn = way.heading(s + 1.2) - way.heading(s - 1.2);
    bike.rotation.set(-turn * 0.22, a, 0, "YXZ");
    bike.userData.roll(s);
    bike.position.y = Math.abs(Math.sin(t * 13)) * 0.025 * clamp((T1 - t) * 2);
    for (const c of cars) {
      const q = c.s0 + c.dir * c.v * (t - 18);
      c.g.position.set(c.axis === "x" ? q : c.c, 0, c.axis === "x" ? c.c : q);
      c.g.rotation.y = c.axis === "x" ? (c.dir > 0 ? 0 : Math.PI) : c.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    // Handing the box over
    const hop = seg(t, 25.62, 26.08, E.io2);
    box.visible = boxShade.visible = hop > 0;
    boxShade.material.opacity = 0.32 * hop ** 4;
    const land = t > 26.08 ? Math.sin(clamp((t - 26.08) / 0.24) * Math.PI) * 0.12 : 0;
    box.position.set(lerp(px - 1.2, spot[0], hop), lerp(1.4, spot[1], hop) + Math.sin(hop * Math.PI) * 2.4, lerp(pz, spot[2], hop));
    box.scale.set(BS * (1 + land), BS * (1 - land), BS * (1 + land)).multiplyScalar(lerp(0.35, 1, clamp(hop * 2)));
    box.rotation.set(0, (1 - hop) * 4, 0);

    const open = seg(t, 18.02, 19.5, E.in2);
    const close = seg(t, 26.32, 26.86, E.io2);
    fade.fadeAt.value.set(lerp(px, spot[0], close), 0, lerp(pz, spot[2], close));
    fade.fadeR.value = mini ? 1e4 : close > 0 ? lerp(56, 0, close) : lerp(3, 95, open);
    fade.fadeW.value = mini ? 1 : close > 0 ? lerp(24, 0.01, close ** 3) : lerp(3, 40, open);
    if (close >= 1) fade.fadeR.value = -1;
    bike.visible = close < 0.93;
    light.shadow.intensity = 1 - close;
    line.from.value = s + 1.2;
    line.to.value = mini ? 1e4 : lerp(0, way.L, seg(t, 18.35, 19.5, E.io2)) ;
    line.a.value = 1 - seg(t, 26.2, 26.45);
    line.time.value = t;
    return { s, px, pz, close };
  };

  const steps = ["Order placed", "Baking", "On the way", "Delivered"];
  const stepIcons = ["check", "chef-hat", "moped", "home"];
  function panel(x, t, s, off) {
    const enter = spring(t - 18.42, 1.15, 0.78);
    const X = lerp(-620, 56, enter) - off * 760, Yp = 44, W = 520, H = 992;
    if (X < -600) return;
    x.save();
    // Frosted glass
    x.save();
    x.shadowColor = "rgba(60,35,22,.2)";
    x.shadowBlur = 60;
    x.shadowOffsetY = 22;
    rr(x, X, Yp, W, H, 52, "rgba(255,255,255,.95)");
    x.restore();
    x.save();
    x.beginPath();
    x.roundRect(X, Yp, W, H, 52);
    x.clip();
    x.filter = "blur(26px)";
    x.drawImage(renderer.domElement, 0, 0, 1920, 1080);
    x.filter = "none";
    x.fillStyle = "rgba(255,251,248,.8)";
    x.fillRect(X, Yp, W, H);
    x.translate(X, Yp);
    const L = 44;
    x.save();
    x.translate(L + 104, 74);
    x.scale(0.192, 0.192);
    logo.flat(x);
    x.restore();
    rr(x, W - L - 104, 52, 104, 44, 22, "#fde9ee");
    x.globalAlpha = 0.55 + 0.45 * Math.sin(t * 7);
    rr(x, W - L - 86, 68, 12, 12, 6, BRAND.berry);
    x.globalAlpha = 1;
    label(x, "Live", W - L - 66, 82, { size: 22, weight: 600, color: BRAND.berry });

    const done = seg(t, 25.95, 26.2, E.io2);
    const f = clamp(1 - s / way.L);
    const mins = Math.max(0.6, f * 11.99);
    const n = Math.ceil(mins);
    // The minutes roll over like a counter
    const roll = seg(clamp((n - mins) / 0.22), 0, 1, E.out3);
    if (done < 1) {
      x.save();
      x.globalAlpha = 1 - done;
      x.translate(0, -done * 40);
      label(x, "Arriving in about", L, 168, { size: 27, weight: 400, color: BRAND.muted });
      x.beginPath(); x.rect(0, 180, W, 122); x.clip();
      const w = label(x, String(n), L, 284 + (1 - roll) * 100, { size: 124, weight: 700, display: true, track: -4, alpha: roll });
      if (roll < 1 && n < 12) label(x, String(n + 1), L, 284 - roll * 100, { size: 124, weight: 700, display: true, track: -4, alpha: 1 - roll });
      const w1 = n < 12 ? (() => { x.font = '700 124px "Inter Display"'; x.letterSpacing = "-4px"; const q = x.measureText(String(n + 1)).width; x.letterSpacing = "0px"; return q; })() : w;
      label(x, "min", L + lerp(w1, w, roll) + 14, 284, { size: 50, weight: 600, display: true });
      x.restore();
    }
    if (done > 0) headline(x, t, "Delivered", L, 262, { size: 82, start: 25.95, style: "rise", stagger: 0.02 });
    label(x, done > 0.5 ? "Left at your front porch" : f * 6.2 < 0.15 ? "Just around the corner" : `${(f * 6.2).toFixed(1)} km to go by road`, L, 334, { size: 26, weight: 400, color: BRAND.muted });

    // Steps
    const g = lerp(0.5, 1, clamp(s / way.L));
    const gx = (i) => L + 26 + i * ((W - L * 2 - 52) / 3);
    rr(x, gx(0), 401, gx(3) - gx(0), 7, 4, "#eaddd7");
    rr(x, gx(0), 401, (gx(3) - gx(0)) * lerp(0.62, 1, clamp(s / way.L)), 7, 4, BRAND.berry);
    steps.forEach((name, i) => {
      const on = i < 3 || done > 0.3;
      x.beginPath(); x.arc(gx(i), 404, 22, 0, 7); x.fillStyle = on ? BRAND.berry : "#fff"; x.fill();
      if (!on) { x.lineWidth = 3; x.strokeStyle = "#e0cfc8"; x.stroke(); }
      icon(x, stepIcons[i], gx(i), 404, 25, on ? "#fff" : "#b5a29a", 2);
      label(x, name, clamp(gx(i), L + 54, W - L - 42), 456, { size: 19, weight: i === (done > 0.3 ? 3 : 2) ? 600 : 400, align: "center", color: on ? BRAND.ink : BRAND.muted });
    });

    // Rider
    rr(x, 28, 492, W - 56, 132, 32, "rgba(255,255,255,.92)");
    avatar(x, face, 96, 558, 44, 0);
    label(x, "Paolo", 158, 550, { size: 31, weight: 700 });
    label(x, done > 0.5 ? "Enjoy your cake!" : f < 0.2 ? "is almost there" : "is on the way", 158, 586, { size: 24, weight: 400, color: BRAND.muted });
    for (const [n2, cx, bg, c] of [["phone", W - 146, "#f6ece9", BRAND.ink], ["message-chatbot", W - 78, BRAND.berry, "#fff"]]) {
      x.beginPath(); x.arc(cx, 558, 30, 0, 7); x.fillStyle = bg; x.fill();
      icon(x, n2, cx, 558, 29, c, 2);
    }
    // What happened so far; the list moves up as things happen
    const log = [["Baking finished", "Iced, topped and boxed", "2:41", 0], ["Out for delivery", "Left the shop in Guindulman", "2:48", 0], ["Almost there", "You are the next stop", "2:58", 23.4], ["Delivered", "Left at your front porch", "3:00", 25.95]];
    const shift = seg(t, 23.4, 23.75, E.io3) + seg(t, 25.95, 26.25, E.io3);
    x.save();
    x.beginPath(); x.rect(0, 640, W, 196); x.clip();
    log.forEach(([a, b, c, when], i) => {
      const y = 686 + (i - shift) * 92;
      const al = clamp(1 - Math.max(0, 660 - y) / 34) * (when ? seg(t, when, when + 0.3) : 1);
      if (al <= 0) return;
      x.save();
      x.globalAlpha = al;
      if (i < 3) { x.fillStyle = "#ead7d1"; x.fillRect(58, y + 4, 3, 74); }
      x.beginPath(); x.arc(59.5, y - 8, 9, 0, 7); x.fillStyle = BRAND.berry; x.fill();
      label(x, a, 92, y, { size: 26, weight: 600 });
      label(x, b, 92, y + 33, { size: 22, weight: 400, color: BRAND.muted });
      label(x, c, W - L, y, { size: 22, weight: 400, align: "right", color: BRAND.muted });
      x.restore();
    });
    x.restore();
    rr(x, 28, 852, W - 56, 112, 32, "rgba(255,255,255,.92)");
    x.drawImage(photos[24], 42, 858, 100, 100);
    label(x, "Ube Coconut Cake", 158, 902, { size: 26, weight: 600 });
    label(x, "1 item · ₱780", 158, 935, { size: 22, weight: 400, color: BRAND.muted });
    icon(x, "chevron-right", W - 66, 908, 28, "#b5a29a", 2);
    x.restore();
    x.restore();
  }

  function tools(x, t, off) {
    const p = spring(t - 18.6, 1.2, 0.75);
    const X = lerp(2040, 1816, p) + off * 300;
    x.save();
    x.shadowColor = "rgba(60,35,22,.18)";
    x.shadowBlur = 34;
    x.shadowOffsetY = 10;
    rr(x, X - 38, 48, 76, 152, 24, "#fff");
    x.beginPath(); x.arc(X, 250, 38, 0, 7); x.fillStyle = "#fff"; x.fill();
    x.shadowColor = "transparent";
    label(x, "3D", X, 98, { size: 27, weight: 700, align: "center" });
    icon(x, "fill-navigation", X, 158, 32, BRAND.berry, 2);
    x.translate(X, 250);
    x.rotate(0.75 + Math.sin(t * 0.9) * 0.12);
    x.beginPath(); x.moveTo(0, -24); x.lineTo(7, 0); x.lineTo(-7, 0); x.fillStyle = BRAND.berry; x.fill();
    x.beginPath(); x.moveTo(0, 24); x.lineTo(7, 0); x.lineTo(-7, 0); x.fillStyle = "#cdbeb7"; x.fill();
    x.restore();
  }

  return kit.town = {
    // The same town, seen from above for the live-tracking card
    mini(t, w, h) {
      const { px, pz } = world(t, [0, 0], [0, 0], true);
      const o = orbit(0.72, 0.86, 46);
      cam.aspect = w / h;
      cam.clearViewOffset();
      cam.position.set(px + o[0], o[1], pz + o[2]);
      cam.lookAt(px, 0.5, pz);
      cam.updateProjectionMatrix();
      light.userData.at(px, 0, pz);
      renderer.render(scene, cam);
      const p = project(px, 3.6, pz);
      cam.aspect = 1920 / 1080;
      return [p[0] / 1920, p[1] / 1080];
    },
    face,
    draw(x, t, jit, lj) {
      const { s, px, pz, close } = world(t, jit, lj);
      const k = seg(t, 18.05, 19.3, E.io2);
      const push = seg(t, 25.98, 26.95, E.io3);
      const S = 1.36;
      // From just behind the rider, up over the town, then down to the porch
      const start = [-10.6 / S, 8.3 / S, 14.2 / S];
      const phi = 0.72 + Math.sin((t - 19) * 0.55) * 0.1;
      const wide = orbit(phi, 0.8, lerp(50, 44, seg(t, 24.6, 25.8, E.ioS)));
      const end = orbit(HAND.phi, HAND.theta, HAND.D * BS);
      const off = [0, 1, 2].map((i) => lerp(lerp(start[i], wide[i], k), end[i], push));
      const mid = [0, 1, 2].map((i) => {
        const a = [px, lerp(1.7 / S, 0.6, k), pz][i];
        const lead = [(DEST[0] + 1 - px) * 0.6, 0, (homeZ + 3 - pz) * 0.6][i] * seg(t, 24.8, 26, E.ioS);
        return lerp(a + lead, [spot[0], spot[1] + 1 * BS, spot[2]][i], push);
      });
      cam.position.set(...mid.map((m, i) => m + off[i]));
      cam.lookAt(...mid);
      light.userData.at(mid[0] + 4 * k, 0, mid[2] - 5 * k, lj);
      light.shadow.camera.left = light.shadow.camera.bottom = -lerp(8, 34, k);
      light.shadow.camera.right = light.shadow.camera.top = lerp(8, 34, k);
      light.shadow.camera.updateProjectionMatrix();
      const q = size[0] / 1920;
      const sh = [lerp(-k * 170, -HAND.shift[0], push), lerp(k * -20, -HAND.shift[1], push)];
      cam.setViewOffset(...size, jit[0] + sh[0] * q, jit[1] + sh[1] * q, ...size);
      cam.updateMatrixWorld();
      renderer.clear();
      renderer.render(scene, cam);
      x.drawImage(renderer.domElement, 0, 0, 1920, 1080);
      const away = seg(t, 26.18, 26.62, E.in2);

      // The way home, kept inside the frame
      const hp = project(homeX, 4.9, homeZ - 0.5);
      const hs = spring(t - 19.3, 1.5, 0.55) * (1 - seg(t, 26.1, 26.3, E.in2));
      if (hs > 0.01) {
        const cx = clamp(hp[0], 700, 1690), cy = clamp(hp[1], 92, 980);
        x.save();
        x.translate(cx, cy);
        x.scale(hs, hs);
        x.shadowColor = "rgba(60,20,30,.35)";
        x.shadowBlur = 22;
        x.shadowOffsetY = 8;
        x.beginPath(); x.arc(0, 0, 44, 0, 7); x.fillStyle = "#fff"; x.fill();
        x.shadowColor = "transparent";
        x.beginPath(); x.arc(0, 0, 37, 0, 7); x.fillStyle = BRAND.berry; x.fill();
        icon(x, "home", 0, 0, 40, "#fff", 2.2);
        x.restore();
      }
      // Rider's pin
      const pin = spring(t - 18.85, 1.7, 0.5) * (1 - seg(t, 26.16, 26.36, E.in2));
      if (pin > 0.01) {
        const [cx, cy] = project(px + 0.1, 3.05, pz);
        x.save();
        x.translate(cx, cy);
        x.scale(pin, pin);
        const tag = spring(t - 19.25, 1.3, 0.7) * (1 - seg(t, 24.9, 25.1));
        x.shadowColor = "rgba(60,35,22,.28)";
        x.shadowBlur = 26;
        x.shadowOffsetY = 9;
        if (tag > 0.02) {
          x.save();
          x.globalAlpha = clamp(tag);
          rr(x, 40, -112, 232 * tag, 78, 24, "#fff");
          x.shadowColor = "transparent";
          x.beginPath(); x.rect(40, -112, 232 * tag, 78); x.clip();
          label(x, "Paolo", 94, -77, { size: 25, weight: 700 });
          label(x, `${Math.ceil(Math.max(0.01, 1 - s / way.L) * 11.99)} min away`, 94, -49, { size: 21, weight: 400, color: BRAND.muted });
          x.restore();
        }
        x.beginPath(); x.moveTo(-17, -22); x.lineTo(0, 2); x.lineTo(17, -22); x.fillStyle = "#fff"; x.fill();
        x.shadowColor = "transparent";
        avatar(x, face, 0, -74, 62, 7);
        x.restore();
      }
      panel(x, t, s, away);
      tools(x, t, away);
    },
  };
}
