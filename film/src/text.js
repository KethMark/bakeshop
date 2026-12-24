// Headlines that arrive and leave letter by letter
import { BRAND, E, clamp, lerp, rng, seg, spring } from "./util.js";

export const font = (size, weight = 700, display = true) => `${weight} ${size}px ${display ? '"Inter Display"' : "Inter"}`;

const cache = new Map();
// Where each letter of a line sits, with kerning
function layout(x, text, f, track) {
  const key = text + f + track;
  if (!cache.has(key)) {
    x.font = f;
    x.letterSpacing = "0px";
    const at = [...text].map((_, i) => x.measureText(text.slice(0, i + 1)).width - x.measureText(text[i]).width + i * track);
    cache.set(key, { at, w: x.measureText(text).width + (text.length - 1) * track, cw: [...text].map((c) => x.measureText(c).width) });
  }
  return cache.get(key);
}

// style in:  rise | drop | blur | squash | type | wave
// style out: rise | blur | left | none
export function headline(x, t, text, px, py, { size = 100, weight = 700, color = BRAND.ink, start = 0, end = Infinity, style = "rise", exit = "rise", align = "left", stagger = 0.028, track, caret } = {}) {
  if (t < start || t > end + 0.8) return;
  const f = font(size, weight);
  const tr = track ?? -size * 0.028;
  const { at, w, cw } = layout(x, text, f, tr);
  const ox = align === "center" ? px - w / 2 : align === "right" ? px - w : px;
  x.save();
  x.font = f;
  x.textBaseline = "alphabetic";
  x.fillStyle = color;
  const base = x.globalAlpha;
  const out = t - end;
  if (style === "type") {
    const n = [...text].length;
    const shown = Math.floor(clamp((t - start) / (stagger * n)) * n + 0.001);
    const o = exit === "none" ? 0 : seg(out, 0, 0.26, E.in2);
    if (o > 0) x.filter = `blur(${o * 14}px)`;
    x.globalAlpha = base * (1 - o);
    for (let i = 0; i < shown; i++) x.fillText(text[i], ox + at[i] + o * 34, py);
    if (caret && (t < start + stagger * n + 0.12 || (t * 1.9) % 1 < 0.5) && o === 0) {
      x.fillStyle = caret;
      const cx = shown ? ox + at[shown - 1] + cw[shown - 1] + size * 0.06 : ox;
      x.beginPath();
      x.roundRect(cx, py - size * 0.82, size * 0.055, size * 1.02, size * 0.03);
      x.fill();
    }
    x.restore();
    return;
  }
  const r = rng(text.length * 7 + 1);
  [...text].forEach((c, i) => {
    if (c === " ") return;
    const tilt = r() * 2 - 1;
    const p = t - start - i * stagger;
    if (p <= 0) return;
    const s = spring(p, 1.7, 0.62);
    let a = clamp(p / 0.2);
    let dx = 0, dy = 0, rot = 0, sx = 1, sy = 1, blur = 0;
    if (style === "rise") { dy = (1 - s) * size * 0.75; rot = (1 - s) * (0.16 + tilt * 0.1); dx = (1 - s) * size * 0.1 * (i + 1) * 0.35; }
    if (style === "drop") { dy = -(1 - s) * size * 0.7; rot = -(1 - s) * 0.25; dx = (1 - s) * size * 0.06 * i; }
    if (style === "blur") { blur = (1 - clamp(p / 0.34)) * size * 0.16; dy = (1 - E.out3(clamp(p / 0.4))) * size * 0.1; }
    if (style === "squash") { sy = clamp(s, 0.03, 1.3); sx = 1 + (1 - Math.min(1, s)) * 0.35; dy = (1 - s) * size * 0.12; dx = (1 - Math.min(1, s)) * size * 0.05 * i; }
    if (style === "wave") { dy = (1 - s) * size * 0.4 * (i % 2 ? 1 : -1); sx = sy = lerp(0.4, 1, s); rot = (1 - s) * tilt * 0.5; }
    // Leaving
    const q = seg(out - i * stagger * 0.55, 0, 0.24, E.in2);
    if (q > 0) {
      a *= 1 - q;
      if (exit === "rise") { dy -= q * size * 0.55; rot -= q * 0.2; }
      if (exit === "blur") blur += q * size * 0.14;
      if (exit === "left") { dx -= q * size * 0.7; blur += q * size * 0.05; }
    }
    if (a <= 0.004) return;
    x.save();
    x.globalAlpha = base * a;
    x.filter = blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : "none";
    const mx = ox + at[i] + cw[i] / 2 + dx;
    x.translate(mx, py - size * 0.35 + dy);
    x.rotate(rot);
    x.scale(sx, sy);
    x.fillText(c, -cw[i] / 2, size * 0.35);
    x.restore();
  });
  x.restore();
}

export function label(x, text, px, py, { size = 16, weight = 500, color = BRAND.ink, align = "left", alpha = 1, display = false, track = 0 } = {}) {
  if (alpha <= 0) return 0;
  x.save();
  x.globalAlpha *= clamp(alpha);
  x.font = font(size, weight, display);
  x.letterSpacing = `${track}px`;
  x.textAlign = align;
  x.textBaseline = "alphabetic";
  x.fillStyle = color;
  x.fillText(text, px, py);
  const w = x.measureText(text).width;
  x.restore();
  return w;
}

export const rr = (x, a, b, w, h, r, fill) => {
  x.beginPath();
  x.roundRect(a, b, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r, w / 2, h / 2)));
  if (fill) {
    x.fillStyle = fill;
    x.fill();
  }
};
