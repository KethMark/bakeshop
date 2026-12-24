// What the phone shows: the real shop at phone width, redrawn from site.json
// (measured by capture.mjs). Shop units are 390 wide; the phone is 393 × 852.
import { BRAND, E, clamp, lerp, seg } from "./util.js";
import { label, rr } from "./text.js";
import { icon } from "./icons.js";
import { LOGO_H, LOGO_W } from "./logo.js";
import { SHOP_FONT, between, paint } from "./paint.js";

export const SW = 393;
export const SH = 852;
const TOP = 54; // the phone's own status bar
const Z = SW / 390;
const VH = (SH - TOP) / Z; // how much of the shop fits under the status bar
const INK = "#0a0a0a";

export const MENU = {
  24: ["Ube Coconut Cake", 780], 2: ["Classic Chocolate Fudge Cake", 800], 3: ["Mango Cream Cake", 850],
  4: ["Strawberry Shortcake", 750], 5: ["Red Velvet Cake", 950], 17: ["Matcha Cream Cake", 860],
  52: ["Classic Egg Tart", 600], 32: ["Ube Cheese Cupcake", 520], 33: ["Red Velvet Cupcake", 220],
  34: ["Strawberry Swirl Cupcake", 340], 40: ["Matcha Cupcake", 100], 54: ["Mango Tart", 650],
  46: ["Birthday Sprinkle Cupcake", 320], 13: ["Cookies and Cream Cake", 870],
};
const LIST = [24, 4, 33, 3];

export const QUERY = "birthday cake";
export const TYPE = [6.32, 7.46];
const typed = (t) => QUERY.slice(0, Math.floor(clamp((t - TYPE[0]) / (TYPE[1] - TYPE[0])) * QUERY.length + 0.001));

// What happens when. The sounds in audio.mjs sit on these moments. Screens swap
// halfway between two frames, so motion blur never mixes two of them
const cut = (frame) => (frame + 0.5) / 60;
export const T = {
  scroll: [4.74, 5.28], tapSearch: 5.52, open: 5.58, tapField: 6.06, keys: [6.08, 6.34],
  smart: 7.82, load: cut(474), found: cut(491), tapCake: 8.7, cake: 8.76,
  down: [9.34, 9.8], flick: [9.87, 10.07], tapUbe: 10.14, ube: cut(612), toButtons: [10.54, 10.86],
  buy: 10.94, order: cut(680), land: 12.14,
};
// The shop's scroll positions. Each keeps the round chat button clear of any text
const LIST_AT = 596;
const ROW_AT = 1273;
const FLICK = 960; // five cards along
const BUY_AT = 526;

export function touch(x, px, py, t, at, { to, until, from = 0.2, fade = 0.24 } = {}) {
  const p = t - at;
  const hold = until ? until - at : 0;
  if (p < -from || p > hold + 0.3) return;
  const q = Math.max(0, p - hold);
  const a = clamp((p + from) / (from * 0.6)) * (1 - clamp((q - 0.06) / fade));
  const r = p < 0 ? lerp(24, 17, E.io2(clamp((p + from) / from))) : lerp(17, until ? 24 : 32, E.out3(clamp(q / 0.3)));
  const cx = to ? lerp(px, to, E.io2(clamp(p / hold))) : px;
  x.save();
  x.globalAlpha = a * 0.42;
  x.beginPath();
  x.arc(cx, py, r, 0, 7);
  x.fillStyle = "#4a3f3b";
  x.fill();
  x.restore();
}

const KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
function keyboard(x, t, y) {
  x.save();
  x.translate(0, y);
  rr(x, 0, 0, SW, 330, 0, "#d1d3d9");
  const n = typed(t).length;
  const last = n ? QUERY[n - 1] : "";
  const age = t - (TYPE[0] + ((TYPE[1] - TYPE[0]) * n) / QUERY.length);
  const key = (kx, ky, w, fill = "#fff", h = 42) => {
    rr(x, kx, ky + 1, w, h, 5, "#898a8d");
    rr(x, kx, ky, w, h, 5, fill);
  };
  const cap = (s, kx, ky, size = 22, color = "#000") => label(x, s, kx, ky, { size, weight: 400, align: "center", color });
  let pop;
  KEYS.forEach((row, r) => {
    const off = [3, 22.5, 61.5][r];
    [...row].forEach((c, i) => {
      const kx = off + i * 39;
      key(kx, 10 + r * 54, 33);
      cap(c, kx + 16.5, 38 + r * 54, 23);
      if (c === last && age < 0.085 && t < TYPE[1] + 0.09) pop = [c, kx, 10 + r * 54];
    });
  });
  key(3, 118, 44, "#abb0ba");
  icon(x, "arrow-big-up", 25, 139, 23, "#000", 1.6);
  key(346, 118, 44, "#abb0ba");
  icon(x, "backspace", 368, 139, 23, "#000", 1.6);
  key(3, 172, 91, "#abb0ba");
  cap("123", 48.5, 198.5, 16);
  key(100, 172, 193, last === " " && age < 0.085 ? "#e4e5e9" : "#fff");
  cap("space", 196.5, 198.5, 16);
  key(299, 172, 91, "#007aff");
  cap("search", 344.5, 198.5, 16, "#fff");
  rr(x, SW / 2 - 67, 287, 134, 5, 2.5, "#000");
  if (pop) {
    x.shadowColor = "rgba(0,0,0,.3)";
    x.shadowBlur = 9;
    rr(x, pop[1] - 9, pop[2] - 58, 51, 62, 11, "#fff");
    x.shadowBlur = 0;
    x.shadowColor = "transparent";
    rr(x, pop[1], pop[2] - 8, 33, 50, 5, "#fff");
    cap(pop[0], pop[1] + 16.5, pop[2] - 18, 36);
  }
  x.restore();
}

export function makeScreen({ logo, photos, storefront, site }) {
  let word = 1; // how much of the wordmark in the header is showing
  const art = {
    photos,
    storefront,
    logo(x, o) {
      x.save();
      if (word < 1) { x.beginPath(); x.rect(o.x + (word > 0 ? 0 : 1e4), o.y - 4, o.w * lerp(0.32, 1, word), o.h + 8); x.clip(); }
      x.translate(o.x + o.w / 2, o.y + o.h / 2);
      x.scale(o.h / LOGO_H, o.h / LOGO_H);
      logo.flat(x, {});
      x.restore();
    },
  };

  // --- the list of treats, made from one measured card
  const [H1, H2] = [913, 1216];
  const cardOps = (() => {
    // Keep only the left card, with its clips intact, and without the "New" badge
    const out = [];
    let depth = 0, keep = false;
    for (const o of between(site.home, 900, 1200)) {
      if (depth === 0) keep = o.x < 190 && !(o.k === "text" && o.s === "New") && !(o.k === "box" && o.y > 920 && o.y < 930 && o.x < 100);
      if (o.k === "end") depth--;
      if (o.k === "clip" || o.k === "alpha") depth++;
      if (keep) out.push(o);
    }
    return out;
  })();
  const home = [
    between(site.home, 0, 600), between(site.home, 600, 780), between(site.home, 780, 900),
    ...LIST.map((id, i) => cardOps.map((o) => {
      if (o.k === "end") return o;
      const m = { ...o, x: o.x + (i % 2) * 187, y: o.y + (i > 1 ? H2 - H1 : 0) };
      if (o.k === "img") m.src = id;
      if (o.k === "text" && o.w === 600) m.s = o.size === 16 ? `₱${MENU[id][1]}` : MENU[id][0];
      return m;
    })),
  ];

  const inShop = (x, fn) => { x.save(); x.translate(0, TOP); x.scale(Z, Z); fn(); x.restore(); };

  const statusBar = (x, color) => {
    label(x, "9:41", 54, 40, { size: 16.5, weight: 600, align: "center", color });
    x.fillStyle = color;
    for (let i = 0; i < 4; i++) { x.beginPath(); x.roundRect(301 + i * 5, 36 - i * 2.6, 3.4, 4 + i * 2.6, 1); x.fill(); }
    x.strokeStyle = color; x.lineWidth = 2.4; x.lineCap = "butt";
    for (const r of [3, 7]) { x.beginPath(); x.arc(333, 40, r + 1.5, -Math.PI * 0.75, -Math.PI * 0.25); x.stroke(); }
    rr(x, 347, 29, 23, 11.5, 3.5, color);
    rr(x, 371.5, 33, 1.8, 4, 1, color);
  };

  // One page of the shop: the dark strip, the header that sticks, the chat button
  function page(x, { content, scroll = 0, header = site.header, show = 1, fab = 1, foot }) {
    x.fillStyle = "#fff";
    x.fillRect(0, 0, SW, SH);
    inShop(x, () => {
      x.save();
      x.beginPath(); x.rect(0, 0, 390, VH + 2); x.clip();
      x.translate(0, -scroll);
      content(x, scroll);
      if (foot) paint(x, foot, art);
      x.restore();
      x.save();
      x.globalAlpha *= show;
      x.save();
      x.beginPath(); x.rect(0, -1, 390, 60); x.clip();
      x.translate(0, -scroll);
      paint(x, site.bar, art);
      x.restore();
      x.translate(0, -Math.min(scroll, 32));
      paint(x, header, art);
      x.restore();
      if (fab > 0) {
        x.save();
        x.translate(350, 804 - 844 + VH);
        x.scale(fab, fab);
        x.translate(-350, -804);
        paint(x, site.fab, art);
        x.restore();
      }
    });
    // The strip's colour runs up behind the clock until it has scrolled away
    const light = seg(scroll, 14, 32, E.lin);
    x.save();
    x.globalAlpha *= show;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, SW, TOP + 0.5);
    x.globalAlpha *= 1 - light;
    x.fillStyle = BRAND.dark;
    x.fillRect(0, 0, SW, TOP + 2); // past the white, so no thin line shows between them
    x.restore();
    return light * show + (1 - show);
  }

  const enter = (x, t, at, fn, dy = 22, d = 0.4) => {
    const p = seg(t, at, at + d, E.out3);
    if (p <= 0) return;
    x.save();
    x.globalAlpha *= clamp(p * 1.3);
    x.translate(0, (1 - p) * dy);
    fn();
    x.restore();
  };

  const homePage = (x, t) => {
    const scroll = lerp(0, LIST_AT, seg(t, ...T.scroll, E.io2));
    word = t < 4.56 ? 0 : seg(t, 4.56, 4.78, E.out3);
    const light = page(x, {
      scroll,
      show: seg(t, 4.38, 4.56, E.out2),
      fab: seg(t, 4.7, 5.0, E.back),
      content: () => home.forEach((ops, i) => enter(x, t, [4.42, 4.52, 4.6, 4.64, 4.7, 4.76, 4.82][i], () => paint(x, ops, art))),
    });
    word = 1;
    return light;
  };

  const productPage = (x, id, scroll, slide = 0) => {
    const content = () => {
      paint(x, site[`p${id}`], art);
      if (id === 2 && scroll > 500) {
        x.save();
        x.beginPath(); x.rect(16, 1570, 358, 320); x.clip();
        x.translate(-slide, 0);
        paint(x, site.row, art);
        x.restore();
        // The little scroll bar under the cards
        rr(x, 17 + (slide / 4032) * 358, 1895, 32, 7, 3.5, "#e5e5e5");
      }
    };
    return page(x, { scroll, content, foot: id === 2 && scroll > 700 ? site.footer : null });
  };

  // Buy now fades a little under the finger, and nothing else
  const buyPage = (x, t) => {
    const scroll = lerp(0, BUY_AT, seg(t, ...T.toButtons, E.io2));
    const dim = 1 - 0.35 * seg(t, T.buy - 0.02, T.buy + 0.05, E.out2);
    const b = site.p24.findIndex((o) => o.k === "text" && o.s === "Buy now");
    const light = page(x, {
      scroll,
      content: () => {
        paint(x, site.p24, art, (o) => {
          if (dim < 1 && (o === site.p24[b] || (o.k === "box" && o.f === BRAND.dark))) return null;
          return o;
        });
        if (dim < 1) {
          x.save();
          x.globalAlpha *= dim;
          paint(x, site.p24.filter((o, i) => i === b || (o.k === "box" && o.f === BRAND.dark)), art);
          x.restore();
        }
      },
    });
    return light;
  };

  // A little lower than measured: the phone is shorter than the page here, and its
  // round corner would cut through the line under the logo
  const orderFoot = site["order-footer"].map((o) => ("y" in o ? { ...o, y: o.y + 20 } : o));
  const orderPage = (x, t) => {
    // The check gives a little jump on the bells, and again as the cake lands
    const hop = (p, g) => (p > 0 ? g * Math.exp(-p * 7) * Math.sin(p * 17) : 0);
    const pop = 1 + hop(t - 11.8, 0.12) + hop(t - T.land, 0.2);
    const ring = site.order.find((o) => o.k === "svg" && o.w === 64);
    return page(x, {
      header: site["header-in"],
      content: () => paint(x, site.order, art, (o) => (o === ring && pop !== 1 ? { ...o, x: o.x + 32 - 32 * pop, y: o.y + 32 - 32 * pop, w: 64 * pop, h: 64 * pop } : o)),
      foot: orderFoot,
    });
  };

  // --- smart search
  // The page behind it, blurred once and kept
  const behind = {};
  const blurred = (name, draw) => {
    if (behind[name]) return behind[name];
    const make = () => Object.assign(document.createElement("canvas"), { width: SW, height: SH });
    const a = make(), b = make();
    const g = a.getContext("2d");
    draw(g);
    const h = b.getContext("2d");
    h.filter = "blur(8px)";
    // Past the edges too, so they do not fade
    h.drawImage(a, -12, -12, SW + 24, SH + 24);
    h.drawImage(a, 0, 0);
    return (behind[name] = b);
  };

  function dialog(x, t) {
    // The shop blurs first, then the card comes: names never sit on names
    const inn = seg(t, T.open + 0.1, T.open + 0.28, E.out3);
    const out = seg(t, T.cake, T.cake + 0.1, E.io2);
    const lift = seg(t, T.cake + 0.06, T.cake + 0.22, E.io2);
    const a = seg(t, T.open, T.open + 0.1, E.lin) * (1 - lift);
    if (a <= 0) return;
    x.save();
    x.globalAlpha = a;
    x.imageSmoothingQuality = "high";
    const next = seg(t, T.cake, T.cake + 0.12, E.io2);
    if (next < 1) x.drawImage(blurred("list", (g) => homePage(g, T.open)), 0, 0, SW, SH);
    if (next > 0) {
      x.globalAlpha = a * next;
      x.drawImage(blurred("cake", (g) => productPage(g, 2, 0)), 0, 0, SW, SH);
      x.globalAlpha = a;
    }
    x.fillStyle = "rgba(0,0,0,.3)";
    x.fillRect(0, 0, SW, SH);
    x.restore();
    if (out >= 1) return;

    const q = typed(t);
    const name = !q ? "open" : t < T.load ? "typing" : t < T.found ? "loading" : "results";
    // The card grows and shrinks with what is in it, and stays above the keys
    const kb = seg(t, ...T.keys, E.out3) * (1 - seg(t, 7.86, 8.08, E.io2));
    const tall = t < T.load ? lerp(552, 400, seg(t, TYPE[0] + 0.08, TYPE[0] + 0.26, E.io3)) : lerp(400, 552, seg(t, T.load, T.load + 0.2, E.io3));
    const room = (SH - 300 * kb - TOP) / Z - 16 - 10;
    const H = Math.min(tall, room, 552);
    const ops = site[name];
    inShop(x, () => {
      const s = lerp(0.95, 1, inn) * lerp(1, 0.96, out);
      x.globalAlpha *= clamp(inn * 1.5) * (1 - out);
      x.translate(195, 16 + H / 2);
      x.scale(s, s);
      x.translate(-195, -16 - H / 2);
      const bottom = 16 + H;
      paint(x, ops, art, (o) => {
        if (o === ops[0]) return { ...o, h: H };
        if (o.k === "clip" && o.x <= 20 && o.w >= 350 && o.y + o.h > bottom - 4) return { ...o, h: Math.max(0, bottom - (o.x === 16 ? 0 : 4) - o.y) };
        if (o.k === "text" && q && t < T.load) {
          if (o.s === QUERY) return { ...o, s: q };
          if (o.s.startsWith("Find treats for")) return { ...o, s: `Find treats for “${q.trim()}”` };
        }
        return o;
      });
      // The caret
      if (kb > 0.5 && (t < TYPE[1] + 0.1 || (t * 1.9) % 1 < 0.5)) {
        const f = site.typing.find((o) => o.s === QUERY);
        x.font = `${f.w} ${f.size}px "${SHOP_FONT}"`;
        rr(x, f.x + (q ? x.measureText(q).width + 1 : 0), f.y - 14.5, 1.2, 19, 0.6, INK);
      }
    });
    if (kb > 0) keyboard(x, t, lerp(SH + 60, SH - 300, kb));
  }

  return (x, t) => {
    x.save();
    x.fillStyle = "#0d0807";
    x.fillRect(0, 0, SW, SH);
    // The mark sits on the dark screen, then slips up into the header
    const fly = seg(t, 4.2, 4.56, E.io3);
    const open = seg(t, 4.18, 4.5, E.in2);
    let light = 1;
    if (open > 0) {
      x.save();
      x.beginPath();
      x.arc(SW / 2, SH / 2, open * 520, 0, 7);
      x.clip();
      if (t < T.cake) light = homePage(x, t);
      else if (t < T.ube) light = lerp(1, productPage(x, 2, lerp(0, ROW_AT, seg(t, ...T.down, E.io2)), FLICK * seg(t, ...T.flick, E.out3)), seg(t, T.cake, T.cake + 0.12));
      else if (t < T.order) light = buyPage(x, t);
      else light = orderPage(x, t);
      if (t > T.open && t < T.cake + 0.3) dialog(x, t);
      x.restore();
    }
    if (fly < 1 || t < 4.56) {
      const L = site.header.find((o) => o.src === "logo");
      const end = (L.h * Z) / LOGO_H;
      const s = lerp(0.62, end, fly);
      const off = 1 - fly;
      const cx = lerp(SW / 2, (L.x + L.w / 2) * Z, fly) - (140 - LOGO_W / 2) * s * off;
      const cy = lerp(SH / 2, TOP + (L.y + L.h / 2) * Z, fly) - (175 - LOGO_H / 2) * s * off;
      const c = [254, 241, 227].map((v, i) => Math.round(lerp(v, [63, 39, 33][i], seg(t, 4.3, 4.46))));
      x.save();
      x.translate(cx, cy);
      x.scale(s, s);
      logo.flat(x, { choc: `rgb(${c})`, only: [0, 8] });
      x.restore();
    }
    if (open > 0.98) {
      const v = Math.round(lerp(255, 10, clamp(light)));
      statusBar(x, `rgb(${v},${v},${v})`);
    }
    rr(x, SW / 2 - 62, 12, 124, 35, 18, "#000");
    const at = (sx, sy) => [sx * Z, TOP + sy * Z];
    touch(x, ...at(150, 86), t, T.tapSearch);
    touch(x, ...at(150, 52), t, T.tapField);
    touch(x, ...at(180, 147), t, T.smart);
    touch(x, ...at(150, 386), t, T.tapCake);
    touch(x, ...at(312, 430), t, T.flick[0] - 0.01, { to: 40, until: T.flick[1] - 0.09, fade: 0.02 });
    touch(x, ...at(110, 400), t, T.tapUbe, { from: 0.1 });
    const buy = site.p24.find((o) => o.s === "Buy now");
    touch(x, ...at(101, buy.y - 5 - BUY_AT), t, T.buy);
    x.restore();
  };
}
