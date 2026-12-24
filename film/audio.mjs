// node audio.mjs [out.wav]
// The soundtrack, made from scratch: 120 BPM, so every beat is half a second
// and the cuts of the film can sit on it. No samples, no dependencies.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? join(root, "out/sound.wav");
const SR = 48000, LEN = 44, N = SR * LEN, TAU = Math.PI * 2;
const bus = () => [new Float32Array(N), new Float32Array(N)];
const music = bus(), drums = bus(), fx = bus(), send = bus();
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 31 - 1; };

// Add a voice: fn(time since start, sample index) → value
const add = (to, at, dur, gain, pan, fn, wet = 0) => {
  const a = Math.round(at * SR), n = Math.round(dur * SR);
  const p = (clamp(pan, -1, 1) + 1) * Math.PI / 4, l = Math.cos(p) * gain * 1.414, r = Math.sin(p) * gain * 1.414;
  for (let i = 0; i < n; i++) {
    const k = a + i;
    if (k < 0) { fn(i / SR, i); continue; }
    if (k >= N) break;
    const v = fn(i / SR, i) * Math.min(1, (n - i) / 200);
    to[0][k] += v * l; to[1][k] += v * r;
    if (wet) { send[0][k] += v * l * wet; send[1][k] += v * r * wet; }
  }
};
// State variable filter
const svf = () => {
  let a = 0, b = 0;
  return (x, f, q = 0.7) => {
    const g = Math.tan(Math.PI * Math.min(f, SR * 0.45) / SR), k = 1 / q, h = 1 / (1 + g * (g + k));
    const v3 = x - b, v1 = h * (a + g * v3), v2 = b + g * v1;
    a = 2 * v1 - a; b = 2 * v2 - b;
    return { lp: v2, bp: v1, hp: x - k * v1 - v2 };
  };
};

// ── Instruments ─────────────────────────────────────────────────────────────
const kick = (t, g = 1) => { let p = 0; add(drums, t, 0.34, 0.62 * g, 0, (s) => { p += (46 + 125 * Math.exp(-s * 38)) / SR; return Math.tanh(1.7 * Math.sin(TAU * p)) * Math.exp(-s * 9.5) + rnd() * 0.12 * Math.exp(-s * 500); }); };
const clap = (t, g = 1) => { const f = svf(); add(drums, t, 0.3, 0.48 * g, 0.05, (s) => { const e = s < 0.03 ? Math.exp(-((s * 1000) % 10) * 0.35) : Math.exp(-(s - 0.03) * 24); return f(rnd(), 1650, 1.1).bp * e; }, 0.22); };
const hat = (t, g = 1, open = false) => { const f = svf(); add(drums, t, open ? 0.2 : 0.06, 0.13 * g, 0.22, (s) => f(rnd(), 8200, 0.8).hp * Math.exp(-s * (open ? 19 : 85))); };
const shaker = (t, g) => { const f = svf(); add(drums, t, 0.09, 0.11 * g, -0.3, (s) => f(rnd(), 5600, 1.4).bp * Math.sin(Math.PI * clamp(s / 0.09))); };
const bass = (t, n, d, g = 1) => { const w = midi(n), f = svf(); let p = 0; add(music, t, d, 0.36 * g, 0, (s) => { p = (p + w / SR) % 1; const e = Math.min(1, s * 200) * Math.min(1, (d - s) * 40); return (Math.sin(TAU * p) * 0.85 + f(p * 2 - 1, 260 + 700 * Math.exp(-s * 13), 0.9).lp * 0.5) * e; }); };
const marimba = (t, n, g = 1, pan = 0, to = music) => { const w = midi(n) * TAU; add(to, t, 0.9, 0.2 * g, pan, (s) => (Math.sin(w * s) * Math.exp(-s * 6.2) + 0.42 * Math.sin(w * 3.93 * s) * Math.exp(-s * 19) + 0.1 * Math.sin(w * 9.2 * s) * Math.exp(-s * 55)) * Math.min(1, s * 900), 0.3); };
// A plucked string, for the ukulele
const pluck = (t, n, g = 1, pan = 0, d = 0.9, damp = 0.4) => {
  const L = SR / midi(n), size = Math.floor(L), buf = new Float32Array(size + 1);
  let last = 0; for (let i = 0; i < size; i++) { last = last * 0.45 + rnd() * 0.55; buf[i] = last; }
  let k = 0, z = 0;
  add(music, t, d, 0.42 * g, pan, (s) => { const j = (k + 1) % size, v = buf[k]; z = v * (1 - damp) + buf[j] * damp; buf[k] = z * 0.9945; k = j; return v * Math.min(1, (d - s) * 30); }, 0.22);
};
const strum = (t, notes, g, up, d = 0.42) => notes.forEach((n, i) => pluck(t + (up ? notes.length - 1 - i : i) * 0.011, n, g, -0.25 + i * 0.06, d));
const pad = (t, notes, d, g = 1, a = 0.25, bright = 1) => notes.forEach((n, i) => {
  for (const [det, pan] of [[-0.07, -0.7], [0.07, 0.7]]) {
    const w = midi(n + det) / SR, f = svf(); let p = (i * 0.37 + pan) % 1;
    add(music, t, d + 0.3, 0.042 * g, pan, (s) => { p = (p + w) % 1; const e = Math.min(1, s / a) * Math.min(1, (d + 0.3 - s) / 0.3); return f(p * 2 - 1, (650 + 550 * Math.min(1, s / d)) * bright, 0.6).lp * e; }, 0.35);
  }
});

// ── Sound effects ───────────────────────────────────────────────────────────
const whoosh = (t, d, { g = 1, from = 300, to = 2600, back = 500, peak = 0.55, pan = [0, 0], q = 1.1 } = {}) => {
  // `t` is when it is loudest. Two takes, panned across
  for (const side of [-1, 1]) {
    const f = svf(), n = Math.round(d * SR);
    const a = Math.round((t - d * peak) * SR);
    for (let i = 0; i < n; i++) {
      const u = i / n, e = u < peak ? (u / peak) ** 2.4 : (1 - (u - peak) / (1 - peak)) ** 1.8;
      const c = u < peak ? from * (to / from) ** (u / peak) : to * (back / to) ** ((u - peak) / (1 - peak));
      const v = f(rnd(), c, q).bp * e * 0.42 * g, k = a + i;
      if (k < 0 || k >= N) continue;
      const p = clamp(pan[0] + (pan[1] - pan[0]) * u + side * 0.35, -1, 1), l = Math.cos((p + 1) * Math.PI / 4), r = Math.sin((p + 1) * Math.PI / 4);
      fx[0][k] += v * l; fx[1][k] += v * r; send[0][k] += v * l * 0.18; send[1][k] += v * r * 0.18;
    }
  }
};
const riser = (t0, t1, g = 1) => {
  const d = t1 - t0, f = svf(); let p = 0;
  add(fx, t0, d, 0.2 * g, 0, (s) => { const u = s / d; p += 180 * 4 ** u / SR; return (f(rnd(), 500 * 14 ** u, 1.5).bp * 0.9 + Math.sin(TAU * p) * 0.12) * u ** 2.2; }, 0.25);
};
const boom = (t, g = 1) => { let p = 0; const f = svf(); add(fx, t, 1.3, 0.5 * g, 0, (s) => { p += (38 + 60 * Math.exp(-s * 12)) / SR; return Math.sin(TAU * p) * Math.exp(-s * 3.6) + f(rnd(), 900 * Math.exp(-s * 6) + 80, 0.7).lp * 0.5 * Math.exp(-s * 7); }, 0.2); };
const plop = (t, f0 = 320, g = 1, pan = 0) => { let p = 0; add(fx, t, 0.16, 0.3 * g, pan, (s) => { p += f0 * (1 + 2.1 * clamp(s / 0.09) ** 1.5) / SR; return Math.sin(TAU * p) * Math.exp(-s * 26) * Math.min(1, s * 400); }, 0.3); };
const tick = (t, g = 1, pan = 0, f0 = 2400) => { const f = svf(); add(fx, t, 0.035, 0.3 * g, pan, (s) => f(rnd(), f0, 2.4).bp * Math.exp(-s * 190) + Math.sin(TAU * f0 * 0.42 * s) * 0.24 * Math.exp(-s * 210), 0.08); };
const thud = (t, g = 1, pan = 0) => { let p = 0; const f = svf(); add(fx, t, 0.3, 0.42 * g, pan, (s) => { p += (72 + 90 * Math.exp(-s * 45)) / SR; return Math.sin(TAU * p) * Math.exp(-s * 17) + f(rnd(), 700, 0.8).lp * 0.7 * Math.exp(-s * 42); }, 0.12); };
const bell = (t, n, g = 1, pan = 0, d = 1.5) => { const w = midi(n) * TAU; add(fx, t, d, 0.13 * g, pan, (s) => (Math.sin(w * s) + 0.5 * Math.sin(w * 2.004 * s) * Math.exp(-s * 3) + 0.24 * Math.sin(w * 3.01 * s) * Math.exp(-s * 7) + 0.14 * Math.sin(w * 5.4 * s) * Math.exp(-s * 15)) * Math.exp(-s * 3.6) * Math.min(1, s * 700), 0.55); };
const sparkle = (t, g = 1, base = 84) => [0, 4, 7, 12, 16, 19].forEach((n, i) => bell(t + i * 0.045, base + n, g * (0.5 - i * 0.05), i % 2 ? 0.5 : -0.4, 1.1));
const card = (t, g = 1, pan = 0.2) => { const f = svf(), h = svf(); add(fx, t, 0.17, 0.5 * g, pan, (s) => (f(rnd(), 1150 - s * 3500, 1.2).bp + h(rnd(), 380, 1).bp * 0.8) * Math.exp(-s * 27) * Math.min(1, s * 220), 0.12); };
const motor = (t0, t1, g, shape) => { const f = svf(), h = svf(); let p = 0, q = 0; add(fx, t0, t1 - t0, 0.13 * g, 0.1, (s) => { const [rev, vol] = shape(t0 + s); p = (p + rev / SR) % 1; q = (q + rev * 0.5 / SR) % 1; const x = (p < 0.3 ? 1 : -0.35) + (q < 0.5 ? 0.35 : -0.35) + rnd() * 0.25; return (f(x, 420 + rev * 5, 0.9).lp + h(x, 1500, 1.6).bp * 0.22) * vol; }); };

// ── Harmony ─────────────────────────────────────────────────────────────────
const C = { F: [41, [57, 60, 64, 67]], G: [43, [55, 59, 62, 69]], Em: [40, [55, 59, 62, 64]], Am: [45, [57, 60, 64, 67]], C: [36, [55, 60, 64, 67]], Dm: [38, [57, 60, 62, 65]], Gs: [43, [55, 60, 62, 67]] };
const SONG = [[0, "F"], [2.5, "Gs"], [4.5, "F"], [6.5, "G"], [8.5, "Em"], [10.5, "Am"], [12.5, "Gs"], [13.5, "F"], [15.5, "G"], [17.5, "Gs"], [18, "F"], [20, "G"], [22, "Em"], [24, "Am"], [26, "Gs"], [27, "C"], [29, "Am"], [30.5, "Gs"], [31, "C"], [33, "G"], [34, "F"], [36, "G"], [38, "Am"], [39, "Gs"], [40, "F"], [41, "C"], [44, "C"]];
const chordAt = (t) => C[SONG.findLast(([a]) => a <= t + 1e-6)[1]];
// How much of the band plays: [from, kick, clap, hats, bass, plucks, marimba]
const BAND = [
  [0, 0, 0, 0, 0, 0, 0], [4.5, 1, 0, 0.7, 1, 0.8, 0.5], [6.5, 1, 1, 1, 1, 1, 0.8], [12.5, 1, 1, 1, 0.8, 1, 1], [13, 0, 0, 0.5, 0, 0, 0],
  [13.5, 1, 1, 1, 1, 1, 1], [17.5, 0, 0, 0.6, 0.5, 0, 0.5], [18, 1, 1, 1, 1, 1, 1], [26, 0.9, 0, 0.6, 0.7, 0.5, 0.6], [26.5, 0, 0, 0, 0, 0, 0.5],
  [27, 0.7, 0, 0.4, 0.8, 0.6, 0.5], [28.5, 1, 0.8, 0.8, 0.9, 0.9, 0.7], [30.5, 0, 0, 0, 0, 0, 0], [31, 1, 1, 1, 1, 1, 1], [33.5, 0.6, 0.6, 0.6, 0.6, 0.5, 0.7],
  [34, 1, 1, 1, 1, 1, 1], [39, 0, 0, 0.3, 0, 0, 0], [40, 0.8, 0, 0.5, 0.8, 0.9, 0.8], [41, 1, 0.7, 0.7, 0.8, 0.8, 0.7], [42.5, 0, 0, 0, 0, 0, 0],
];
const TUNE = [0, null, null, 2, null, null, 3, null, 1, null, 2, 4, null, 3, null, 1];
const kicks = [];
for (let step = 0; step < LEN * 8; step++) {
  const t = step / 8, on8 = step % 2 === 0, on4 = step % 4 === 0;
  const [, k, c, h, b, p, m] = BAND.findLast(([a]) => a <= t + 1e-6);
  const [low, notes] = chordAt(t);
  const beat = Math.floor(step / 4);
  if (k && on4) { kick(t, k); kicks.push(t); }
  if (c && on4 && beat % 2 === 1) clap(t, c);
  if (h) { shaker(t, h * (step % 4 === 2 ? 1 : 0.5)); if (step % 4 === 2) hat(t, h, true); else hat(t, h * 0.45); }
  if (b && [0, 3, 6, 8, 10, 11, 14].includes(step % 16)) bass(t, low + (step % 16 === 11 || step % 16 === 6 ? 12 : 0), step % 16 === 0 ? 0.32 : 0.2, b * 0.95);
  if (p && [2, 4, 7, 10, 12, 15].includes(step % 16)) strum(t, notes.map((n) => n + 12), p * (step % 8 === 4 ? 0.62 : 0.42), step % 4 !== 0);
  const q = TUNE[step % 16];
  if (m && q !== null) { const n = [...notes, notes[0] + 12][q] + 12; marimba(t, n, m * 0.8, q % 2 ? 0.35 : -0.3); if (t >= 31) marimba(t, n + 12, m * 0.25, 0); }
}
SONG.slice(0, -1).forEach(([t, name], i) => pad(t, C[name][1], Math.min(SONG[i + 1][0], 43.2) - t, t < 4 || t >= 40 ? 1.7 : 1.15, t < 1 ? 0.7 : 0.12, t < 4 ? 0.8 : 1.25));
// The five-note signature, at the logo and again at the end
const sign = (t, gap) => [72, 76, 79, 84, 86].forEach((n, i) => { marimba(t + i * gap, n, 1.15, -0.3 + i * 0.15); pluck(t + i * gap, n, 0.7, 0.3 - i * 0.15, 1.2); });
sign(0.98, 0.125);
sign(39.98, 0.125);
[60, 67, 72, 76, 79, 84].forEach((n, i) => { marimba(41 + i * 0.02, n, 0.9, i * 0.12 - 0.3); pluck(41 + i * 0.022, n, 0.7, 0.3 - i * 0.12, 2.6, 0.3); });
[60, 67, 72, 79].forEach((n, i) => { marimba(42.5 + i * 0.03, n, 0.7); pluck(42.5 + i * 0.03, n, 0.6, 0, 1.4, 0.3); });

// ── What happens on screen ──────────────────────────────────────────────────
// Chocolate drops in, splits into beads, sets into letters
plop(0.08, 170, 1.3); thud(0.1, 0.5);
whoosh(0.42, 0.5, { g: 0.5, to: 1500 });
for (let i = 0; i < 8; i++) plop(0.6 + i * 0.035, 260 + i * 38, 0.5, i * 0.2 - 0.7);
sparkle(1.62, 0.9);
// Melts into the phone, spins, wakes
whoosh(2.72, 0.7, { g: 0.7, from: 160, to: 1100 }); thud(3.1, 0.7);
riser(3.1, 4.46, 0.9);
whoosh(3.78, 1.1, { g: 1, to: 2200, pan: [0.5, -0.5] });
boom(4.5, 0.55); bell(4.4, 84, 0.7); bell(4.5, 91, 0.6);
for (let i = 0; i < 9; i++) plop(4.62 + i * 0.045, 300 + (i * 97) % 330, 0.55, (i % 5) * 0.2);
whoosh(5.45, 0.9, { g: 0.35, from: 500, to: 1900, pan: [-0.5, -0.4] });
// Typing
tick(6.06, 1, -0.4, 1700);
for (let i = 0; i < 13; i++) tick(6.32 + (i + 0.5) * (1.14 / 13), 0.75 + (i * 7 % 5) * 0.07, -0.45, 2100 + (i * 331) % 900);
for (let i = 0; i < 15; i++) tick(6.3 + i * 0.062, 0.3, 0.35, 3200);
tick(7.82, 1.2, -0.4, 1500);
whoosh(8.16, 0.55, { g: 0.9, to: 2400, pan: [0.6, 0.1] }); plop(8.1, 200, 1, 0.3); bell(8.16, 79, 0.5, -0.4);
tick(8.7, 1, -0.4, 1700); whoosh(8.86, 0.4, { g: 0.4, pan: [-0.4, 0] });
// The flavor wipe
tick(9.86, 1, -0.4, 1700); whoosh(10.12, 0.6, { g: 1, from: 500, to: 3400, pan: [0.8, -0.2] }); sparkle(10.22, 0.5, 79);
tick(10.94, 1.5, -0.4, 1300); plop(11.02, 240, 0.8, -0.4);
bell(11.8, 79, 0.7, -0.4); bell(11.88, 84, 0.7, -0.4);
whoosh(11.95, 0.45, { g: 0.5 }); thud(12.12, 0.6, -0.4);
bell(12.2, 88, 0.6, 0.4); bell(12.28, 91, 0.6, 0.4); plop(12.2, 380, 0.6, 0.4);
bell(12.72, 88, 0.6, 0.4); bell(12.8, 93, 0.6, 0.4); plop(12.72, 420, 0.6, 0.4);
// The whip, then the bakery line
riser(12.7, 13.42, 0.9); whoosh(13.4, 0.62, { g: 2, from: 400, to: 5200, back: 300, peak: 0.6, pan: [0.9, -0.9] }); boom(13.5, 0.7);
for (const [t, n] of [[13.98, 79], [14.72, 81], [15.42, 84]]) { plop(t, 210, 1, 0.4); bell(t + 0.12, n + 5, 0.6, 0.5); whoosh(t + 0.12, 0.36, { g: 0.35, from: 900, to: 3000 }); }
card(15.52, 0.7); card(15.68, 0.6);
card(16.5, 0.8, 0.3); thud(16.72, 0.9, 0.4); card(16.9, 0.9, 0.4); tick(16.98, 1.3, 0.4, 1100);
// The ride
riser(17.3, 18, 0.6); whoosh(17.85, 0.9, { g: 0.9, pan: [-0.4, 0.4] }); boom(18, 0.45);
motor(17.05, 26, 1, (t) => {
  const u = clamp((t - 17.1) / 0.9), end = clamp((25.35 - t) / 0.9);
  return [38 + 62 * u ** 0.7 * (0.5 + 0.5 * end) + 9 * Math.sin(t * 2.1) + 5 * Math.sin(t * 5.3), (0.35 + 0.65 * u) * (t < 18.8 ? 1 : Math.max(0.3, 1 - (t - 18.8) * 0.9)) * clamp((t - 17.05) / 0.15) * clamp((25.95 - t) / 0.5)];
});
whoosh(18.62, 0.55, { g: 0.55, pan: [-0.9, -0.4] }); plop(19.1, 340, 0.7, 0.05);
bell(19.42, 84, 0.35, 0.1);
tick(25.35, 0.9, 0.2, 1200); whoosh(25.84, 0.5, { g: 0.6, from: 400, to: 1800, pan: [0.3, 0] }); thud(26.08, 0.9);
bell(26.06, 79, 0.8, -0.4); bell(26.16, 84, 0.8, -0.4); bell(26.26, 88, 0.8, -0.4);
whoosh(26.62, 0.8, { g: 1, to: 2300 });
// The box
whoosh(27.4, 0.7, { g: 0.6, from: 200, to: 1300 });
card(27.84, 0.6); whoosh(28.18, 0.62, { g: 0.9, from: 300, to: 2300, pan: [0, 0.6] }); thud(28.52, 1.5, 0.2); card(28.55, 0.8);
whoosh(29.1, 0.4, { g: 0.7, from: 1500, to: 5200, back: 2600, q: 2, pan: [0.5, -0.1] }); whoosh(29.4, 0.5, { g: 0.5, from: 700, to: 3000, pan: [0.3, -0.6] });
card(29.42, 1.1, -0.1); card(29.5, 1.1, 0.5); card(29.64, 0.8, 0.1); card(29.72, 0.8, 0.4);
riser(29.9, 31, 1); whoosh(30.82, 0.9, { g: 0.9, from: 200, to: 2600 });
boom(31, 0.7); sparkle(31.02, 1, 84);
// The slice
whoosh(32.34, 0.5, { g: 0.5 }); whoosh(32.52, 0.3, { g: 0.7, from: 2200, to: 6500, back: 4000, q: 3, pan: [0.2, 0.4] }); bell(32.5, 96, 0.35, 0.3); thud(33.0, 0.5, 0.4);
for (let i = 0; i < 3; i++) plop(32.38 + i * 0.16, 300 + i * 70, 0.65, -0.5);
whoosh(33.78, 0.45, { g: 0.6, from: 400, to: 2000, pan: [0.6, 0.2] }); thud(33.94, 0.6, 0.2);
// The table: cards arrive one after another
whoosh(34.32, 0.65, { g: 1.1, to: 2700, pan: [0.4, -0.5] }); boom(34, 0.45);
[34.56, 34.66, 34.78, 34.76, 34.86, 34.94, 34.98].forEach((t, i) => { plop(t, 250 + i * 45, 0.6, i * 0.22 - 0.6); tick(t + 0.04, 0.6, i * 0.22 - 0.6, 1300); });
thud(34.9, 0.8);
tick(35.25, 0.6, 0.7); plop(36.4, 330, 0.5, 0.7); bell(35.3, 84, 0.4, -0.7);
for (let i = 0; i < 16; i++) tick(35.1 + 1.4 * (1 - Math.sqrt(1 - i / 16)), 0.3, 0.35, 2800);
for (const t of [35.7, 36.95, 38.2]) { tick(t, 0.9, 0.7, 1500); bell(t + 0.05, 91, 0.25, 0.7); }
// Lights out, everything tumbles back into the logo
for (let i = 0; i < 8; i++) tick(38.94 + i * 0.024, 0.8, i * 0.25 - 0.8, 900);
riser(38.9, 40, 0.9); whoosh(39.72, 0.9, { g: 1.4, from: 250, to: 3000, back: 400 });
for (let i = 0; i < 8; i++) plop(39.86 + i * 0.045, 200 + i * 44, 0.6, i * 0.22 - 0.75);
boom(40, 0.55); sparkle(40.3, 1, 84);
sparkle(42.5, 0.6, 79);

// ── Mix ─────────────────────────────────────────────────────────────────────
// The music dips a little under every kick
const duck = new Float32Array(N).fill(1);
for (const k of kicks) for (let i = 0, a = Math.round(k * SR); i < SR * 0.26 && a + i < N; i++) duck[a + i] = Math.min(duck[a + i], 0.5 + 0.5 * (i / (SR * 0.26)) ** 0.8);
// A small, warm room
const room = bus();
[0, 1].forEach((c) => {
  const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((n) => ({ b: new Float32Array(Math.round((n + c * 23) * 1.6)), i: 0, z: 0 }));
  const alls = [225, 556, 441].map((n) => ({ b: new Float32Array(n + c * 23), i: 0 }));
  for (let k = 0; k < N; k++) {
    let v = 0;
    const x = (send[c][k] * 0.8 + send[1 - c][k] * 0.2) * 0.16;
    for (const m of combs) { const y = m.b[m.i]; m.z = y * 0.68 + m.z * 0.32; m.b[m.i] = x + m.z * 0.79; m.i = (m.i + 1) % m.b.length; v += y; }
    for (const m of alls) { const y = m.b[m.i]; m.b[m.i] = v + y * 0.5; m.i = (m.i + 1) % m.b.length; v = y - v * 0.5; }
    room[c][k] = v;
  }
});
const mix = [0, 1].map((c) => {
  const o = new Float32Array(N);
  let lp = 0;
  for (let k = 0; k < N; k++) {
    const t = k / SR;
    const v = music[c][k] * duck[k] * 1.05 + drums[c][k] * 0.8 + fx[c][k] * 1.05 + room[c][k] * 0.9;
    lp += (v - lp) * (TAU * 24 / SR); // no rumble below hearing
    o[k] = (v - lp) * clamp((44 - t) / 0.7);
  }
  return o;
});
const save = (path, gain) => {
  // Look 4 ms ahead and hold the peaks under -1.4 dB
  const top = 0.85, look = 192, need = new Float32Array(N);
  for (let k = 0; k < N; k++) need[k] = Math.min(1, top / Math.max(1e-9, Math.abs(mix[0][k] * gain), Math.abs(mix[1][k] * gain)));
  const low = new Float32Array(N); // lowest gain needed in the next 4 ms
  for (let k = N - 1, q = []; k >= 0; k--) { while (q.length && need[q.at(-1)] >= need[k]) q.pop(); q.push(k); while (q[0] > k + look) q.shift(); low[k] = need[q[0]]; }
  const buf = Buffer.alloc(44 + N * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write("WAVEfmt ", 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write("data", 36); buf.writeUInt32LE(N * 4, 40);
  let g = 1;
  for (let k = 0; k < N; k++) {
    g += (low[k] - g) * (low[k] < g ? 0.03 : 0.0002);
    for (const c of [0, 1]) buf.writeInt16LE(Math.round(clamp(mix[c][k] * gain * g, -top, top) * 32767), 44 + k * 4 + c * 2);
  }
  writeFileSync(path, buf);
};
const loudness = (path) => +spawnSync("ffmpeg", ["-hide_banner", "-i", path, "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8" }).stderr.match(/I:\s+(-?[\d.]+) LUFS/g).at(-1).match(/-?[\d.]+/)[0];
mkdirSync(dirname(out), { recursive: true });
let gain = 0.8;
for (let i = 0; i < 4; i++) {
  save(out, gain);
  const I = loudness(out);
  console.log(`${I} LUFS at gain ${gain.toFixed(2)}`);
  if (Math.abs(I + 14) < 0.25) break;
  gain *= 10 ** ((-14 - I) / 20);
}
