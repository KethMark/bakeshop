// node capture.mjs [folder for reference pictures]
// Measures the real shop at phone width (390 px) and writes every box, line of
// text, icon and photo it shows to src/site.json, so the phone in the film can
// be redrawn from it at any size. Run it again when the shop's design changes.
//
// Nothing is ordered and no AI search is spent: the replies for smart search and
// the finished order are filled in here, inside this private browser only.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire("/")("playwright");
const SHOP = process.env.SHOP ?? "https://bakeshop-beta.vercel.app";
const shots = process.argv[2]; // a folder for reference pictures

const ORDER = "ORD-2026-E495B31906";
const FIRST = [24, 4, 33, 3]; // the treats the film shows at the top of the list
const PICKS = {
  summary: "Party-ready cakes and cupcakes for a birthday celebration",
  picks: [
    [46, "Funfetti cupcake with sprinkles, made for parties"],
    [2, "Fudge cake billed as a birthday crowd-pleaser"],
    [93, "Showstopper ube macapuno cake for big celebrations"],
    [86, "Pretty vanilla cake with buttercream flowers"],
    [95, "Giant cookie cake that is easy to share"],
  ].map(([productId, reason]) => ({ productId, reason })),
};

// Runs in the page: turns an element into a flat list of things to draw
function dump(selector, skip = [], bottom = 1e9) {
  const el = typeof selector === "string" ? document.querySelector(selector) : selector;
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const color = (c) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = "#000";
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return a === 0 ? null : a === 255 ? "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("") : `rgba(${r},${g},${b},${+(a / 255).toFixed(3)})`;
  };
  const n = (v) => +v.toFixed(2);
  const fixed = !!el.closest("header, [role=dialog], [data-fab]");
  const oy = fixed ? 0 : scrollY;
  const ops = [];
  const COLOR = /(?:rgba?|oklch|oklab|lab|lch|color|color-mix)\([^()]*(?:\([^()]*\)[^()]*)*\)|#[0-9a-f]+/gi;
  const text = (s, x, y, cs, right) => ops.push({ k: "text", s, x: n(x), y: n(y), size: n(parseFloat(cs.fontSize)), w: +cs.fontWeight, c: color(cs.color), ...(parseFloat(cs.letterSpacing) ? { ls: n(parseFloat(cs.letterSpacing)) } : {}), ...(right ? { right } : {}) });
  const ASC = 0.96875 / (0.96875 + 0.2412);
  const walk = (e) => {
    if (skip.some((s) => e.matches(s))) return;
    const cs = getComputedStyle(e);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") return;
    const b = e.getBoundingClientRect();
    if (b.top + oy > bottom || (bottom < 1e9 && (b.left >= innerWidth || b.right <= 0))) return;
    if ((b.width <= 1 || b.height <= 1) && cs.overflow === "hidden") return;
    const x = b.x, y = b.y + oy, w = b.width, h = b.height;
    const faded = +cs.opacity < 1;
    if (faded) ops.push({ k: "alpha", a: +cs.opacity });
    const r = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, w / 2, h / 2);
    if (e.tagName.toLowerCase() === "svg") {
      const vb = e.viewBox.baseVal;
      const paths = [...e.querySelectorAll("path,circle,rect,line")].map((p) => {
        const ps = getComputedStyle(p), g = (k) => +p.getAttribute(k) || 0;
        const d = p.tagName === "path" ? p.getAttribute("d") : p.tagName === "circle" ? `M${g("cx") - g("r")} ${g("cy")}a${g("r")} ${g("r")} 0 1 0 ${2 * g("r")} 0a${g("r")} ${g("r")} 0 1 0 ${-2 * g("r")} 0` : p.tagName === "line" ? `M${g("x1")} ${g("y1")}L${g("x2")} ${g("y2")}` : `M${g("x")} ${g("y")}h${g("width")}v${g("height")}h${-g("width")}z`;
        return { d, ...(ps.stroke !== "none" ? { s: color(ps.stroke), sw: parseFloat(ps.strokeWidth) } : {}), ...(ps.fill !== "none" && color(ps.fill) ? { f: color(ps.fill) } : {}) };
      }).filter((p) => p.s || p.f);
      ops.push({ k: "svg", x: n(x), y: n(y), w: n(w), h: n(h), vb: [vb.x, vb.y, vb.width || 24, vb.height || 24], p: paths });
      if (faded) ops.push({ k: "end" });
      return;
    }
    // Shadows, background, border
    const fill = color(cs.backgroundColor);
    const grad = cs.backgroundImage.startsWith("linear-gradient") ? { to: cs.backgroundImage.match(/to (\w+)/)?.[1] ?? "bottom", c: cs.backgroundImage.match(COLOR).map(color) } : null;
    const sh = cs.boxShadow === "none" ? [] : cs.boxShadow.split(/,(?![^(]*\))/).map((s) => {
      const c = color(s.match(COLOR)[0]);
      const [sx, sy, sb, ss] = s.replace(COLOR, "").match(/-?[\d.]+px/g).map(parseFloat);
      return c && (sx || sy || sb || ss) ? [sx, sy, sb, ss, c] : null;
    }).filter(Boolean);
    const bw = ["Top", "Right", "Bottom", "Left"].map((s) => (cs[`border${s}Style`] === "none" ? 0 : parseFloat(cs[`border${s}Width`])));
    const bc = ["Top", "Right", "Bottom", "Left"].map((s) => color(cs[`border${s}Color`]));
    const even = bw[0] && bw.every((v, i) => v === bw[0] && bc[i] === bc[0]) && bc[0];
    if (fill || grad || sh.length || even) ops.push({ k: "box", x: n(x), y: n(y), w: n(w), h: n(h), r: n(r), ...(fill ? { f: fill } : {}), ...(!even && bw[0] && cs.backgroundClip === "padding-box" ? { in: bw[0] } : {}), ...(grad ? { grad } : {}), ...(sh.length ? { sh } : {}), ...(even ? { bw: bw[0], bc: bc[0] } : {}) });
    if (!even) bw.forEach((v, i) => { if (v && bc[i]) ops.push({ k: "box", r: 0, f: bc[i], ...[{ x: n(x), y: n(y), w: n(w), h: v }, { x: n(x + w - v), y: n(y), w: v, h: n(h) }, { x: n(x), y: n(y + h - v), w: n(w), h: v }, { x: n(x), y: n(y), w: v, h: n(h) }][i] }); });
    const clip = /hidden|auto|scroll|clip/.test(cs.overflowX + cs.overflowY) && e.tagName !== "BODY" && e.tagName !== "INPUT" && cs.textOverflow !== "ellipsis";
    if (clip) ops.push({ k: "clip", x: n(x), y: n(y), w: n(w), h: n(h), r: n(r) });
    if (e.tagName === "IMG") {
      const pad = parseFloat(cs.paddingTop) || 0;
      const W = w - 2 * pad, H = h - 2 * pad, a = e.naturalWidth / e.naturalHeight || 1;
      const iw = Math.min(W, H * a), ih = iw / a;
      ops.push({ k: "img", src: e.currentSrc || e.src, x: n(x + w / 2 - iw / 2), y: n(y + h / 2 - ih / 2), w: n(iw), h: n(ih) });
    } else if (e.tagName === "INPUT") {
      const val = e.value, ps = val ? cs : getComputedStyle(e, "::placeholder");
      text(val || e.placeholder, x + parseFloat(cs.paddingLeft) + bw[3], y + h / 2 + parseFloat(cs.fontSize) * 0.364, { fontSize: cs.fontSize, fontWeight: cs.fontWeight, color: ps.color, letterSpacing: cs.letterSpacing });
    } else {
      const kids = [...e.childNodes].filter((c) => c.nodeType === 1 || (c.nodeType === 3 && c.textContent.trim()));
      const z = (c) => (c.nodeType === 1 ? parseInt(getComputedStyle(c).zIndex) || 0 : 0);
      // A ring drawn over the element with ::after, such as the one round an avatar
      const af = getComputedStyle(e, "::after");
      let ring = af.content !== "none" && af.position === "absolute" && af.borderTopStyle === "solid" && parseFloat(af.borderTopWidth) && color(af.borderTopColor);
      const drawRing = () => { if (ring) ops.push({ k: "box", x: n(x), y: n(y), w: n(w), h: n(h), r: n(Math.min(parseFloat(af.borderTopLeftRadius) || 0, w / 2, h / 2)), bw: parseFloat(af.borderTopWidth), bc: ring }); ring = null; };
      kids.map((c, i) => [z(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([depth, , c]) => {
        if (depth > 0) drawRing();
        if (c.nodeType === 1) return walk(c);
        const raw = c.textContent;
        const lines = [];
        const range = document.createRange();
        for (let i = 0; i < raw.length; i++) {
          range.setStart(c, i);
          range.setEnd(c, i + 1);
          const q = range.getClientRects()[0];
          if (!q || (!q.width && /\s/.test(raw[i]))) continue;
          const l = lines.at(-1);
          if (l && Math.abs(l.top - q.top) < 3) { l.s += raw[i]; l.right = q.right; } else if (/\S/.test(raw[i])) lines.push({ s: raw[i], x: q.left, top: q.top, h: q.height, right: q.right });
        }
        for (const l of lines) {
          let s = l.s.replace(/\s+$/, "").replace(/\s/g, " ");
          if (cs.textTransform === "uppercase") s = s.toUpperCase();
          const box = [e, e.parentElement].find((q) => getComputedStyle(q).textOverflow === "ellipsis");
          if (box && box.scrollWidth > box.clientWidth) {
            const max = box.getBoundingClientRect().right - l.x;
            ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            while (s && ctx.measureText(s + "…").width > max) s = s.slice(0, -1);
            s += "…";
          }
          text(s, l.x, l.top + oy + l.h * ASC, cs);
        }
      });
      drawRing();
    }
    if (clip) ops.push({ k: "end" });
    if (faded) ops.push({ k: "end" });
  };
  walk(el);
  return ops;
}

const browser = await chromium.launch();
const products = await (await fetch(`${SHOP}/api/v1/products`)).json();
const idOf = new Map(products.map((p) => [new URL(p.image, SHOP).pathname, p.id]));
const listed = [...FIRST.map((id) => products.find((p) => p.id === id)), ...products.filter((p) => !FIRST.includes(p.id))]
  .map((p, i) => ({ ...p, sale: null, createdAt: new Date(Date.UTC(2026, 0, 1) - i * 6e4).toISOString() }));
const images = new Map();

async function open(url, { reorder = false, signedIn = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  const json = (route, body) => route.fulfill({ json: body });
  await page.route("**/api/v1/promos", (r) => json(r, []));
  await page.route("**/api/v1/products/ai-search", async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await json(r, PICKS); });
  if (reorder) await page.route("**/api/v1/products", (r) => json(r, listed));
  if (signedIn) {
    const now = new Date().toISOString(), later = new Date(Date.now() + 864e5).toISOString();
    await page.route("**/api/auth/get-session", (r) => json(r, { session: { id: "s", userId: "u", token: "t", expiresAt: later, createdAt: now, updatedAt: now }, user: { id: "u", name: "Sample Account", email: "sample@example.com", emailVerified: true, image: null, role: "customer", createdAt: now, updatedAt: now } }));
    await page.route("**/api/v1/cart**", (r) => json(r, []));
    await page.route("**/api/v1/orders/mine", (r) => json(r, [{ id: 1, orderId: ORDER, status: "In process", paymentMethod: "cod", payment: null, createdAt: now, total: 830, delivery: null, items: [] }]));
  }
  await page.goto(SHOP + url, { waitUntil: "networkidle", timeout: 45000 });
  await page.waitForTimeout(900);
  // Photos further down load only when they are near
  await page.evaluate(async () => { document.querySelectorAll("img[loading=lazy]").forEach((i) => { if (i.getBoundingClientRect().top < 2300) i.loading = "eager"; }); });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { document.querySelector("header").previousElementSibling.dataset.bar = ""; for (const b of document.querySelectorAll("body *")) { const s = getComputedStyle(b), r = b.getBoundingClientRect(); if (s.position === "fixed" && r.width > 30 && r.width < 70 && r.bottom > innerHeight - 60) { b.dataset.fab = ""; break; } } });
  return page;
}
const take = async (page, name, sel, skip, bottom) => {
  const ops = await page.evaluate(`(${dump})(${JSON.stringify(sel)}, ${JSON.stringify(skip ?? [])}, ${bottom ?? 1e9})`);
  for (const o of ops) if (o.src) {
    const u = new URL(o.src, SHOP);
    const inner = u.searchParams.get("url");
    const id = idOf.get(new URL(inner ?? o.src, SHOP).pathname);
    if (id) { images.set(id, Math.max(images.get(id) ?? 0, o.w)); o.src = id; } else o.src = /whiskly-bakeshop/.test(o.src) ? "logo" : /storefront/.test(o.src) ? "storefront" : o.src;
  }
  // Only what the film can show: the top of a footer, the first cards of a row
  site[name] = /footer/.test(name) ? trim(ops, (o) => o.y < ops[0].y + 250) : name === "row" ? trim(ops, (o) => o.x < 16 + 8 * 192) : ops;
  console.log(((Date.now() - t0) / 1000).toFixed(1), name, ops.length);
};
// Leaves out some things, along with the "end" of any clip that goes
const trim = (ops, keep) => {
  const stack = [];
  return ops.filter((o) => {
    if (o.k === "end") return stack.pop();
    const ok = o.k === "alpha" || keep(o);
    if (o.k === "clip" || o.k === "alpha") stack.push(ok);
    return ok;
  });
};
const site = {};
const t0 = Date.now();
const shot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const ROW = "[data-row] ul";
const DIALOG = "[role=dialog]";

await Promise.all([
  (async () => {
    const p = await open("/", { reorder: true });
    await shot(p, "home");
    await take(p, "bar", "[data-bar]");
    await take(p, "header", "header");
    await take(p, "fab", "[data-fab]");
    await take(p, "home", "main", [], 1200);
    await p.evaluate(() => scrollTo(0, 660));
    await p.waitForTimeout(500);
    await shot(p, "list");
  })(),
  (async () => {
    const p = await open("/");
    await p.getByText("Search treats or ask Sugar").first().click();
    await p.waitForTimeout(700);
    await shot(p, "open");
    await take(p, "open", DIALOG);
    await p.keyboard.type("birthday cake", { delay: 20 });
    await p.waitForTimeout(500);
    await shot(p, "typing");
    await take(p, "typing", DIALOG);
    await p.getByText("Smart search").click();
    await p.waitForTimeout(700);
    await shot(p, "loading");
    await take(p, "loading", DIALOG);
    await p.getByText("Party-ready").waitFor();
    await p.waitForTimeout(700);
    await shot(p, "results");
    await take(p, "results", DIALOG);
  })(),
  ...[2, 24].map(async (id) => {
    const p = await open(`/products/${id}`);
    await shot(p, `p${id}`);
    await p.evaluate(() => [...document.querySelectorAll("h2")].find((h) => /Similar items/.test(h.textContent)).parentElement.closest("section").setAttribute("data-row", ""));
    await take(p, `p${id}`, "main", [ROW, "[data-slot=scroll-area-scrollbar]"]);
    if (id === 2) { await take(p, "row", ROW); await take(p, "footer", "footer"); }
    await p.evaluate((y) => scrollTo(0, y), id === 2 ? 1400 : 640);
    await p.waitForTimeout(500);
    await shot(p, `p${id}-down`);
  }),
  (async () => {
    const p = await open(`/checkout/success?order=${ORDER}`, { signedIn: true });
    console.log("order page:", p.url());
    await shot(p, "order");
    await take(p, "order", "main");
    await take(p, "header-in", "header");
    await take(p, "order-footer", "footer");
  })(),
]);

writeFileSync(join(root, "src/site.json"), JSON.stringify(site));
mkdirSync(join(root, "assets/photos"), { recursive: true });
for (const [id, size] of images) {
  const big = size > 250;
  const file = join(root, `assets/photos/${id}${big ? "-big" : ""}.webp`);
  if (existsSync(file)) continue;
  const tmp = join(tmpdir(), `photo-${id}`);
  const reply = await fetch(new URL(products.find((p) => p.id === id).image, SHOP));
  if (!reply.ok) throw new Error(`photo ${id}: ${reply.status}`);
  writeFileSync(tmp, Buffer.from(await reply.arrayBuffer()));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-vf", `scale=${big ? 900 : 420}:-1:flags=lanczos`, "-quality", "88", file]);
}
console.log(Object.entries(site).map(([k, v]) => `${k} ${v.length}`).join(", "), "| photos", images.size);
await browser.close();
