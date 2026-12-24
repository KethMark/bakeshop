// Where the bento cards sit. The end of the film melts these same shapes.
const m = 70;
const g = 24;
const W = 1920 - m * 2;
const A = 470;
const rx = m + A + g;
const rw = W - A - g;
const H1 = 312;
const y2 = m + H1 + g;
const t1 = 530, t2 = 430;
const q = (rw - g * 3) / 4;
const r = 36;
export const CARDS = [
  { x: m, y: m, w: A, h: H1 * 2 + g, r }, // cake
  { x: rx, y: m, w: t1, h: H1, r }, // live tracking
  { x: rx + t1 + g, y: m, w: t2, h: H1, r }, // baked this morning
  { x: rx + t1 + t2 + g * 2, y: m, w: rw - t1 - t2 - g * 2, h: H1, r }, // Sugar
  { x: rx, y: y2, w: q, h: H1, r }, // custom cake
  { x: rx + (q + g), y: y2, w: q, h: H1, r }, // ways to pay
  { x: rx + (q + g) * 2, y: y2, w: q, h: H1, r }, // size of the menu
  { x: rx + (q + g) * 3, y: y2, w: q, h: H1, r }, // order again
];
export const STRIP = { x: m, y: y2 + H1 + g, w: W, h: 1080 - m - (y2 + H1 + g), r: 44 };

// Where the camera stands around the cake box when the town hands over to the
// close-up: turn, height, distance (in box units) and shift on screen
export const HAND = { phi: 0.6, theta: 0.52, D: 25, shift: [150, -10] };
export const orbit = (phi, theta, D) => [-Math.sin(phi) * Math.cos(theta) * D, Math.sin(theta) * D, Math.cos(phi) * Math.cos(theta) * D];
