// The whole film: draw(t) paints any moment of it
import * as T from "three";
import * as M from "./models.js";
import { makeLogo } from "./logo.js";
import { SHOP_FONT } from "./paint.js";
import { BRAND } from "./util.js";

export const DURATION = 44;
export const FPS = 60;

const image = (src, w) => new Promise((ok, no) => {
  const i = new Image();
  if (w) i.width = i.height = w;
  i.onload = () => ok(i);
  i.onerror = () => no(new Error(src));
  i.src = src;
});

export async function makeFilm(W = 1920, H = 1080) {
  for (const [family, file, weight] of [
    ["Inter Display", "InterDisplay-Bold", 700], ["Inter Display", "InterDisplay-SemiBold", 600],
    ["Inter", "Inter-Regular", 400], ["Inter", "Inter-Medium", 500], ["Inter", "Inter-SemiBold", 600], ["Inter", "Inter-Bold", 700],
  ]) document.fonts.add(await new FontFace(family, `url(/assets/fonts/${file}.otf)`, { weight }).load());

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext("2d", { willReadFrequently: true });
  const renderer = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setClearColor(0, 0);
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.localClippingEnabled = true;

  const logo = await makeLogo(await (await fetch("/assets/logo.svg")).text());
  // The shop's own font files, for everything on the phone
  for (const [file, unicodeRange] of [["Inter-shop-latin", "U+0-FF,U+2000-206F"], ["Inter-shop-latin-ext", "U+20B1"]])
    document.fonts.add(await new FontFace(SHOP_FONT, `url(/assets/fonts/${file}.woff2)`, { weight: "100 900", unicodeRange }).load());
  const site = await (await fetch("/src/site.json")).json();
  const ids = [...new Set([24, 2, 3, 4, 5, 17, 52, 32, 33, 34, 40, 54, 46, 13, "2-big", "24-big", ...Object.values(site).flat().filter((o) => o.src > 0 && o.w < 250).map((o) => o.src)])];
  const photos = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await image(`/assets/photos/${id}.webp`)])));
  // The shop picture, drawn once so crops of it stay reliable; `shop` is the
  // building and plant without the sky behind them
  const svg = await (await fetch("/assets/storefront.svg")).text();
  const drawing = async (source) => {
    const c = Object.assign(document.createElement("canvas"), { width: 1440, height: 1440 });
    c.getContext("2d").drawImage(await image(`data:image/svg+xml,${encodeURIComponent(source.replace("<svg ", '<svg width="1440" height="1440" '))}`), 0, 0);
    return c;
  };
  const storefront = await drawing(svg);
  const shop = await drawing(svg.replace(/<circle cx="240" cy="240"[^>]*stroke="none"\/>/, "").replace(/<g clip-path[\s\S]*?<\/g>/, "").replace(/<!-- palm -->[\s\S]*?(?=<g transform)/, ""));
  const kit = { renderer, env: M.studio(renderer), envDark: M.studio(renderer, 0.06), logo, photos, storefront, shop, site, size: [W, H] };

  // Scenes are built the first time they are needed
  const list = [
    [0, 3.14, () => import("./scene-logo.js").then((m) => m.makeIntro(kit))],
    [3.0, 13.56, () => import("./scene-phone.js").then((m) => m.makePhoneScene(kit))],
    [13.24, 18.0, () => import("./scene-bakery.js").then((m) => m.makeBakery(kit))],
    [18.0, 26.95, () => import("./scene-town.js").then((m) => m.makeTown(kit))],
    [26.95, 34.05, () => import("./scene-box.js").then((m) => m.makeBox(kit))],
    [34.05, 39.35, () => import("./scene-bento.js").then((m) => m.makeBento(kit))],
    [39.35, DURATION + 1, () => import("./scene-logo.js").then((m) => m.makeOutro(kit))],
  ];
  const built = [];

  async function draw(t, jit = [0, 0], lj = [0, 0]) {
    x.setTransform(W / 1920, 0, 0, H / 1080, 0, 0);
    x.globalAlpha = 1;
    x.filter = "none";
    x.fillStyle = BRAND.bg;
    x.fillRect(0, 0, 1920, 1080);
    const on = list.map((s, i) => i).filter((i) => t >= list[i][0] && t < list[i][1]);
    // During the whip out of the phone, the bakery passes behind it
    if (on[0] === 1 && on[1] === 2) on.reverse();
    for (const i of on) {
      built[i] ??= await list[i][2]();
      x.save();
      x.translate(jit[0], jit[1]);
      built[i].draw(x, t, [-jit[0], -jit[1]].map((v) => (v * W) / 1920), lj);
      x.restore();
    }
  }

  const halton = (i, b) => {
    let f = 1, r = 0;
    for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); }
    return r;
  };
  const sum = new Uint16Array(W * H * 3);
  const out = new Uint8Array(W * H * 3);

  // One finished frame: several moments inside the shutter, each nudged by part
  // of a pixel, averaged into motion blur, clean edges and soft shadows
  async function frame(n, samples = 6, shutter = 0.62) {
    sum.fill(0);
    for (let s = 0; s < samples; s++) {
      const t = (n + ((s + 0.5) / samples - 0.5) * shutter) / FPS;
      const jit = samples > 1 ? [halton(s + 1, 2) - 0.5, halton(s + 1, 3) - 0.5] : [0, 0];
      const lj = samples > 1 ? [halton(s + 1, 3) - 0.5, halton(s + 1, 2) - 0.5] : [0, 0];
      await draw(Math.max(0, t), jit, lj);
      const d = x.getImageData(0, 0, W, H).data;
      for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
        sum[j] += d[i];
        sum[j + 1] += d[i + 1];
        sum[j + 2] += d[i + 2];
      }
    }
    // A touch of ordered noise stops soft shadows from banding
    for (let j = 0; j < out.length; j++) out[j] = sum[j] / samples + (((j * 7919) % 13) / 13) * (samples > 1 ? 1 : 0);
    return out;
  }
  return { screen: (await import("./screen.js")).makeScreen(kit), canvas, draw, frame };
}
