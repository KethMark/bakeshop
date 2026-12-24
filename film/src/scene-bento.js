// 34.05 – 39.35s  Everything the shop does, on one table
import * as T from "three";
import { BRAND, E, TAU, clamp, keys, lerp, seg, spring } from "./util.js";
import * as M from "./models.js";
import { headline, label, rr } from "./text.js";
import { icon } from "./icons.js";
import { CARDS, STRIP } from "./layout.js";
import { makeTown } from "./scene-town.js";
import { makeBox } from "./scene-box.js";
import { MENU } from "./screen.js";

export function makeBento(kit) {
  const { renderer, env, photos, shop, size } = kit;
  const town = makeTown(kit);
  const cake = makeBox(kit);

  // Small pictures of the 3D treats for the strip
  const treats = [M.cupcakes.redVelvet, M.mangoCake, M.eggTart, M.cupcakes.strawberry, M.strawberryCake, M.cupcakes.ube, M.mangoTart, M.fudgeCake].map((f, i) => {
    const s = new T.Scene();
    M.rig(s, { env, size: 2.4, map: 1024 });
    const m = f();
    m.rotation.y = i;
    s.add(m);
    const bb = new T.Box3().setFromObject(m);
    const c = new T.PerspectiveCamera(18, 1, 1, 30);
    const mid = (bb.max.y + bb.min.y) / 2;
    c.position.set(0, mid + 3.6, 9);
    c.lookAt(0, mid, 0);
    const W = Math.min(440, size[1]);
    renderer.setViewport(0, 0, W, W);
    renderer.setScissor(0, 0, W, W);
    renderer.setScissorTest(true);
    renderer.clear();
    renderer.render(s, c);
    const o = document.createElement("canvas");
    o.width = o.height = W;
    o.getContext("2d").drawImage(renderer.domElement, 0, size[1] - W, W, W, 0, 0, W, W);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, ...size);
    return o;
  });

  const title = (x, a, b, y = 52) => {
    label(x, a, 30, y, { size: 29, weight: 700, display: true, track: -0.4 });
    if (b) label(x, b, 30, y + 31, { size: 20, weight: 400, color: BRAND.muted });
  };

  const draws = [
    // The cake itself is drawn over this card
    (x, t, c) => {
      title(x, "Ube Coconut Cake", "₱780", 62);
      const p = spring(t - 35.3, 1.5, 0.6);
      if (p > 0) {
        x.save();
        x.translate(30, c.h - 66);
        x.scale(p, p);
        x.shadowColor = "rgba(60,35,22,.16)"; x.shadowBlur = 20; x.shadowOffsetY = 6;
        rr(x, 0, -26, 172, 54, 27, "#fff");
        x.shadowColor = "transparent";
        x.beginPath(); x.arc(28, 1, 15, 0, 7); x.fillStyle = BRAND.berry; x.fill();
        icon(x, "check", 28, 1, 19, "#fff", 3);
        label(x, "Delivered", 52, 8.5, { size: 22, weight: 600 });
        x.restore();
      }
    },
    (x, t, c, mini) => {
      const k = Math.max(c.w / mini.w, c.h / mini.h);
      x.drawImage(mini.canvas, 0, 0, mini.canvas.width, mini.canvas.height, 0, 0, mini.w * k, mini.h * k);
      const [px, py] = [mini.at[0] * c.w, mini.at[1] * c.h];
      const p = spring(t - 35.1, 1.7, 0.5);
      if (p > 0) {
        x.save();
        x.translate(px, py);
        x.scale(p, p);
        x.beginPath(); x.moveTo(-9, -12); x.lineTo(0, 1); x.lineTo(9, -12); x.fillStyle = "#fff"; x.fill();
        x.beginPath(); x.arc(0, -40, 33, 0, 7); x.fill();
        x.beginPath(); x.arc(0, -40, 29, 0, 7); x.fillStyle = "#f4cf8f"; x.fill();
        x.clip();
        x.drawImage(town.face, -33, -73, 66, 66);
        x.restore();
      }
      rr(x, 22, 22, 186, 50, 25, "#fff");
      rr(x, 42, 41, 12, 12, 6, BRAND.berry);
      label(x, "Live tracking", 64, 54, { size: 21, weight: 600 });
    },
    // The sun comes up while the bakers work
    (x, t, c) => {
      const p = seg(t, 34.9, 38.8, E.ioS);
      title(x, "Baked today");
      const m = 4 * 60 + Math.round((p * 5 * 60) / 10) * 10;
      label(x, `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} AM`, c.w - 30, 52, { size: 21, weight: 400, align: "right", color: BRAND.muted });
      const cx = c.w / 2, cy = 250, R = 148;
      x.save();
      x.beginPath(); x.rect(0, 60, c.w, cy - 60); x.clip();
      x.lineWidth = 6;
      x.strokeStyle = "#f0e6e0";
      x.beginPath(); x.ellipse(cx, cy, R, 134, 0, Math.PI, TAU); x.stroke();
      const a = lerp(Math.PI * 0.97, Math.PI * 1.5, p);
      x.strokeStyle = BRAND.gold;
      x.beginPath(); x.ellipse(cx, cy, R, 134, 0, Math.PI, a); x.stroke();
      const sx = cx + Math.cos(a) * R, sy = cy + Math.sin(a) * 134;
      x.translate(sx, sy);
      x.beginPath(); x.arc(0, 0, 32, 0, 7); x.fillStyle = "#fff"; x.fill();
      x.beginPath(); x.arc(0, 0, 17, 0, 7); x.fillStyle = "#f0a734"; x.fill();
      x.strokeStyle = "#f0a734"; x.lineWidth = 4.5; x.lineCap = "round";
      x.rotate(t * 0.9);
      for (let i = 0; i < 8; i++) { x.rotate(TAU / 8); x.beginPath(); x.moveTo(24, 0); x.lineTo(30, 0); x.stroke(); }
      x.restore();
      rr(x, 34, cy - 2, c.w - 68, 5, 2.5, BRAND.dark);
      x.save();
            x.drawImage(shop, 252, 696, 744, 522, cx - 80, cy - 111, 160, 112);
      x.restore();
    },
    (x, t, c) => {
      title(x, "Ask Sugar");
      const said = spring(t - 35.25, 1.4, 0.65);
      const dots = t > 35.7 && t < 36.4;
      const ans = spring(t - 36.4, 1.4, 0.65);
      const bubble = (p, y, w, h, side, fill, fn) => {
        if (p <= 0) return;
        x.save();
        x.globalAlpha *= clamp(p * 1.5);
        x.translate(side > 0 ? c.w - 22 : 22, y + h);
        x.scale(p, p);
        x.translate(side > 0 ? -w : 0, -h);
        x.beginPath(); x.roundRect(0, 0, w, h, side > 0 ? [22, 22, 6, 22] : [22, 22, 22, 6]); x.fillStyle = fill; x.fill();
        fn();
        x.restore();
      };
      bubble(said, 86, 194, 76, 1, BRAND.berry, () => { label(x, "Something for", 20, 33, { size: 20, weight: 500, color: "#fff" }); label(x, "a birthday?", 20, 58, { size: 20, weight: 500, color: "#fff" }); });
      if (dots) bubble(1, 182, 92, 48, -1, "#f8e9ed", () => { for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(26 + i * 20, 25 - Math.max(0, Math.sin(t * 11 - i * 0.9)) * 7, 6, 0, 7); x.fillStyle = "#c98a9c"; x.fill(); } });
      bubble(ans, 182, 216, 104, -1, "#f8e9ed", () => { label(x, "Try our Ube", 20, 34, { size: 20, weight: 500, color: "#7d1734" }); label(x, "Coconut Cake.", 20, 59, { size: 20, weight: 500, color: "#7d1734" }); label(x, "Island favorite!", 20, 84, { size: 20, weight: 500, color: "#7d1734" }); });
    },
    // A custom cake changing its colours
    (x, t, c) => {
      title(x, "Your own cake", "Any color, any message");
      const cols = [["#f2b5c4", "#c2244f"], ["#bfe0d4", "#3f8f78"], ["#f6d58a", "#c07a1e"], ["#c9b3e6", "#5b2f8c"]];
      const u = Math.max(0, (t - 35.4) / 0.85);
      const i = Math.floor(u) % 4, f = seg(u % 1, 0, 0.3, E.io2);
      const mixc = (a, b, k) => { const h = (s) => [1, 3, 5].map((j) => parseInt(s.slice(j, j + 2), 16)); const A = h(a), B = h(b); return `rgb(${A.map((v, j) => Math.round(lerp(v, B[j], k)))})`; };
      const prev = cols[(i + 3) % 4], cur = cols[i];
      const [base, trim] = [mixc(prev[0], cur[0], f), mixc(prev[1], cur[1], f)];
      const cx = c.w / 2, bob = 1 + 0.04 * Math.sin(clamp((u % 1) / 0.4) * Math.PI);
      x.save();
      x.translate(cx, 242);
      x.scale(0.88 / bob, 0.88 * bob);
      x.fillStyle = "#e9ddd6"; x.beginPath(); x.ellipse(0, 0, 100, 13, 0, 0, 7); x.fill();
      rr(x, -80, -64, 160, 64, 14, base);
      rr(x, -56, -108, 112, 52, 13, base);
      x.fillStyle = trim;
      for (let k = 0; k < 8; k++) { x.beginPath(); x.arc(-70 + k * 20, -62, 10, 0, Math.PI); x.fill(); }
      for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(-47 + k * 18.8, -106, 9.4, 0, Math.PI); x.fill(); }
      rr(x, -4, -140, 8, 32, 3, "#fff3dc");
      x.fillStyle = "#f0a734"; x.beginPath(); x.ellipse(0, -150 + Math.sin(t * 20), 6, 10, 0, 0, 7); x.fill();
      label(x, "Happy birthday", 0, -20, { size: 18, weight: 700, align: "center", color: trim });
      x.restore();
      cols.forEach(([b], k) => {
        const on = k === i;
        x.beginPath(); x.arc(cx - 57 + k * 38, 276, on ? 13 : 10.5, 0, 7); x.fillStyle = b; x.fill();
        if (on) { x.lineWidth = 3; x.strokeStyle = cols[k][1]; x.stroke(); }
      });
    },
    (x, t, c) => {
      title(x, "By our own riders");
      const p = seg(t, 35.3, 37.6, E.io3);
      const wob = Math.sin(t * 18) * 1.2;
      const y = 190;
      for (let i = 0; i < 9; i++) { const u = (((i * 46 - t * 190) % 414) + 414) % 414 - 40; rr(x, u, y + 42, 26, 4, 2, "#eadfd8"); }
      x.save();
      x.beginPath(); x.arc(c.w / 2, y - 26, 58, 0, 7); x.fillStyle = BRAND.cream; x.fill();
      icon(x, "moped", c.w / 2, y - 24 + wob, 78, BRAND.caramel, 1.8);
      x.restore();
      label(x, p < 1 ? "Around Bohol" : "To your door", c.w / 2, 276, { size: 21, weight: 500, align: "center", color: BRAND.muted });
    },
    (x, t, c) => {
      const n = Math.round(88 * seg(t, 35.1, 36.5, E.out3));
      label(x, String(n), 28, 124, { size: 112, weight: 700, display: true, track: -4 });
      label(x, "treats to choose from", 30, 164, { size: 22, weight: 500, color: BRAND.muted });
      const list = [["Leche Flan Cake"], ["Buko Tart"], ["Yema Cupcake"], ["Bibingka Cake"], ["Calamansi Tart"], ["Matcha Cupcake"]];
      const u = Math.max(0, (t - 35.6) / 0.62);
      const i = Math.floor(u), f = seg(u % 1, 0, 0.45, E.io3);
      x.save();
      x.beginPath(); x.rect(0, 206, c.w, 76); x.clip();
      rr(x, 26, 212, c.w - 52, 64, 32, BRAND.cream);
      label(x, list[(i + 5) % 6][0], c.w / 2, 252 - f * 58, { size: 23, weight: 600, align: "center", color: BRAND.caramel, alpha: 1 - f });
      label(x, list[i % 6][0], c.w / 2, 252 + (1 - f) * 58, { size: 23, weight: 600, align: "center", color: BRAND.caramel, alpha: f });
      x.restore();
    },
    (x, t, c) => {
      const ids = [52, 34, 54];
      const u = Math.max(0, (t - 35.2) / 1.25);
      const i = Math.floor(u) % 3, w = u % 1;
      const added = seg(w, 0.42, 0.5, E.io2) * (1 - seg(w, 0.94, 1));
      const f = seg(w, 0, 0.2, E.io3);
      x.save();
      x.beginPath(); x.rect(0, 0, c.w, 206); x.clip();
      const one = (id, dx, a) => {
        if (a <= 0) return;
        x.save();
        x.globalAlpha *= a;
        x.translate(dx, 0);
        x.drawImage(photos[id], 74, 16, c.w - 148, c.w - 148);
        label(x, MENU[id][0].replace(" Cupcake", ""), c.w / 2, 198, { size: 23, weight: 600, align: "center" });
        x.restore();
      };
      if (u > 0 && f < 1 && Math.floor(u) > 0) one(ids[(i + 2) % 3], -f * 210, 1 - f);
      one(ids[i], Math.floor(u) ? (1 - f) * 210 : 0, Math.floor(u) ? f : 1);
      x.restore();
      const press = 1 - 0.05 * Math.sin(clamp((w - 0.34) / 0.16) * Math.PI);
      x.save();
      x.translate(c.w / 2, 252);
      x.scale(press, press);
      rr(x, -c.w / 2 + 26, -30, c.w - 52, 60, 30, BRAND.berry);
      x.globalAlpha *= added;
      rr(x, -c.w / 2 + 26, -30, c.w - 52, 60, 30, BRAND.dark);
      icon(x, "check", -50, 0, 25, "#fff", 2.8);
      label(x, "Added", -28, 8, { size: 23, weight: 600, color: "#fff" });
      x.restore();
      label(x, "Order again", c.w / 2, 260, { size: 23, weight: 600, align: "center", color: "#fff", alpha: 1 - added });
    },
  ];

  // Where each card comes from: offset, turn, start size, moment
  const FROM = [
    null, [0, -520, 0, 1, 34.46], [760, -60, 0.14, 1, 34.56], [700, 160, -0.12, 1, 34.68], [0, 0, 0, 0.12, 34.62], [0, 380, 0.1, 0.5, 34.74], [0, 0, -0.1, 0.12, 34.82], [620, 120, 0.12, 1, 34.86],
  ];

  return {
    draw(x, t, jit, lj) {
      const dark = (i) => seg(t, 38.94 + i * 0.022, 39.18 + i * 0.022, E.io2);
      // The live map first, since every scene shares one 3D canvas
      const mw = 560, mh = Math.round((560 * CARDS[1].h) / CARDS[1].w);
      const q = size[0] / 1920;
      renderer.setViewport(0, 0, mw * q, mh * q);
      renderer.setScissor(0, 0, mw * q, mh * q);
      renderer.setScissorTest(true);
      renderer.clear();
      const at = town.mini(19.4 + (t - 34.4) * 0.92, mw, mh);
      renderer.setScissorTest(false);
      this.map ??= Object.assign(document.createElement("canvas"), { width: mw * q, height: mh * q });
      const g = this.map.getContext("2d");
      g.clearRect(0, 0, mw * q, mh * q);
      g.drawImage(renderer.domElement, 0, size[1] - mh * q, mw * q, mh * q, 0, 0, mw * q, mh * q);
      renderer.setViewport(0, 0, ...size);
      const mini = { canvas: this.map, w: mw, h: mh, at };

      const cardIn = spring(t - 34.1, 1.05, 0.86);
      CARDS.forEach((c, i) => {
        x.save();
        let r = c.r;
        if (i === 0) {
          // The page itself shrinks into the first card
          const X = lerp(-60, c.x, cardIn), Y = lerp(-60, c.y, cardIn), W = lerp(2040, c.w, cardIn), H = lerp(1200, c.h, cardIn);
          x.globalAlpha = clamp((t - 34.05) / 0.12);
          rr(x, X, Y, W, H, r, "#fff");
          x.globalAlpha = seg(t, 34.95, 35.2);
          x.translate(c.x, c.y);
        } else {
          const [dx, dy, rot, s0, when] = FROM[i];
          const p = spring(t - when, 1.12, 0.74);
          if (t <= when) { x.restore(); return; }
          x.translate(c.x + c.w / 2 + dx * (1 - p), c.y + c.h / 2 + dy * (1 - p));
          x.rotate(rot * (1 - p));
          const s = lerp(s0, 1, p);
          x.scale(s, s);
          x.translate(-c.w / 2, -c.h / 2);
          x.globalAlpha = s0 < 1 ? clamp((t - when) / 0.1) : 1;
          rr(x, 0, 0, c.w, c.h, r, "#fff");
        }
        x.beginPath();
        x.roundRect(0, 0, c.w, c.h, r);
        x.clip();
        draws[i](x, t, c, mini);
        x.restore();
      });
      // The cake settles into its card
      const c0 = CARDS[0];
      const k = cardIn;
      cake.cake(x, t, { cx: lerp(1210, c0.x + c0.w / 2, k), cy: lerp(570, c0.y + c0.h / 2 + 22, k), ppu: lerp(300, 150, k), theta: 0.46 }, jit, lj);

      // Strip
      const sp = spring(t - 34.62, 1.0, 0.8);
      if (sp > 0) {
        const c = STRIP;
        const w = lerp(300, c.w, clamp(sp, 0, 1.01));
        x.save();
        x.translate(960, c.y + c.h / 2 + (1 - sp) * 330);
        rr(x, -w / 2, -c.h / 2, w, c.h, lerp(120, c.r, clamp(sp)), BRAND.gold);
        x.clip();
        const gone = 1 - seg(t, 38.94, 39.14, E.io2);
        x.globalAlpha = gone;
        const S = 262;
        const span = treats.length * S;
        for (let i = 0; i < treats.length; i++) {
          const u = ((((i * S - (t - 34.6) * 150) % span) + span) % span) - 60;
          const a = clamp((u - 0) / 150);
          if (u > 1250 || a <= 0) continue;
          x.save();
          x.globalAlpha = gone * a;
          x.translate(-60 + u + S / 2, Math.sin(t * 1.8 + i) * 7);
          x.drawImage(treats[i], -118, -118, 236, 236);
          x.restore();
        }
        headline(x, t, "All in one shop.", -c.w / 2 + 84, 40, { size: 118, start: 34.98, style: "rise", stagger: 0.024, color: "#2b1711" });
        x.restore();
      }
      // Lights out: every card turns to chocolate
      CARDS.forEach((c, i) => {
        const a = dark(i);
        if (a <= 0) return;
        x.save();
        x.globalAlpha = a;
        rr(x, c.x, c.y, c.w, c.h, c.r, BRAND.choc);
        x.restore();
      });
    },
  };
}
