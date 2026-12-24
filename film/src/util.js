// Timing helpers. Everything in the film is a pure function of time, so any
// frame can be drawn on its own and frames can be rendered in parallel.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const TAU = Math.PI * 2;

export const E = {
  lin: (x) => x,
  in2: (x) => x * x,
  out2: (x) => 1 - (1 - x) ** 2,
  in3: (x) => x ** 3,
  out3: (x) => 1 - (1 - x) ** 3,
  io3: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  io2: (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2),
  ioS: (x) => 0.5 - Math.cos(Math.PI * x) / 2,
  out5: (x) => 1 - (1 - x) ** 5,
  io5: (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2),
  back: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2,
};

// 0 → 1 between a and b seconds
export const seg = (t, a, b, e = E.io3) => e(clamp((t - a) / (b - a)));

// 0 → 1 with overshoot. f: wobbles per second, z: how fast they die out
export const spring = (t, f = 2, z = 0.5) => {
  if (t <= 0) return 0;
  const w = TAU * f;
  const d = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t));
};

// Keyframes: [[time, value, ease into this key], …]; values are numbers or arrays
export const keys = (t, ks) => {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t < ks[i][0]) {
      const [a, va] = ks[i - 1];
      const [b, vb, e] = ks[i];
      const k = seg(t, a, b, e ?? E.io3);
      return Array.isArray(va) ? mix(va, vb, k) : lerp(va, vb, k);
    }
  }
  return ks.at(-1)[1];
};

export const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Smooth noise, about -1 to 1
export const noise = (x, y = 0, z = 0) =>
  (Math.sin(x * 1.7 + y * 2.3 + z * 1.1) +
    Math.sin(x * 3.1 - y * 1.9 + z * 2.7 + 1.3) * 0.6 +
    Math.sin(-x * 4.7 + y * 5.3 - z * 3.9 + 4.1) * 0.4) / 2;

export const BRAND = {
  bg: "#f7f4f2",
  choc: "#3f2721",
  dark: "#3b1d16",
  gold: "#c69551",
  caramel: "#6f3612",
  berry: "#c2244f",
  cream: "#fef1e3",
  ink: "#1f1512",
  muted: "#8b7d77",
};
