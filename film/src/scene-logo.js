// 0 – 3.1s  A drop of chocolate becomes the logo, and the logo a phone.
// 39.3 – 44s  The cards become chocolate, and the chocolate the logo again.
import { BRAND, E, TAU, clamp, keys, lerp, rng, seg, spring } from "./util.js";
import { LOGO_H, LOGO_W, N } from "./logo.js";
import { headline } from "./text.js";
import { CARDS, STRIP } from "./layout.js";

const S = 1.12; // logo size in the film
const MIDX = 960;

// Small caps under the wordmark
function smallCaps(x, logo, t, at, cx, cy, s, out = 0) {
  logo.small.forEach((l, i) => {
    const p = spring(t - at - i * 0.03, 1.8, 0.6);
    if (p <= 0) return;
    x.save();
    x.globalAlpha = clamp((t - at - i * 0.03) / 0.15) * (1 - out);
    x.translate(cx + (l.cx - LOGO_W / 2) * s, cy + (l.cy - LOGO_H / 2) * s + (1 - p) * 26);
    x.scale(s, s);
    x.translate(-l.cx, -l.cy);
    x.fillStyle = BRAND.choc;
    x.fill(l.path, "evenodd");
    x.restore();
  });
}

const sparkle = (x, cx, cy, p, color) => {
  if (p <= 0 || p >= 1) return;
  x.save();
  x.strokeStyle = color;
  x.lineCap = "round";
  x.lineWidth = 6 * (1 - p);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.39;
    const r0 = lerp(44, 88, E.out3(p)), r1 = lerp(52, 112, E.out3(p));
    x.beginPath();
    x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    x.stroke();
  }
  x.restore();
};

export function makeIntro({ renderer, logo }) {
  const wob = Array.from({ length: N }, (_, i) => rng(i + 3)() * 2 - 1);
  return {
    draw(x, t, jit) {
      const flat = seg(t, 1.5, 1.95, E.io2);
      const melt = seg(t, 2.5, 2.92, E.io2);
      const cy = 0;
      const drift = S * lerp(0.985, 1.02, clamp(t / 2.5));
      const items = [];
      // Falling drop: y in pixels above the middle
      const fall = keys(t, [[0, 520], [0.3, 0, E.in2]]);
      const split = seg(t, 0.3, 0.62, E.out3);
      for (let i = 0; i < N; i++) {
        const s = logo.shapes[i];
        const hx = s.cx * drift;
        const hy = s.cy * drift + cy;
        const plus = i === N - 1;
        if (t < 2.5) {
          if (plus) {
            // The gold drop squirts out, waits, then pops into the sparkle
            const out = spring(t - 0.34, 1.3, 0.55);
            if (out <= 0) continue;
            const m = spring(t - 1.34, 2.1, 0.45);
            const hop = Math.sin(clamp((t - 1.12) / 0.26) * Math.PI) * 60;
            items[i] = { x: lerp(0, lerp(-172, hx, seg(t, 1.05, 1.36, E.io3)), out), y: lerp(0, lerp(-170, hy, seg(t, 1.05, 1.36, E.io3)), Math.min(1.1, out)) + hop, scale: lerp(1, drift, m), w: 15, h: 15, r: 15, morph: m, rot: (1 - m) * 2.4 * clamp(m * 5) };
            continue;
          }
          const at = 0.8 + i * 0.062;
          const m = spring(t - at, 2.1, 0.42);
          const r = lerp(76 / Math.sqrt(N - 1) * 1.55, 27, split) * (i === 0 ? 1.18 : 1);
          const beadX = (i - 3.5) * 104 * 1.02 - 6;
          const v = 1 - split;
          const bounce = Math.sin(clamp((t - 0.36) / 0.4) * Math.PI) * (12 + 8 * wob[i]) * split;
          const pre = seg(t, 0.62, 0.8, E.io2);
          items[i] = {
            x: lerp(lerp(wob[i] * 14 * v, lerp(beadX * split, hx, pre), clamp(split * 3)), hx, clamp(m)),
            y: lerp(fall + bounce + wob[(i + 3) % N] * 9 * v, hy, clamp(m) * 0.999 + (1 - clamp(m)) * pre * 0.5),
            scale: lerp(1, drift, clamp(m)) * lerp(1, 0.75 + 0.25 * m, clamp(m * 4)),
            stretch: t < 0.3 ? lerp(1.0, 0.74, clamp(t / 0.24)) : lerp(0.74, 1, clamp((t - 0.3) / 0.08)) * (1 + 0.35 * Math.sin(clamp((t - 0.3) / 0.3) * Math.PI)),
            w: r, h: r, r,
            morph: clamp(m * 1.02),
            rot: (1 - m) * 0.55 * (i % 2 ? 1 : -1) * clamp(m * 6),
          };
        } else if (i > 0 && !plus) {
          // Letters collapse into a slab with a phone's proportions
          const k = seg(t, 2.5 + (7 - i) * 0.012, 2.98, E.io3);
          items[i] = {
            x: lerp(hx, 0, k), y: lerp(hy, 0, k), scale: lerp(drift, 1, k), morph: 1 - seg(t, 2.6, 2.86, E.io2),
            w: lerp(30, 171, seg(t, 2.66, 2.98, E.io3)), h: lerp(30, 360, seg(t, 2.72, 3.06, E.back)), r: lerp(30, 54, seg(t, 2.72, 3.0)),
            rot: Math.sin(k * Math.PI) * 0.12 * wob[i],
          };
        }
      }
      const goo = t < 0.8 ? lerp(120, 26, split) : t < 2.5 ? lerp(26, 0, seg(t, 0.8, 1.35)) : Math.sin(clamp((t - 2.46) / 0.6) * Math.PI) * 130;
      const puff = t < 2.4 ? 1 - flat : seg(t, 2.4, 2.62, E.io2) * (1 - 0.72 * seg(t, 2.96, 3.12));
      renderer.clear();
      logo.render(renderer, items, { melt: goo, bevel: t < 0.9 ? 24 : t < 2.6 ? 15 : lerp(15, 26, melt), puff, shadow: Math.min(1, puff * 1.4) * (1 - seg(t, 2.98, 3.13)), jitter: jit, dark: seg(t, 2.84, 3.1) });
      x.drawImage(renderer.domElement, 0, 0, 1920, 1080);
      smallCaps(x, logo, t, 1.5, MIDX, 540 - cy, drift, seg(t, 2.42, 2.56));
      sparkle(x, MIDX + logo.shapes[8].cx * drift, 540 - logo.shapes[8].cy * drift, clamp((t - 1.42) / 0.36), BRAND.gold);
      if (t >= 2.5) {
        // The whisk stays behind and becomes the mark on the dark screen
        const k = seg(t, 2.52, 2.98, E.io3);
        const end = (0.62 * 9 * 108 * 0.72 * 0.985) / 852;
        const s = lerp(drift, 0.62 * ((9 * 108 * 0.72) / 852), k);
        const c = [63, 39, 33].map((v, i) => Math.round(lerp(v, [254, 241, 227][i], seg(t, 2.6, 2.8))));
        x.save();
        x.translate(lerp(MIDX, MIDX - (140 - LOGO_W / 2) * s, k), lerp(540, 540 - (175 - LOGO_H / 2) * s, k));
        x.scale(s, s);
        logo.flat(x, { choc: `rgb(${c})`, only: [0, 8] });
        x.restore();
      }
    },
  };
}

export function makeOutro({ renderer, logo }) {
  const r = rng(12);
  const kick = CARDS.map(() => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]);
  // Card that becomes each shape, so that nothing has to cross
  const from = [0, 1, 4, 5, 2, 6, 3, 7];
  return {
    draw(x, t, jit) {
      const flat = seg(t, 40.5, 41.1, E.io2);
      const s = 1.02 * lerp(1, 1.025, clamp((t - 40.4) / 3.6));
      const up = 88;
      const items = [];
      for (let i = 0; i < N; i++) {
        const sh = logo.shapes[i];
        const plus = i === N - 1;
        const c = plus ? STRIP : CARDS[from[i]];
        const k = plus ? [0, 0, 0] : kick[i];
        const order = plus ? 4 : i;
        const go = seg(t, 39.38 + order * 0.012, 39.98 + order * 0.045, E.io3);
        const m = spring(t - 39.8 - order * 0.05, 2.0, 0.45);
        const swell = Math.sin(clamp((t - 39.36) / 0.62) * Math.PI);
        const x0 = c.x + c.w / 2 - 960;
        const y0 = 540 - c.y - c.h / 2;
        const tile = plus ? 19 : 46;
        items[i] = {
          x: lerp(x0, sh.cx * s, go) + swell * k[0] * 46,
          y: lerp(y0, sh.cy * s + up, go) + swell * k[1] * 40,
          rot: swell * k[2] * 0.3 + (1 - clamp(m)) * clamp(m * 6) * 0.3,
          scale: lerp(1, s, clamp(m)) * lerp(1, 0.78 + 0.22 * m, clamp(m * 4)),
          w: lerp(c.w / 2, tile, go), h: lerp(c.h / 2, plus ? 19 : 52, go), r: lerp(c.r, 13, go),
          morph: clamp(m),
        };
      }
      renderer.clear();
      const puff = seg(t, 39.36, 39.6, E.io2) * (1 - flat);
      logo.render(renderer, items, { melt: 0.0, bevel: 15, puff, shadow: Math.min(1, puff * 1.4), jitter: jit });
      x.drawImage(renderer.domElement, 0, 0, 1920, 1080);
      const cy = 540 - up;
      smallCaps(x, logo, t, 40.42, MIDX, cy, s);
      sparkle(x, MIDX + logo.shapes[8].cx * s, cy - logo.shapes[8].cy * s, clamp((t - 40.12) / 0.4), BRAND.gold);
      headline(x, t, "Baked fresh, to your door.", MIDX, 790, { size: 72, weight: 600, start: 40.62, style: "rise", stagger: 0.02, align: "center" });
      headline(x, t, "Guindulman, Bohol", MIDX, 872, { size: 34, weight: 600, start: 41.3, style: "blur", stagger: 0.012, align: "center", color: BRAND.muted, track: 0 });
    },
  };
}
