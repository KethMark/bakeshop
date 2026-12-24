// Draws the lists measured by capture.mjs. Units are the shop's own pixels.
export const SHOP_FONT = "Shop Inter";

const paths = new Map();
const path = (d) => paths.get(d) ?? paths.set(d, new Path2D(d)).get(d);

// Photos are shrunk once, well, instead of roughly on every frame
const small = new Map();
function fit(img, key, w) {
  const id = `${key}@${w}`;
  if (!small.has(id)) {
    const c = document.createElement("canvas");
    c.width = c.height = w;
    const g = c.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(img, 0, 0, w, w);
    // The cut-outs keep a trace of colour in their empty parts: a faint square
    const d = g.getImageData(0, 0, w, w);
    for (let i = 3; i < d.data.length; i += 4) if (d.data[i] < 5) d.data[i] = 0;
    g.putImageData(d, 0, 0);
    small.set(id, c);
  }
  return small.get(id);
}

const box = (x, b, r = b.r) => { x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, Math.max(0, r)); };

// change(op) may return a changed op, or null to leave it out
export function paint(x, ops, art, change) {
  const scale = x.getTransform().a;
  for (let o of ops) {
    if (o.k === "end") { x.restore(); continue; }
    if (change) o = change(o);
    if (!o) continue;
    if (o.k === "clip") { x.save(); box(x, o); x.clip(); } else if (o.k === "alpha") { x.save(); x.globalAlpha *= o.a; } else if (o.k === "box") {
      for (const [sx, sy, blur, spread, color] of o.sh ?? []) {
        // Only the shadow: the shape that casts it is drawn far off to the side
        x.save();
        x.shadowColor = color;
        x.shadowBlur = blur * scale;
        x.shadowOffsetX = (sx + 4000) * scale;
        x.shadowOffsetY = sy * scale;
        x.fillStyle = "#000";
        box(x, { x: o.x - 4000 - spread, y: o.y - spread, w: o.w + 2 * spread, h: o.h + 2 * spread }, o.r + spread);
        x.fill();
        x.restore();
      }
      const i = o.in ?? 0; // some fills stop short of a see-through border
      box(x, { x: o.x + i, y: o.y + i, w: o.w - 2 * i, h: o.h - 2 * i }, o.r - i);
      if (o.f) { x.fillStyle = o.f; x.fill(); }
      if (o.grad) {
        const g = o.grad.to === "right" ? x.createLinearGradient(o.x, 0, o.x + o.w, 0) : x.createLinearGradient(0, o.y, 0, o.y + o.h);
        o.grad.c.forEach((c, i) => g.addColorStop(i / (o.grad.c.length - 1), c ?? "rgba(255,255,255,0)"));
        x.fillStyle = g;
        x.fill();
      }
      if (o.bw) {
        const h = o.bw / 2;
        box(x, { x: o.x + h, y: o.y + h, w: o.w - o.bw, h: o.h - o.bw }, o.r - h);
        x.lineWidth = o.bw;
        x.strokeStyle = o.bc;
        x.stroke();
      }
    } else if (o.k === "text") {
      x.font = `${o.w} ${o.size}px "${SHOP_FONT}"`;
      x.letterSpacing = `${o.ls ?? 0}px`;
      x.fontKerning = "normal";
      x.textAlign = "left";
      x.textBaseline = "alphabetic";
      x.fillStyle = o.c;
      x.fillText(o.s, o.x, o.y);
      x.letterSpacing = "0px";
    } else if (o.k === "svg") {
      x.save();
      x.translate(o.x, o.y);
      x.scale(o.w / o.vb[2], o.h / o.vb[3]);
      x.translate(-o.vb[0], -o.vb[1]);
      x.lineCap = x.lineJoin = "round";
      for (const p of o.p) {
        if (p.f) { x.fillStyle = p.f; x.fill(path(p.d)); }
        if (p.s) { x.strokeStyle = p.s; x.lineWidth = p.sw; x.stroke(path(p.d)); }
      }
      x.restore();
    } else if (o.k === "img") {
      if (o.src === "logo") art.logo(x, o);
      else if (o.src === "storefront") x.drawImage(fit(art.storefront, "shop", Math.round(o.w * scale)), o.x, o.y, o.w, o.h);
      else {
        const key = o.w > 250 ? `${o.src}-big` : o.src;
        x.drawImage(fit(art.photos[key], key, Math.round(o.w * scale)), o.x, o.y, o.w, o.h);
      }
    }
  }
}

// Whole pieces, from one unclipped thing to the next, that start between two heights
export function between(ops, from, to) {
  const out = [];
  let depth = 0, keep = false;
  for (const o of ops) {
    if (depth === 0) keep = o.y >= from && o.y < to;
    if (o.k === "end") depth--;
    if (o.k === "clip" || o.k === "alpha") depth++;
    if (keep) out.push(o);
  }
  return out;
}
