// The cake box, the moped and its rider, and other things the scenes share
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BRAND, TAU, rng } from "./util.js";
import { glossy, mat, mesh } from "./models.js";
import { LOGO_H, LOGO_W } from "./logo.js";

export const PINK = "#f1bcc7";
export const rbox = (w, h, d, r = 0.05, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.99);

// Fades everything towards the page colour outside a circle, so a whole world
// can grow out of nothing or dissolve around one object
export function fadeable(root, bg = BRAND.bg) {
  const u = { fadeAt: { value: new T.Vector3() }, fadeR: { value: 1e4 }, fadeW: { value: 6 }, fadeBg: { value: new T.Color(bg) } };
  const seen = new Set();
  root.traverse((o) => {
    const m = o.material;
    if (!m || seen.has(m) || o.userData.noFade) return;
    seen.add(m);
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      before?.call(m, s, r);
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace("void main() {", "varying vec3 vFade;\nvoid main() {").replace("#include <project_vertex>", `#include <project_vertex>
        vec4 fp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fp = instanceMatrix * fp;
        #endif
        vFade = (modelMatrix * fp).xyz;`);
      s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec3 vFade;\nuniform vec3 fadeAt, fadeBg;\nuniform float fadeR, fadeW;\nvoid main() {").replace(/}\s*$/, `
        float fv = 1.0 - smoothstep(fadeR - fadeW, fadeR, length(vFade.xz - fadeAt.xz));
        if (fv < 0.004) discard;
        ${m.isShadowMaterial || m.transparent ? "gl_FragColor.a *= fv;" : "gl_FragColor.rgb = mix(sRGBTransferOETF(vec4(fadeBg, 1.0)).rgb, gl_FragColor.rgb, fv);"}
      }`);
    };
    m.customProgramCacheKey = () => `fade${m.isShadowMaterial || m.transparent ? 1 : 0}${before?.toString() ?? ""}`;
  });
  return u;
}

const canvasTex = (w, h, paint) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

// Prints the logo onto a flat surface
export function logoPlane(logo, w, { choc = BRAND.choc, gold = BRAND.gold, only, W = 768 } = {}) {
  const H = Math.round((W * LOGO_H) / LOGO_W);
  const tex = canvasTex(W, H, (x) => {
    x.translate(W / 2, H / 2);
    x.scale(W / LOGO_W, W / LOGO_W);
    if (only) x.translate(LOGO_W / 2 - 165, LOGO_H / 2 - 175);
    logo.flat(x, { choc, gold, only });
  });
  const m = new T.Mesh(new T.PlaneGeometry(w, (w * LOGO_H) / LOGO_W), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true;
  return m;
}

export const BOX = { w: 2.7, h: 1.95, d: 2.7 };

// A bakery box with four flaps and a ribbon. pose() sets how open it is.
export function cakeBox(logo, { flat = false } = {}) {
  const { w, h, d } = BOX;
  const g = new T.Group();
  const card = mat(PINK, 0.68);
  const inside = mat("#fbeee9", 0.8);
  const k = 0.045;
  const wall = (ww, hh) => {
    const p = new T.Group();
    p.add(mesh(new T.BoxGeometry(ww, hh, k), card));
    const i = mesh(new T.PlaneGeometry(ww - 0.02, hh - 0.02), inside, 0, 0, -k / 2 - 0.002);
    i.rotation.y = Math.PI;
    p.add(i);
    return p;
  };
  for (const [a, ww, dist] of [[0, w, d / 2], [Math.PI, w, d / 2], [Math.PI / 2, d, w / 2], [-Math.PI / 2, d, w / 2]]) {
    const p = wall(ww, h);
    p.position.set(Math.sin(a) * dist, h / 2, Math.cos(a) * dist);
    p.rotation.y = a;
    g.add(p);
  }
  g.add(mesh(new T.BoxGeometry(w, k, d), inside, 0, k / 2, 0));
  const front = logoPlane(logo, 1.55);
  front.position.set(0, h * 0.47, d / 2 + k / 2 + 0.004);
  g.add(front);
  for (const s of [-1, 1]) {
    const side = logoPlane(logo, 1.9, { only: [0, 8] });
    side.position.set(s * (w / 2 + k / 2 + 0.004), h * 0.47, 0);
    side.rotation.y = (s * Math.PI) / 2;
    g.add(side);
  }
  // Flaps turn on the top edges
  const flaps = [];
  for (const [a, ww, len, dist, y] of [[0, w, d / 2 - 0.01, d / 2, 0.012], [Math.PI, w, d / 2 - 0.01, d / 2, 0.012], [Math.PI / 2, d - 0.06, w * 0.36, w / 2, -0.035], [-Math.PI / 2, d - 0.06, w * 0.36, w / 2, -0.035]]) {
    const hinge = new T.Group();
    hinge.position.set(Math.sin(a) * dist, h + y, Math.cos(a) * dist);
    hinge.rotation.y = a;
    const turn = new T.Group();
    turn.add(mesh(new T.BoxGeometry(ww, k, len), card, 0, 0, -len / 2));
    const i = mesh(new T.PlaneGeometry(ww - 0.02, len - 0.02), inside, 0, -k / 2 - 0.002, -len / 2);
    i.rotation.x = Math.PI / 2;
    turn.add(i);
    hinge.add(turn);
    g.add(hinge);
    flaps.push(turn);
  }
  // Ribbon
  const satin = new T.MeshPhysicalMaterial({ color: BRAND.berry, roughness: 0.36, sheen: 0.6, sheenColor: new T.Color("#ff9db5"), side: T.DoubleSide });
  const rib = new T.Group();
  const rw = 0.27;
  const e = 0.03;
  const arms = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const reach = (i % 2 ? w : d) / 2 + k / 2 + e;
    const arm = new T.Group();
    arm.rotation.y = a;
    const top = new T.Group();
    top.add(mesh(rbox(rw, 0.022, reach, 0.01, 2), satin, 0, h + 0.055, reach / 2));
    const drop = new T.Group();
    drop.position.set(0, h + 0.05, reach);
    drop.add(mesh(rbox(rw, h + 0.05, 0.022, 0.01, 2), satin, 0, -(h + 0.05) / 2, 0));
    arm.add(top, drop);
    rib.add(arm);
    arms.push([top, drop]);
  }
  const bow = new T.Group();
  const strip = (pts, width) => {
    const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
    const n = 36;
    const pos = [];
    const idx = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPoint(i / n);
      const ww = width * (typeof pts.taper === "function" ? pts.taper(i / n) : 1);
      pos.push(p.x, p.y, p.z - ww / 2, p.x, p.y, p.z + ww / 2);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return mesh(geo, satin);
  };
  for (const s of [-1, 1]) {
    const loop = [[0, 0.04, 0], [s * 0.34, 0.42, 0.02], [s * 0.8, 0.48, 0], [s * 0.88, 0.2, 0], [s * 0.5, 0.05, 0], [0, 0.05, 0]];
    loop.taper = (t) => 0.55 + 0.9 * Math.sin(t * Math.PI);
    bow.add(strip(loop, 0.32));
    const tail = [[0, 0.06, 0], [s * 0.34, 0.09, 0.22], [s * 0.66, 0.04, 0.5], [s * 0.98, 0.05, 0.72]];
    bow.add(strip(tail, 0.3));
  }
  bow.add(mesh(rbox(0.26, 0.2, 0.3, 0.09), satin, 0, 0.1, 0));
  bow.position.y = h + 0.07;
  bow.rotation.y = 0.5;
  rib.add(bow);
  g.add(rib);

  // Many boxes share one merged shape when nothing has to move
  if (flat) g.traverse((o) => (o.receiveShadow = true));
  g.userData.pose = ({ open = [0, 0, 0, 0], pull = 0, bowAt }) => {
    flaps.forEach((f, i) => (f.rotation.x = open[i]));
    arms.forEach(([top, drop]) => {
      const a = Math.max(0.001, 1 - Math.min(1, pull * 1.7));
      const b = Math.max(0.001, 1 - Math.min(1, Math.max(0, pull * 1.7 - 0.7)));
      drop.scale.y = a;
      drop.visible = a > 0.002;
      top.scale.z = b;
      top.visible = b > 0.002;
    });
    if (bowAt) {
      bow.position.set(bowAt[0], h + 0.07 + bowAt[1], bowAt[2]);
      bow.rotation.set(bowAt[3] ?? 0, 0.5 + (bowAt[4] ?? 0), bowAt[5] ?? 0);
      bow.scale.setScalar(Math.max(0.001, bowAt[6] ?? 1));
    }
    rib.visible = (bowAt?.[6] ?? 1) > 0.002;
  };
  g.userData.bow = bow;
  return g;
}

// The rider. Faces +x.
export function riderModel() {
  const g = new T.Group();
  const skin = mat("#b9794f", 0.6);
  const jacket = mat(BRAND.berry, 0.6);
  const jeans = mat("#3c3f55", 0.8);
  const limb = (a, b, r, m) => {
    const A = new T.Vector3(...a), B = new T.Vector3(...b);
    const o = mesh(new T.CapsuleGeometry(r, A.distanceTo(B), 6, 14), m);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize());
    g.add(o);
  };
  limb([-0.05, 1.25, 0], [0.08, 1.95, 0], 0.32, jacket);
  for (const s of [-1, 1]) {
    limb([0.05, 1.15, s * 0.2], [0.72, 1.08, s * 0.24], 0.17, jeans);
    limb([0.72, 1.08, s * 0.24], [0.62, 0.5, s * 0.24], 0.14, jeans);
    g.add(mesh(rbox(0.42, 0.17, 0.22, 0.08), mat("#fff8f0", 0.6), 0.7, 0.42, s * 0.24));
    limb([0.1, 1.98, s * 0.34], [0.45, 1.6, s * 0.46], 0.115, jacket);
    limb([0.45, 1.6, s * 0.46], [0.92, 1.68, s * 0.42], 0.1, jacket);
    g.add(mesh(new T.SphereGeometry(0.12, 14, 10), skin, 0.99, 1.7, s * 0.42));
  }
  const head = new T.Group();
  head.position.set(0.16, 2.62, 0);
  head.add(mesh(new T.SphereGeometry(0.36, 32, 24), skin));
  const shell = mesh(new T.SphereGeometry(0.46, 32, 20, 0, TAU, 0, Math.PI * 0.56), glossy("#fff3e4", 0.3));
  shell.rotation.z = 0.2;
  head.add(shell);
  const band = mesh(new T.TorusGeometry(0.455, 0.035, 10, 40), mat(BRAND.berry, 0.5));
  band.rotation.x = Math.PI / 2;
  band.rotation.y = -0.2;
  band.position.y = -0.06;
  head.add(band);
  const peak = mesh(new T.SphereGeometry(0.36, 24, 8, 0, TAU, 0, Math.PI * 0.5), glossy(BRAND.berry, 0.35), 0.24, 0.02, 0);
  peak.scale.set(0.9, 0.16, 0.95);
  peak.rotation.z = -0.1;
  head.add(peak);
  for (const s of [-1, 1]) {
    const eye = mesh(new T.SphereGeometry(0.052, 12, 10), mat("#24130c", 0.25), 0.335, -0.09, s * 0.125);
    eye.scale.y = 1.3;
    head.add(eye);
    const brow = mesh(new T.CapsuleGeometry(0.018, 0.09, 4, 8), mat("#24130c", 0.6), 0.345, 0.0, s * 0.13);
    brow.rotation.x = Math.PI / 2;
    head.add(brow);
    head.add(mesh(new T.SphereGeometry(0.075, 12, 10), skin, 0, -0.1, s * 0.36));
  }
  const smile = mesh(new T.TorusGeometry(0.1, 0.018, 8, 20, Math.PI * 0.8), mat("#7a2f22", 0.5), 0.325, -0.18, 0);
  smile.rotation.set(0, Math.PI / 2, 0);
  smile.rotateZ(Math.PI + 0.31);
  head.add(smile);
  head.add(mesh(new T.SphereGeometry(0.05, 12, 10), mat("#aa6b43", 0.6), 0.37, -0.13, 0));
  limb([0.13, 2.15, 0], [0.15, 2.35, 0], 0.13, skin);
  g.add(head);
  g.userData.head = head;
  return g;
}

// Delivery moped, facing +x, with the shop's box on the back
export function moped(logo, { rider = true } = {}) {
  const g = new T.Group();
  const paint = glossy(BRAND.berry, 0.28);
  const cream = glossy("#fff1e0", 0.35);
  const dark = mat("#2a1d18", 0.6);
  const steel = mat("#cfc6c0", 0.28, { metalness: 0.8 });
  const wheels = [];
  for (const x of [-0.95, 1.42]) {
    const w = new T.Group();
    w.add(mesh(new T.TorusGeometry(0.38, 0.13, 14, 36), dark));
    const hub = mesh(new T.CylinderGeometry(0.29, 0.29, 0.13, 28), steel);
    hub.rotation.x = Math.PI / 2;
    w.add(hub);
    for (let i = 0; i < 3; i++) {
      const s = mesh(new T.BoxGeometry(0.5, 0.05, 0.15), mat("#8d827b", 0.4, { metalness: 0.6 }));
      s.rotation.z = (i / 3) * Math.PI;
      w.add(s);
    }
    w.position.set(x, 0.5, 0);
    g.add(w);
    wheels.push(w);
  }
  const add = (geo, m, x, y, z, rz = 0) => {
    const o = mesh(geo, m, x, y, z);
    o.rotation.z = rz;
    g.add(o);
    return o;
  };
  add(rbox(1.35, 0.52, 0.66, 0.24, 6), paint, -0.62, 0.86, 0, 0.1); // tail
  add(rbox(1.2, 0.16, 0.6, 0.07, 4), dark, 0.32, 0.42, 0); // footboard
  add(rbox(1.0, 0.1, 0.62, 0.05, 4), paint, 0.36, 0.35, 0);
  add(rbox(0.16, 1.05, 0.72, 0.08, 5), paint, 1.0, 0.94, 0, 0.26); // leg shield
  add(rbox(0.1, 0.72, 0.5, 0.05, 5), cream, 1.075, 1.0, 0, 0.26);
  add(rbox(0.72, 0.13, 0.32, 0.06, 5), paint, 1.42, 0.98, 0, -0.1); // mudguard
  add(rbox(1.15, 0.2, 0.5, 0.1, 5), dark, -0.18, 1.14, 0); // seat
  add(new T.CylinderGeometry(0.05, 0.05, 1.05, 12), steel, 1.12, 1.35, 0, 0.26);
  add(rbox(0.3, 0.3, 0.42, 0.13, 6), cream, 1.02, 1.62, 0);
  const lamp = add(new T.SphereGeometry(0.14, 20, 14), new T.MeshStandardMaterial({ color: "#fff6dc", emissive: "#ffe9b0", emissiveIntensity: 0.6, roughness: 0.2 }), 1.16, 1.63, 0);
  lamp.scale.x = 0.6;
  const bar = add(new T.CylinderGeometry(0.035, 0.035, 0.98, 12), steel, 0.99, 1.72, 0);
  bar.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const grip = add(new T.CylinderGeometry(0.05, 0.05, 0.2, 12), dark, 0.99, 1.72, s * 0.42);
    grip.rotation.x = Math.PI / 2;
    add(new T.CylinderGeometry(0.018, 0.018, 0.34, 8), steel, 0.98, 1.88, s * 0.36);
    const mirror = add(new T.CylinderGeometry(0.095, 0.095, 0.03, 20), dark, 0.97, 2.06, s * 0.38);
    mirror.rotation.z = Math.PI / 2;
  }
  add(rbox(0.06, 0.12, 0.4, 0.03), mat("#ff5a5a", 0.3, { emissive: "#c21b2f", emissiveIntensity: 0.4 }), -1.29, 0.86, 0);
  // Rack and delivery box, open at the back until the door shuts
  add(rbox(1.35, 0.07, 0.8, 0.03), steel, -1.12, 1.24, 0);
  const crate = new T.Group();
  crate.position.set(-1.28, 1.29, 0);
  const L = 1.5, HH = 1.36, D = 1.5, k = 0.07;
  const shell = mat(BRAND.dark, 0.5);
  const lining = mat("#7d5c4f", 0.8);
  crate.add(mesh(rbox(L, k, D, 0.03), shell, 0, k / 2, 0));
  crate.add(mesh(rbox(L, k, D, 0.03), shell, 0, HH - k / 2, 0));
  for (const s of [-1, 1]) {
    crate.add(mesh(rbox(L, HH, k, 0.03), shell, 0, HH / 2, (s * (D - k)) / 2));
    const p = logoPlane(logo, 1.24, { choc: BRAND.cream, W: 512 });
    p.position.set(0, HH * 0.52, s * (D / 2 + 0.006));
    if (s < 0) p.rotation.y = Math.PI;
    crate.add(p);
  }
  crate.add(mesh(rbox(k, HH, D, 0.03), lining, (L - k) / 2, HH / 2, 0));
  const door = new T.Group();
  door.position.set(-L / 2, HH, 0);
  door.add(mesh(rbox(k, HH, D, 0.03), shell, 0, -HH / 2, 0));
  const back = logoPlane(logo, 1.5, { choc: BRAND.cream, only: [0, 8], W: 512 });
  back.position.set(-k / 2 - 0.006, -HH / 2, 0);
  back.rotation.y = -Math.PI / 2;
  door.add(back);
  crate.add(door);
  g.add(crate);
  let who;
  if (rider) {
    who = riderModel();
    who.position.set(-0.1, 0.02, 0);
    g.add(who);
  }
  g.userData = { wheels, door, crate, rider: who, roll: (dist) => wheels.forEach((w) => (w.rotation.z = -dist / 0.51)) };
  return g;
}

export const merged = (parts, material) => mesh(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))), material);

export const at = (geo, x = 0, y = 0, z = 0, ry = 0) => geo.rotateY(ry).translate(x, y, z);

export { canvasTex, rng };
