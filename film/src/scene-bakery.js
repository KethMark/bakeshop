// 13.2 – 18.1s  Cakes ride the line: iced, topped, boxed and out of the door
import * as T from "three";
import { BRAND, E, TAU, clamp, keys, lerp, mix, rng, seg, spring } from "./util.js";
import * as M from "./models.js";
import { BOX, at, cakeBox, fadeable, merged, moped, rbox } from "./props.js";
import { headline, label, rr } from "./text.js";
import { icon } from "./icons.js";

const Y = 1.98; // height of the belt
const END = 12.2;
const SPEED = 1.75;
const GAP = 3.15;
const STOPS = [0, 4.4, 8.8]; // icing, topping, boxing
const HERO_T = 16.28; // when the first box reaches the end
const K = 0.74; // cakes on the belt
const BK = 0.52; // boxes on the belt

const clipTo = (g, planes) => {
  const seen = new Map();
  g.traverse((o) => {
    if (!o.material) return;
    if (!seen.has(o.material)) {
      const m = o.material.clone();
      m.clippingPlanes = planes;
      seen.set(o.material, m);
    }
    o.material = seen.get(o.material);
  });
  return g;
};

function sponge() {
  const g = new T.Group();
  const geo = M.rev((a, v) => {
    const h = M.CAKE_H * 0.94;
    if (v < 0.05) return [(v / 0.05) * 0.94, 0];
    if (v > 0.9) return [Math.max(0.0001, 0.94 * (1 - (v - 0.9) / 0.1)), h];
    const s = (v - 0.05) / 0.85;
    const layer = (s * 3) % 1;
    return [0.95 - (layer > 0.8 ? 0.035 : 0) + 0.012 * Math.sin(a * 9 + s * 20), s * h];
  }, 72, 48, (a, v) => {
    const layer = (((v - 0.05) / 0.85) * 3) % 1;
    return v > 0.05 && v < 0.9 && layer > 0.78 ? "#f3e6fb" : new T.Color("#8d62b4").lerp(new T.Color("#a57cc9"), 0.5 + 0.5 * Math.sin(a * 23 + v * 80));
  });
  g.add(M.mesh(geo, M.mat("#ffffff", 0.85, { vertexColors: true })));
  return g;
}

export function makeBakery({ renderer, env, logo, size }) {
  const scene = new T.Scene();
  const light = M.rig(scene, { env, size: 13, map: 2048, dir: [-4.5, 13, 7], intensity: 1.9, soft: 1 });
  const cam = new T.PerspectiveCamera(25, 1920 / 1080, 1, 120);
  const floor = new T.Mesh(new T.PlaneGeometry(200, 80), new T.ShadowMaterial({ opacity: 0.17, color: "#3a1d12" }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // --- the line
  const steel = M.mat("#e9e3de", 0.35, { metalness: 0.35 });
  const dark = M.mat("#4a3830", 0.75);
  const X0 = -34;
  const len = END - X0;
  const frame = (z, y, x1) => {
    const L = x1 - X0;
    const mid = (x1 + X0) / 2;
    const g = new T.Group();
    g.add(M.mesh(new T.BoxGeometry(L, 0.12, 1.66), dark, mid, y - 0.08, z));
    for (const s of [-1, 1]) {
      g.add(M.mesh(rbox(L, 0.3, 0.14, 0.06), steel, mid, y - 0.13, z + s * 0.92));
      g.add(M.mesh(new T.BoxGeometry(L, 0.045, 0.02), M.mat(BRAND.berry, 0.5), mid, y - 0.12, z + s * 1));
    }
    const legs = [];
    for (let x = x1 - 0.8; x > X0; x -= 3.4) for (const s of [-1, 1]) legs.push(at(new T.BoxGeometry(0.14, y - 0.2, 0.14), x, (y - 0.2) / 2, z + s * 0.85), at(new T.BoxGeometry(0.34, 0.06, 0.34), x, 0.03, z + s * 0.85));
    g.add(merged(legs, M.mat("#a79a92", 0.4, { metalness: 0.5 })));
    const end = M.mesh(new T.CylinderGeometry(0.13, 0.13, 1.7, 20), steel, x1, y - 0.13, z);
    end.rotation.x = Math.PI / 2;
    g.add(end);
    scene.add(g);
    return g;
  };
  frame(0, Y, END);
  frame(-5.2, Y + 0.5, 30);
  const slats = new T.InstancedMesh(new T.BoxGeometry(0.035, 0.02, 1.62), M.mat("#5d4940", 0.8), 220);
  slats.receiveShadow = true;
  slats.frustumCulled = false;
  scene.add(slats);

  // --- stations
  const white = M.glossy("#fffaf5", 0.35);
  const planes = STOPS.map((x) => [new T.Plane(new T.Vector3(1, 0, 0), -x), new T.Plane(new T.Vector3(-1, 0, 0), x)]);
  const press = [];
  const lamps = [];
  STOPS.forEach((sx, i) => {
    const g = new T.Group();
    g.position.x = sx;
    for (const s of [-1, 1]) g.add(M.mesh(rbox(0.62, 4.25, 0.36, 0.16, 5), white, 0, 2.12, s * 1.32));
    g.add(M.mesh(rbox(0.72, 0.62, 3.0, 0.24, 6), white, 0, 4.2, 0));
    const panel = M.mesh(rbox(0.4, 0.62, 0.05, 0.06), M.mat("#2a1a15", 0.4), 0, 2.5, 1.52);
    g.add(panel);
    const lamp = M.mesh(rbox(0.2, 0.2, 0.05, 0.06), new T.MeshStandardMaterial({ color: "#ffd9a0", emissive: "#ff9d2e", roughness: 0.4 }), 0, 2.58, 1.54);
    g.add(lamp);
    lamps.push(lamp);
    const head = new T.Group();
    if (i === 0) {
      // Piping bag
      head.add(M.mesh(new T.CylinderGeometry(0.62, 0.12, 1.25, 32), M.mat("#c9b0e6", 0.5), 0, 0.72, 0));
      head.add(M.mesh(new T.SphereGeometry(0.62, 32, 14, 0, TAU, 0, Math.PI / 2), M.mat("#c9b0e6", 0.5), 0, 1.34, 0));
      head.add(M.mesh(new T.CylinderGeometry(0.15, 0.08, 0.34, 20), M.mat("#d9d0ca", 0.25, { metalness: 0.8 }), 0, 0, 0));
    } else if (i === 1) {
      head.add(M.mesh(new T.CylinderGeometry(0.72, 0.36, 0.72, 32, 1, true), M.mat("#e8c98f", 0.35, { metalness: 0.5, side: T.DoubleSide }), 0, 0.85, 0));
      head.add(M.mesh(new T.CylinderGeometry(0.36, 0.3, 0.5, 32), M.mat("#e8c98f", 0.35, { metalness: 0.5 }), 0, 0.26, 0));
      head.add(M.mesh(new T.SphereGeometry(0.66, 24, 10, 0, TAU, 0, Math.PI / 2), M.mat("#fff0d2", 0.9), 0, 1.1, 0));
    } else {
      // Ribbon spool
      const spool = M.mesh(new T.CylinderGeometry(0.62, 0.62, 0.42, 40), M.mat(BRAND.berry, 0.4), 0, 0.9, 0);
      spool.rotation.x = Math.PI / 2;
      head.add(spool);
      for (const s of [-1, 1]) {
        const disc = M.mesh(new T.CylinderGeometry(0.76, 0.76, 0.05, 40), white, 0, 0.9, s * 0.25);
        disc.rotation.x = Math.PI / 2;
        head.add(disc);
      }
      head.userData.spool = spool;
    }
    head.position.y = 4.0;
    g.add(head);
    press.push(head);
    scene.add(g);
  });

  // --- what rides on it, one look for every stretch of the line
  const make = (stage) => {
    const [inn, out] = [stage > 0 ? planes[stage - 1][0] : null, stage < 3 ? planes[stage][1] : null];
    const g = new T.Group();
    if (stage === 0) g.add(sponge());
    if (stage === 1) { const c = M.ubeCake(); g.add(c.children[0]); }
    if (stage === 2) g.add(M.ubeCake());
    if (stage < 3) { g.scale.setScalar(K); g.add(M.mesh(new T.CylinderGeometry(1.14, 1.14, 0.05, 48), M.mat("#e0b565", 0.35, { metalness: 0.4 }), 0, -0.02, 0)); }
    else { const b = cakeBox(logo); b.userData.pose({}); g.add(b); g.scale.setScalar(BK); }
    return clipTo(g, [inn, out].filter(Boolean));
  };
  const proto = [0, 1, 2, 3].map(make);
  const pools = proto.map((p, s) => Array.from({ length: s === 0 ? 11 : 3 }, (_, i) => {
    const c = i ? p.clone() : p;
    scene.add(c);
    return c;
  }));

  // --- the back line: cupcakes on trays
  const trays = [];
  const kinds = [M.cupcakes.redVelvet, M.cupcakes.strawberry, M.cupcakes.matcha].map((f) => f());
  for (let i = 0; i < 12; i++) {
    const t = new T.Group();
    t.add(M.mesh(rbox(1.9, 0.08, 1.3, 0.03), M.mat("#d8ccc4", 0.35, { metalness: 0.5 }), 0, 0.04, 0));
    for (const x of [-0.45, 0.45]) {
      const c = kinds[i % 3].clone();
      c.scale.setScalar(0.52);
      c.position.set(x, 0.08, 0);
      t.add(c);
    }
    scene.add(t);
    trays.push(t);
  }

  // --- racks and ovens along the wall
  const loaves = [];
  const shelf = [];
  const r = rng(21);
  for (const rx of [-20, -16.5, -8, 5.5, 9, 18]) {
    for (const [x, z] of [[-1.2, -0.6], [1.2, -0.6], [-1.2, 0.6], [1.2, 0.6]]) shelf.push(at(new T.BoxGeometry(0.1, 5.6, 0.1), rx + x, 2.8, -9.5 + z));
    for (let k = 0; k < 5; k++) {
      shelf.push(at(new T.BoxGeometry(2.5, 0.07, 1.4), rx, 0.7 + k * 1.1, -9.5));
      for (let i = 0; i < 4; i++) loaves.push({ pos: [rx - 0.9 + i * 0.6, 0.92 + k * 1.1, -9.3 + r() * 0.2], rot: [0, r() * 0.4, 0], scale: [0.24, 0.2 + r() * 0.05, 0.44] });
    }
  }
  scene.add(merged(shelf, M.mat("#d9d0ca", 0.4, { metalness: 0.5 })));
  scene.add(M.scatter(new T.SphereGeometry(1, 16, 10), M.mat("#ffffff", 0.7), loaves, ["#d99a52", "#c98440", "#e5b06a", "#b9743a"]));
  for (const ox of [-12.3, 1.2, 13.5]) {
    const o = new T.Group();
    o.position.set(ox, 0, -9.4);
    o.add(M.mesh(rbox(4.2, 5.2, 2.2, 0.2, 4), M.mat("#6a4a3d", 0.5), 0, 2.6, 0));
    for (const y of [1.5, 3.5]) {
      o.add(M.mesh(rbox(3.5, 1.35, 0.1, 0.12), M.mat("#3a251d", 0.35), 0, y, 1.1));
      o.add(M.mesh(rbox(3.0, 0.85, 0.06, 0.1), new T.MeshStandardMaterial({ color: "#ffb35c", emissive: "#ff8a2a", emissiveIntensity: 0.75, roughness: 0.5 }), 0, y - 0.08, 1.15));
      o.add(M.mesh(new T.CapsuleGeometry(0.05, 2.6, 6, 10).rotateZ(Math.PI / 2), steel, 0, y + 0.52, 1.25));
    }
    scene.add(o);
  }

  // Coconut falling from the hopper
  const flakes = new T.InstancedMesh(new T.BoxGeometry(0.13, 0.018, 0.03), M.mat("#fff0d2", 0.7), 70);
  flakes.frustumCulled = false;
  scene.add(flakes);
  const seeds = Array.from({ length: 70 }, () => [r(), r(), r(), r()]);

  const bike = moped(logo);
  const S = 1.36;
  bike.scale.setScalar(S);
  const bikeX = END + 0.35 + (1.28 + 0.75) * S;
  scene.add(bike);
  const fade = fadeable(scene);
  const o = new T.Object3D();

  const pills = [["Iced", 13.98], ["Topped", 14.72], ["Boxed", 15.42]];

  return {
    draw(x, t, jit, lj) {
      const travel = SPEED * (t - HERO_T);
      const heroX = END - 0.75 + travel;
      // slats
      for (let i = 0; i < 220; i++) {
        const px = X0 + ((((i * 0.21 + travel) % len) + len) % len);
        o.position.set(px, Y - 0.018, 0);
        o.rotation.set(0, 0, 0);
        o.updateMatrix();
        slats.setMatrixAt(i, o.matrix);
      }
      slats.instanceMatrix.needsUpdate = true;
      // riders of the belt, 0 is the first box
      const used = [0, 0, 0, 0];
      pools.flat().forEach((m) => (m.visible = false));
      const load = seg(t, HERO_T, HERO_T + 0.42, E.io2);
      for (let i = 0; i < 16; i++) {
        let px = heroX - i * GAP;
        let py = Y;
        if (i === 0 && t > HERO_T) {
          px = lerp(END - 0.75, bikeX - 1.28 * S, load);
          py = lerp(Y, (1.29 + 0.08) * S, load) + Math.sin(load * Math.PI) * 0.1;
        }
        for (let s = 0; s < 4; s++) {
          const lo = s ? STOPS[s - 1] - 0.95 : -1e3;
          const hi = s < 3 ? STOPS[s] + 0.95 : 1e3;
          if (px < lo || px > hi || used[s] >= pools[s].length) continue;
          const m = pools[s][used[s]++];
          m.visible = true;
          m.position.set(px, py, 0);
          m.rotation.y = s < 3 ? i * 1.3 : 0;
        }
      }
      press.forEach((h, i) => {
        // Each head dips when something is under it
        const near = ((((heroX - STOPS[i]) % GAP) + GAP * 1.5) % GAP) - GAP / 2;
        const dip = Math.exp(-near * near * 3.2);
        h.position.y = 4.12 - dip * (i === 0 ? 0.6 : i === 1 ? 0.18 : 0.12);
        lamps[i].material.emissiveIntensity = 0.3 + dip * 1.6;
        if (h.userData.spool) h.userData.spool.rotation.y = -t * 5;
      });
      seeds.forEach(([a, b, c, d], i) => {
        const p = (t * 1.6 + a) % 1;
        const top = 4.0, bottom = Y + 1.1;
        o.position.set(STOPS[1] + (b - 0.5) * 0.9 * (0.5 + p * 0.6), top - (top - bottom) * p ** 1.6, (c - 0.5) * 0.9 * (0.5 + p * 0.6));
        o.rotation.set(d * 9 + t * 7, a * 9, c * 9 + t * 5);
        o.updateMatrix();
        flakes.setMatrixAt(i, o.matrix);
      });
      flakes.instanceMatrix.needsUpdate = true;
      trays.forEach((m, i) => {
        const L = trays.length * 3.6;
        m.position.set(-22 + ((((i * 3.6 + travel * 0.8) % L) + L) % L), Y + 0.5, -5.2);
      });

      // moped: takes the box, shuts, leans and goes
      const shut = spring(t - HERO_T - 0.46, 1.9, 0.62);
      bike.userData.door.rotation.z = lerp(-1.95, 0, clamp(shut, 0, 1.04));
      const dip = Math.sin(clamp((t - HERO_T - 0.36) / 0.5) * Math.PI) * 0.05;
      const go = Math.max(0, t - 17.12);
      const drive = go * go * 3.6;
      bike.position.set(bikeX + drive, -dip, 0);
      bike.rotation.z = Math.min(0.09, go * 0.5) * Math.exp(-go * 4) * 2;
      bike.userData.roll(drive / S);
      const box0 = pools[3][0];
      if (t > HERO_T + 0.42) box0.position.x += drive;

      // camera: whips in, tracks the line, swings round behind the moped
      const c = keys(t, [
        [13.24, [-20, 1.62, 0, 0.5, 4.0, 19]],
        [13.66, [-5.4, 1.62, 0, 0.6, 4.0, 19], E.out3],
        [14.5, [1.8, 1.62, 0, -1.6, 4.3, 18.4], E.ioS],
        [15.5, [8.4, 1.5, 0, -5.8, 6.0, 16.8], E.ioS],
        [16.4, [11.6, 1.4, 0, -9.0, 7.8, 14.8], E.ioS],
        [17.2, [13.4, 1.6, 0, -10.2, 9.0, 14.6], E.ioS],
        [17.95, [12.55, 1.7, 0, -10.6, 10.0, 14.2], E.io2],
      ]);
      const [tx, ty, tz, ox, oy, oz] = c;
      const chase = t > 17.12 ? drive + (bikeX - 12.55) * seg(t, 17.2, 17.95, E.io2) : 0;
      cam.position.set(tx + ox + chase, ty + oy, tz + oz);
      cam.lookAt(tx + chase, ty, tz);
      // The bakery melts away behind the rider
      const leave = seg(t, 17.2, 17.78, E.io2);
      fade.fadeAt.value.set(lerp(tx, bike.position.x, clamp(leave * 2)), 0, 0);
      fade.fadeR.value = lerp(60, 4.6, leave);
      fade.fadeW.value = lerp(30, 2.2, leave);
      light.userData.at(tx + chase, 0, -1, lj);
      cam.setViewOffset(...size, jit[0], jit[1], ...size);
      renderer.clear();
      renderer.render(scene, cam);
      const show = t < 13.56 ? seg(t, 13.24, 13.34) : 1;
      x.globalAlpha = show;
      x.drawImage(renderer.domElement, 0, 0, 1920, 1080);
      x.globalAlpha = 1;

      headline(x, t, "Baked fresh.", 150, 968, { size: 116, start: 13.74, end: 15.12, style: "rise", exit: "rise", stagger: 0.026 });
      headline(x, t, "Out the door.", 1790, 968, { size: 116, start: 15.93, end: 17.22, style: "wave", exit: "left", stagger: 0.024, align: "right" });
      const live = pills.findLastIndex((p) => t >= p[1]);
      const pin = spring(t - pills[0][1], 1.6, 0.6);
      const off = seg(t, 15.76, 15.96, E.in2);
      if (live >= 0 && off < 1) {
        x.save();
        x.globalAlpha = 1 - off;
        x.translate(1660, 930 + (1 - pin) * 90 + off * 60);
        rr(x, -125, -40, 250, 80, 40, BRAND.dark);
        const age = t - pills[live][1];
        const done = seg(age, 0.26, 0.46, E.out3);
        x.strokeStyle = BRAND.gold;
        x.lineWidth = 4.5;
        x.lineCap = "round";
        x.beginPath();
        x.arc(-78, 0, 18, t * 10, t * 10 + lerp(4.2, TAU, done));
        x.stroke();
        if (done > 0) icon(x, "check", -78, 0, 26, BRAND.gold, 3, done);
        const roll = seg(age, 0, 0.26, E.out3);
        x.beginPath();
        x.rect(-50, -34, 170, 68);
        x.clip();
        if (live > 0 && roll < 1) label(x, pills[live - 1][0], -40, 11 - roll * 46, { size: 33, weight: 600, color: "#fff", alpha: 1 - roll });
        label(x, pills[live][0], -40, 11 + (1 - roll) * 46, { size: 33, weight: 600, color: "#fff", alpha: roll });
        x.restore();
      }
    },
  };
}
