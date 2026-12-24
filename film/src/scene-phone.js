// 3.1 – 13.6s  The phone, the treats that pour out of it, and the hero cake
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BRAND, E, TAU, clamp, keys, lerp, seg, spring } from "./util.js";
import * as M from "./models.js";
import { headline, label, rr } from "./text.js";
import { SH, SW, makeScreen } from "./screen.js";

export const PX = 108; // pixels per world unit at z = 0
export const flatCamera = (fov = 20) => {
  const c = new T.PerspectiveCamera(fov, 1920 / 1080, 1, 80);
  c.position.z = 5 / Math.tan((fov / 2) * (Math.PI / 180));
  return c;
};
export const wx = (px) => (px - 960) / PX;
export const wy = (py) => (540 - py) / PX;

const PH = 9;
const PW = (PH * SW) / SH;

const roundRect = (w, h, r) => {
  const s = new T.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0).lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2).lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI).lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};

function phoneModel(tex) {
  const g = new T.Group();
  const R = 0.62;
  const D = 0.42;
  const frame = new T.ExtrudeGeometry(roundRect(PW + 0.1, PH + 0.1, R + 0.05), { depth: D - 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 5, curveSegments: 20 });
  frame.translate(0, 0, -(D - 0.16) / 2);
  g.add(M.mesh(frame, M.mat("#c2aa9c", 0.3, { metalness: 0.9 })));
  const back = new T.Mesh(new T.ShapeGeometry(roundRect(PW + 0.02, PH + 0.02, R), 20), M.mat("#4a2f27", 0.42, { metalness: 0.25 }));
  back.rotation.y = Math.PI;
  back.position.z = -D / 2 - 0.004;
  g.add(back);
  const bezel = new T.Mesh(new T.ShapeGeometry(roundRect(PW + 0.12, PH + 0.12, R + 0.05), 20), M.mat("#070504", 0.16));
  bezel.position.z = D / 2 + 0.004;
  g.add(bezel);
  const sg = new T.ShapeGeometry(roundRect(PW - 0.12, PH - 0.12, R - 0.08), 20);
  const p = sg.attributes.position;
  const uv = sg.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (PW - 0.12) + 0.5, p.getY(i) / (PH - 0.12) + 0.5);
  const screen = new T.Mesh(sg, new T.MeshBasicMaterial({ map: tex }));
  screen.position.z = D / 2 + 0.01;
  g.add(screen);
  // Glass: only its reflections are visible
  const glass = new T.Mesh(sg, new T.MeshPhysicalMaterial({ color: 0, roughness: 0.08, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false, envMapIntensity: 1 }));
  glass.position.z = D / 2 + 0.014;
  g.add(glass);
  // Buttons and cameras
  const metal = M.mat("#c2aa9c", 0.3, { metalness: 0.9 });
  for (const [x, y, h] of [[1, 1.4, 0.95], [-1, 2.45, 0.35], [-1, 1.7, 0.6], [-1, 0.95, 0.6]]) {
    const b = M.mesh(new RoundedBoxGeometry(0.07, h, 0.13, 3, 0.03), metal, x * (PW / 2 + 0.135), y, 0);
    g.add(b);
  }
  const bump = new T.Group();
  bump.add(M.mesh(new RoundedBoxGeometry(1.75, 1.75, 0.16, 5, 0.08), M.mat("#4a2f27", 0.3, { metalness: 0.3 })));
  for (const [x, y] of [[0.4, 0.42], [0.4, -0.42], [-0.42, 0]]) {
    const lens = new T.Group();
    lens.add(M.mesh(new T.CylinderGeometry(0.37, 0.37, 0.16, 32), M.mat("#6d5a50", 0.25, { metalness: 0.9 })));
    lens.add(M.mesh(new T.CylinderGeometry(0.3, 0.3, 0.17, 32), M.glossy("#0b0a10", 0.1)));
    lens.add(M.mesh(new T.CylinderGeometry(0.13, 0.13, 0.175, 24), M.glossy("#1b2550", 0.05)));
    lens.rotation.x = -Math.PI / 2;
    lens.position.set(x, y, -0.1);
    bump.add(lens);
  }
  const flash = M.mesh(new T.CylinderGeometry(0.11, 0.11, 0.05, 20), M.mat("#fff3df", 0.3), -0.45, 0.6, -0.08);
  flash.rotation.x = Math.PI / 2;
  bump.add(flash);
  bump.position.set(PW / 2 - 1.1, PH / 2 - 1.12, -D / 2 - 0.04);
  g.add(bump);
  g.traverse((o) => (o.castShadow = false));
  g.userData.glass = glass;
  return g;
}

// Where each treat floats, in frame pixels, with its size
const CLOUD = [
  [() => M.strawberryCake(), 1050, 455, 0.62], [() => M.cupcakes.ube(), 1285, 408, 0.66],
  [() => M.eggTart(), 1535, 432, 0.62], [() => M.cupcakes.redVelvet(), 1785, 440, 0.66],
  [() => M.cupcakes.sprinkle(), 1105, 820, 0.66], [() => M.mangoCake(), 1745, 712, 0.6],
  [() => M.mangoTart(), 1520, 935, 0.6], [() => M.cupcakes.matcha(), 1800, 975, 0.58],
];
const HERO = [1400, 700];
const TILT = 0.42;

export function makePhoneScene({ renderer, env, envDark, logo, photos, storefront, size }) {
  const scene = new T.Scene();
  const light = M.rig(scene, { env, size: 7.5, map: 1024, dir: [-4, 9, 10], intensity: 1.75, soft: 0.8 });
  const cam = flatCamera();
  const sc = document.createElement("canvas");
  const K = 1.75;
  sc.width = SW * K;
  sc.height = SH * K;
  const sx = sc.getContext("2d");
  const tex = new T.CanvasTexture(sc);
  tex.colorSpace = T.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = T.LinearFilter;
  const drawScreen = makeScreen({ logo, photos, storefront });
  const phone = phoneModel(tex);
  // Metal and glass reflect the lamps, not the bright room
  phone.traverse((o) => { if (o.material?.isMeshStandardMaterial) { o.material.envMap = envDark; o.material.envMapIntensity = 1.5; } });
  scene.add(phone);

  const cloud = CLOUD.map(([make, x, y, s], i) => {
    const g = new T.Group();
    const m = make();
    m.position.y = -0.7;
    const c = M.contact(1.5, 0.26);
    c.position.y = -1.35;
    g.add(m, c);
    scene.add(g);
    return { g, m, c, x, y, s, i };
  });
  const hero = new T.Group();
  const fudge = M.fudgeCake();
  const ube = M.ubeCake();
  const mid = -M.CAKE_H / 2 - 0.08;
  fudge.position.y = ube.position.y = mid;
  const shade = M.contact(1.6, 0.3);
  hero.add(fudge, ube, shade);
  scene.add(hero);
  // The new flavour sweeps across the old one
  const planeA = new T.Plane();
  const planeB = new T.Plane();
  const clip = (g, plane) => g.traverse((o) => { if (o.material) { o.material.clippingPlanes = [plane]; } });
  clip(fudge, planeA);
  clip(ube, planeB);

  // The same cake for the product photo on the phone
  const hc = document.createElement("canvas");
  hc.width = hc.height = 460;
  const hx = hc.getContext("2d");
  const heroCam = new T.PerspectiveCamera(20, 1, 1, 60);

  return {
    draw(x, t, jit, lj) {
      const whip = seg(t, 13.12, 13.56, E.in3) * 26; // everything is whisked away to the left
      // --- hero cake
      const grow = spring(t - 8.08, 1.15, 0.72);
      const into = seg(t, 11.72, 12.16, E.io3);
      const land = spring(t - 11.98, 1.25, 0.8);
      const spin = keys(t, [[4.4, 0], [8.1, 0.9, E.lin], [9.0, 1.45, E.lin], [9.9, 2.9, E.ioS], [11.7, 5.2, E.lin], [13.6, 7, E.lin]]);
      const tilt = keys(t, [[8.5, TILT], [9.25, 0.95, E.io2], [9.95, 0.22, E.io2], [10.7, 0.5, E.io2], [11.7, 0.42]]);
      const wipe = keys(t, [[9.9, -1.5], [10.36, 1.5, E.io2]]);
      const heroMeshes = (vis) => { fudge.visible = vis && wipe < 1.45; ube.visible = vis && wipe > -1.45; };
      fudge.rotation.y = ube.rotation.y = spin;

      // --- the phone's screen
      if (t > 8.7 && t < 13.6) {
        for (const c of cloud) c.g.visible = false;
        phone.visible = false;
        heroMeshes(true);
        shade.visible = true;
        shade.position.y = mid - 0.02;
        hero.position.set(0, 0, 0);
        hero.scale.setScalar(1);
        hero.rotation.set(tilt, 0, 0);
        planeA.setComponents(0.94, 0.34, 0, -wipe);
        planeB.setComponents(-0.94, -0.34, 0, wipe);
        heroCam.position.set(0, 0.05, 9);
        light.userData.at(0, 0, 0, lj);
        const w = 460;
        renderer.setViewport(0, 0, w, w);
        renderer.setScissor(0, 0, w, w);
        renderer.setScissorTest(true);
        renderer.clear();
        renderer.render(scene, heroCam);
        hx.clearRect(0, 0, w, w);
        hx.drawImage(renderer.domElement, 0, size[1] - w, w, w, 0, 0, w, w);
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, ...size);
      }
      sx.setTransform(K, 0, 0, K, 0, 0);
      drawScreen(sx, t, hc);
      tex.needsUpdate = true;

      // --- phone pose
      phone.visible = true;
      const turn = keys(t, [[3.14, 0], [4.3, TAU, (k) => E.io2(k) * 0.72 + E.io3(k) * 0.28]]);
      const settle = 0.2 * Math.exp(-Math.max(0, t - 4.3) * 1.1);
      const go = seg(t, 3.5, 4.36, E.io3);
      const s = lerp(0.72, 0.985, seg(t, 3.2, 4.35, E.io3));
      phone.scale.setScalar(s);
      phone.position.set(lerp(0, wx(488), go) - whip, Math.sin(t * 1.3) * 0.04 * go, 0);
      phone.rotation.set(Math.sin(t * 0.9) * 0.025 * go, turn + (t > 4.3 ? -settle * Math.sin((t - 4.3) * 3) : 0) + 0.13 * go * Math.cos((t - 4.3) * 0.55), -0.11 * Math.sin(clamp((t - 3.14) / 1.23) * Math.PI));
      phone.userData.glass.material.envMapIntensity = 0.1 + 0.9 * Math.sin(clamp((t - 3.1) / 1.4) * Math.PI);

      // --- the cloud of treats
      for (const c of cloud) {
        const at = 4.42 + c.i * 0.045;
        const out = spring(t - at, 1.05, 0.66);
        const leave = seg(t, 8.04 + c.i * 0.015, 8.42 + c.i * 0.015, E.in2);
        c.g.visible = t > at && leave < 1;
        if (!c.g.visible) continue;
        const bob = Math.sin(t * 1.5 + c.i * 1.9) * 0.07;
        const dx = wx(c.x) - wx(HERO[0]);
        const dy = wy(c.y) - wy(HERO[1]);
        c.g.position.set(lerp(wx(700), wx(c.x), out) + dx * leave * 0.55, lerp(wy(480 + c.i * 30), wy(c.y), out) + bob + dy * leave * 0.55, -1);
        c.g.scale.setScalar(Math.max(0.001, c.s * 1.04 * lerp(0.12, 1, clamp(out, 0, 1.2)) * (1 - leave)));
        c.g.rotation.set(TILT + (1 - Math.min(1, out)) * 1.2, 0, Math.sin(t * 1.1 + c.i) * 0.04 + (1 - Math.min(1, out)) * (c.i % 2 ? 1.4 : -1.4) + leave * 1.5);
        c.m.rotation.y = c.i + t * 0.55 + leave * 3;
        c.c.material.opacity = 0.26 * clamp(out) - bob * 0.6;
      }

      // --- hero in the frame
      const first = spring(t - 4.6, 1.05, 0.66);
      heroMeshes(t > 4.6);
      hero.visible = t > 4.6;
      const big = lerp(0.74, 2.62, grow) * lerp(0.12, 1, clamp(first, 0, 1.2));
      // It lands in the order card on the phone and rides up with the sheet
      const cardY = lerp(SH + 10, 330, land) + 234;
      const cx = phone.position.x + ((84 - SW / 2) / SW) * PW * s;
      const cy = phone.position.y - ((cardY - SH / 2) / SH) * PH * s;
      const hx0 = lerp(wx(700), wx(HERO[0]), first);
      const hy0 = lerp(wy(600), lerp(wy(HERO[1]), wy(680), clamp(grow)), first);
      const arc = Math.sin(into * Math.PI);
      hero.position.set(lerp(hx0, cx, into) - (into < 1 ? whip : 0), lerp(hy0 + Math.sin(t * 1.4) * 0.05, cy, into) + arc * 1.1, lerp(-0.4, 0.75, into));
      hero.scale.setScalar(Math.max(0.001, lerp(big, 0.4, into) * (1 + arc * 0.08)));
      hero.rotation.set(lerp(tilt, 0.42, into), 0, arc * 0.5);
      shade.position.y = mid - lerp(0.62, 0.3, clamp(grow)) * (1 - into) - 0.02;
      shade.material.opacity = 0.3 * clamp(first) * (1 - arc);
      const r = hero.scale.x;
      planeA.setComponents(0.94, 0.34, 0, -wipe * r - 0.94 * hero.position.x - 0.34 * hero.position.y);
      planeB.copy(planeA).negate();
      light.userData.at(1.5, 0, 0, lj);
      cam.setViewOffset(...size, jit[0], jit[1], ...size);
      renderer.clear();
      renderer.render(scene, cam);
      x.globalAlpha = seg(t, 3.0, 3.13); // the slab takes on its metal edge
      x.drawImage(renderer.domElement, 0, 0, 1920, 1080);
      x.globalAlpha = 1;

      // --- headlines
      x.save();
      x.translate(-whip * PX, 0);
      headline(x, t, "Find your treat.", 958, 196, { size: 118, start: 4.72, end: 5.98, style: "wave", stagger: 0.022 });
      headline(x, t, "Just ask Sugar.", 958, 196, { size: 118, start: 6.3, end: 7.96, style: "type", stagger: 0.062, caret: BRAND.berry });
      headline(x, t, "Every angle.", 958, 176, { size: 112, start: 8.86, end: 9.74, style: "blur", exit: "blur", stagger: 0.012 });
      headline(x, t, "Every flavor.", 958, 176, { size: 112, start: 9.94, end: 10.86, style: "drop", exit: "rise", stagger: 0.024 });
      // "One tap." moves down and grows as the cards arrive
      const m = seg(t, 11.9, 12.4, E.io3);
      headline(x, t, "One tap.", 958, lerp(176, 340, m), { size: lerp(112, 136, m), start: 11.0, style: "squash", stagger: 0.05 });
      const cards = [
        { at: 12.12, title: "Order confirmed", a: "Ube Coconut Cake, 1 item.", b: "Paying cash on delivery." },
        { at: 12.72, title: "Now baking", a: "Your cake is in the oven.", b: "You can follow it all the way." },
      ];
      cards.forEach((c, i) => {
        const p = spring(t - c.at, 1.35, 0.68);
        if (p <= 0) return;
        const push = i === 0 ? spring(t - 12.7, 1.35, 0.72) : 0;
        const y = 470 + push * 184 + (1 - p) * 60;
        x.save();
        x.globalAlpha = clamp((t - c.at) / 0.16);
        x.translate(958 + 365, y + 80);
        const k = lerp(0.86, 1, p) * (i === 0 ? 1 - push * 0.03 : 1);
        x.scale(k, k);
        x.shadowColor = "rgba(70,40,25,.16)";
        x.shadowBlur = 46;
        x.shadowOffsetY = 18;
        rr(x, -365, -80, 730, 160, 38, "#ffffff");
        x.shadowColor = "transparent";
        rr(x, -335, -50, 100, 100, 24, BRAND.cream);
        x.save();
        x.translate(-285, 0);
        x.scale(0.25, 0.25);
        x.translate(1087 / 2 - 140, 347 / 2 - 175);
        logo.flat(x, { only: [0, 8] });
        x.restore();
        label(x, c.title, -207, -19, { size: 31, weight: 700 });
        label(x, "now", 335, -21, { size: 22, weight: 400, align: "right", color: "#a3948d" });
        label(x, c.a, -207, 17, { size: 26, weight: 400, color: "#5e4d46" });
        label(x, c.b, -207, 51, { size: 26, weight: 400, color: "#5e4d46" });
        x.restore();
      });
      x.restore();
    },
  };
}
