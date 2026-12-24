// 26.95 – 34.05s  The box jumps, opens, and the cake rises out of it
import * as T from "three";
import { BRAND, E, TAU, clamp, keys, lerp, rng, seg, spring } from "./util.js";
import * as M from "./models.js";
import { BOX, cakeBox, canvasTex } from "./props.js";
import { headline, label } from "./text.js";
import { icon } from "./icons.js";
import { HAND, orbit } from "./layout.js";

const PPU = 1080 / (2 * Math.tan((12.5 * Math.PI) / 180)); // pixels per unit at distance 1
const WEDGE = [TAU / 16, TAU / 16 + TAU / 4]; // the slice, cut between the swirls

const crumb = () => canvasTex(512, 600, (x, w, h) => {
  const r = rng(5);
  x.fillStyle = "#7c4fa6";
  x.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    x.fillStyle = ["#6d4196", "#8b5eb5", "#75479f", "#9870c0", "#643a8b"][Math.floor(r() * 5)];
    x.globalAlpha = 0.55;
    x.beginPath();
    x.ellipse(r() * w, r() * h, 2 + r() * 5, 1.5 + r() * 3.5, r() * 3, 0, 7);
    x.fill();
  }
  x.globalAlpha = 1;
  const band = (y, t, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.moveTo(0, y);
    for (let i = 0; i <= 32; i++) x.lineTo((i / 32) * w, y + Math.sin(i * 1.7 + y) * 2.5);
    for (let i = 32; i >= 0; i--) x.lineTo((i / 32) * w, y + t + Math.sin(i * 1.3 + y) * 2.5);
    x.fill();
  };
  band(168, 34, "#eadcf7");
  band(352, 34, "#eadcf7");
  x.fillStyle = "#c6aee3";
  x.fillRect(0, 0, w, 34); // top icing
  x.fillRect(w - 28, 0, 28, h); // side icing
});

export function makeBox(kit) {
  if (kit.box) return kit.box;
  const { renderer, env, logo, size } = kit;
  const scene = new T.Scene();
  const light = M.rig(scene, { env, size: 5, map: 2048, dir: [-5, 9, 5.5], intensity: 1.95, soft: 0.8 });
  light.shadow.camera.far = 40;
  const cam = new T.PerspectiveCamera(25, 1920 / 1080, 0.5, 90);
  const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: 0.15, color: "#3a1d12" }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const box = cakeBox(logo);
  scene.add(box);
  const shade = M.contact(BOX.w * 0.98, 0.32);
  shade.position.y = 0.006;
  scene.add(shade);

  // Crumpled tissue in the box
  const tg = new T.PlaneGeometry(BOX.w - 0.12, BOX.d - 0.12, 26, 26).toNonIndexed();
  {
    const p = tg.attributes.position;
    const h = new Map();
    const r = rng(8);
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)}`;
      const edge = Math.max(Math.abs(p.getX(i)), Math.abs(p.getY(i))) / (BOX.w / 2);
      if (!h.has(k)) h.set(k, r() * 0.2 + 0.42 * edge ** 4);
      p.setZ(i, h.get(k));
    }
    tg.computeVertexNormals();
  }
  const tissue = M.mesh(tg, M.mat("#fff4ea", 0.85, { flatShading: true, side: T.DoubleSide }), 0, 0.12, 0);
  tissue.rotation.x = -Math.PI / 2;
  scene.add(tissue);

  // The cake, whole and as cake + slice
  const makeCake = (planes, both) => {
    const g = new T.Group();
    const c = M.ubeCake();
    const seen = new Map();
    c.traverse((o) => {
      if (!o.material) return;
      if (!seen.has(o.material)) {
        const m = o.material.clone();
        m.clippingPlanes = planes;
        m.clipIntersection = both;
        m.clipShadows = true;
        seen.set(o.material, m);
      }
      o.material = seen.get(o.material);
    });
    g.add(c);
    scene.add(g);
    return g;
  };
  const world = () => [new T.Plane(), new T.Plane()];
  const pMain = world();
  const pSlice = world();
  const main = makeCake(pMain, true);
  const slice = makeCake(pSlice, false);
  const faceMat = M.mat("#ffffff", 0.9, { map: crumb(), side: T.DoubleSide });
  const cuts = [];
  for (const g of [main, slice])
    for (const a of WEDGE) {
      const f = M.mesh(new T.PlaneGeometry(0.985, M.CAKE_H).translate(0.4925, M.CAKE_H / 2, 0), faceMat);
      f.rotation.y = -a;
      // A hair apart, so the two faces never fight for the same pixels
      const n = (a === WEDGE[0] ? -1 : 1) * (g === main ? 1 : -1) * 0.002;
      f.position.set(-Math.sin(a) * n, 0, Math.cos(a) * n);
      g.add(f);
      cuts.push(f);
    }
  const board = M.mesh(new T.CylinderGeometry(1.14, 1.14, 0.045, 64), M.mat("#dcb467", 0.35, { metalness: 0.4 }), 0, -0.022, 0);
  main.add(board);
  // Local planes; the wedge is where both distances are negative
  const cutLocal = [
    new T.Plane(new T.Vector3(Math.sin(WEDGE[0]), 0, -Math.cos(WEDGE[0])), 0),
    new T.Plane(new T.Vector3(-Math.sin(WEDGE[1]), 0, Math.cos(WEDGE[1])), 0),
  ];

  const place = ({ y = 0, spin = 0, scale = 1, cut = 0 }) => {
    main.position.set(0, y, 0);
    main.rotation.set(0, spin, 0);
    main.scale.setScalar(scale);
    const mid = (WEDGE[0] + WEDGE[1]) / 2 - spin;
    slice.visible = cut > 0.0005;
    const d = cut * 1.02 * scale;
    slice.position.set(Math.cos(mid) * d + Math.sin(mid) * -cut * 0.35, y + Math.sin(clamp(cut) * Math.PI) * 0.12, Math.sin(mid) * d + Math.cos(mid) * cut * 0.35);
    slice.rotation.set(0, spin - cut * 0.55, 0);
    slice.scale.setScalar(scale);
    main.updateMatrixWorld();
    slice.updateMatrixWorld();
    cuts.forEach((c) => (c.visible = cut > 0.0005));
    for (let i = 0; i < 2; i++) {
      pMain[i].copy(cutLocal[i]).applyMatrix4(main.matrixWorld);
      if (cut <= 0.0005) pMain[i].constant = 1e4;
      pSlice[i].copy(cutLocal[i]).negate().applyMatrix4(slice.matrixWorld);
    }
  };

  const shoot = (x, { at, phi, theta, ppu, shift, jit = [0, 0], lj = [0, 0], shadows = 1 }) => {
    const o = orbit(phi, theta, PPU / ppu);
    cam.position.set(at[0] + o[0], at[1] + o[1], at[2] + o[2]);
    cam.lookAt(...at);
    light.userData.at(0, at[1] > 2.5 ? at[1] : 0, 0, lj);
    light.shadow.intensity = shadows;
    const q = size[0] / 1920;
    cam.setViewOffset(...size, jit[0] - shift[0] * q, jit[1] - shift[1] * q, ...size);
    renderer.clear();
    renderer.render(scene, cam);
    x.drawImage(renderer.domElement, 0, 0, 1920, 1080);
  };

  const UP = 4.6; // how high the cake floats
  const spinAt = (t) => keys(t, [[29, 0.2], [30.35, 0.35, E.lin], [31.4, 0.35 + TAU * 0.86, E.io2], [32.3, WEDGE[0] + TAU + 0.02, E.out2], [33.8, WEDGE[0] + TAU + 0.16, E.lin], [34.5, WEDGE[0] + TAU + 1.5, E.io2], [39.5, WEDGE[0] + TAU + 5.2, E.lin]]);

  return kit.box = {
    // Just the cake, wherever the bento card needs it
    cake(x, t, { cx, cy, ppu, theta }, jit, lj) {
      box.visible = tissue.visible = shade.visible = floor.visible = false;
      place({ y: UP, spin: spinAt(t), cut: 0 });
      shoot(x, { at: [0, UP + 0.68, 0], phi: 0.45, theta, ppu, shift: [cx - 960, cy - 540], jit, lj });
    },
    draw(x, t, jit, lj) {
            const lift = seg(t, 30.42, 31.12, E.io3); // camera follows the cake up
      const jump = clamp((t - 27.86) / 0.66);
      const air = 4 * jump * (1 - jump);
      const squash = keys(t, [[27.7, 0], [27.84, 0.1, E.io2], [27.95, -0.06, E.io2], [28.5, 0], [28.57, 0.09, E.out2], [28.72, -0.03, E.io2], [28.84, 0, E.io2]]);
      box.visible = tissue.visible = shade.visible = floor.visible = lift < 1;
      box.position.y = air * 0.8;
      box.rotation.set(Math.sin(jump * Math.PI) * 0.34, E.io2(jump) * TAU, Math.sin(jump * TAU) * -0.16);
      box.scale.set(1 + squash * 0.7, 1 - squash, 1 + squash * 0.7);
      const pull = seg(t, 28.92, 29.34, E.io2);
      const fly = seg(t, 29.02, 29.72, E.io2);
      const swing = (at, to) => spring(t - at, 1.5, 0.55) * to;
      box.userData.pose({
        pull,
        bowAt: [-fly * 3.4, Math.sin(clamp((t - 28.86) / 0.3) * Math.PI) * 0.12 + fly * 3.2, fly * 0.4, fly * 1.4, fly * 4.2, fly * 2.6, t > 29.7 ? 0 : 1 - fly ** 4 * 0.4],
        open: [swing(29.34, 3.75), swing(29.4, 3.6), swing(29.54, 3.95), swing(29.6, 3.95)],
      });
      const inside = t > 28.9;
      tissue.visible &&= inside;
      shade.material.opacity = 0.32 * (1 - air * 0.75);
      shade.scale.setScalar(1 + air * 0.25);
      floor.material.opacity = 0.15 * (1 - seg(t, 30.4, 30.75));

      // the cake
      const rise = keys(t, [[30.28, 0], [31.02, 1, E.io3]]);
      const wobble = Math.sin((t - 31) * 2) * 0.03 * seg(t, 31, 31.6);
      const cut = keys(t, [[32.42, 0], [33.02, 1, E.back], [33.55, 1], [33.92, 0, E.io3]]);
      main.visible = inside;
      place({ y: lerp(0.2, UP, rise) + wobble, spin: spinAt(t), cut });
      if (!inside) slice.visible = false;

      const close = seg(t, 32.0, 32.6, E.io3);
      const ppu = keys(t, [[26.95, PPU / HAND.D], [27.72, 214, E.io2], [28.9, 220, E.lin], [29.7, 208, E.io2], [30.3, 214, E.lin], [31.1, 236, E.io2], [32.0, 244, E.lin], [32.6, 300, E.io3], [33.6, 310, E.lin], [34.05, 300, E.io2]]);
      shoot(x, {
        at: [0, lerp(1, UP + 0.68, lift), 0],
        phi: lerp(HAND.phi, 0.45, seg(t, 27.6, 30, E.ioS)),
        theta: keys(t, [[26.95, HAND.theta], [28.9, 0.42, E.ioS], [29.7, 0.82, E.io2], [30.4, 0.78], [31.2, 0.42, E.io2], [32.0, 0.4, E.lin], [32.6, 0.5, E.io2], [34.05, 0.46, E.lin]]),
        ppu,
        shift: [keys(t, [[26.95, HAND.shift[0]], [27.72, 390, E.io2], [32.0, 415, E.lin], [32.6, 250, E.io3], [34.05, 250]]), keys(t, [[26.95, HAND.shift[1]], [27.72, 60, E.io2], [29.7, 70, E.io2], [31.1, 10, E.io2], [32.6, 30, E.io3]])],
        jit, lj, shadows: seg(t, 26.95, 27.4),
      });

      headline(x, t, "It’s here.", 118, 585, { size: 138, start: 27.72, end: 28.92, style: "drop", exit: "left", stagger: 0.026 });
      headline(x, t, "Open it.", 118, 585, { size: 138, start: 29.4, end: 30.36, style: "squash", exit: "rise", stagger: 0.03 });
      headline(x, t, "Ube Coconut", 118, 510, { size: 132, start: 30.86, end: 31.96, style: "rise", stagger: 0.02 });
      headline(x, t, "Cake", 118, 652, { size: 132, start: 31.06, end: 32.0, style: "rise", stagger: 0.03 });
      const facts = [["cake", "Purple ube chiffon"], ["sparkles", "Ube halaya swirls"], ["leaf", "Toasted coconut"]];
      facts.forEach(([ic, text], i) => {
        const at = 32.34 + i * 0.16;
        const p = spring(t - at, 1.4, 0.66);
        const q = seg(t, 33.62 + i * 0.05, 33.86 + i * 0.05, E.in2);
        if (p <= 0 || q >= 1) return;
        const y = 420 + i * 132;
        x.save();
        x.globalAlpha = clamp((t - at) / 0.15) * (1 - q);
        x.translate(118 + (1 - p) * 46 - q * 90, y);
        x.save();
        x.translate(38, 0);
        x.scale(clamp(p, 0.01, 1.2), clamp(p, 0.01, 1.2));
        x.beginPath(); x.arc(0, 0, 40, 0, 7); x.fillStyle = "#eee4f7"; x.fill();
        icon(x, ic, 0, 0, 42, "#6a3d98", 2, clamp((t - at) / 0.5));
        x.restore();
        label(x, text, 108, 17, { size: 50, weight: 600, display: true, track: -1 });
        x.restore();
      });
    },
  };
}
