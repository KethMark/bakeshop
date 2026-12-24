// node preview.mjs out.png cols t1 t2 …   A contact sheet of moments, for checking
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { openPages } from "./render.mjs";

const [out, cols, ...times] = process.argv.slice(2);
const W = +(process.env.W ?? 960), S = +(process.env.S ?? 1);
const { pages, close } = await openPages(Math.min(4, times.length), W, (W * 9) / 16);
const dir = mkdtempSync(`${tmpdir()}/film-`);
let next = 0;
await Promise.all(pages.map(async (page) => {
  while (next < times.length) {
    const i = next++;
    const b64 = await page.evaluate(async ([t, s]) => {
      const c = film.canvas;
      if (s === 1) await film.draw(t);
      else {
        const d = await film.frame(Math.round(t * 60), s);
        const im = new ImageData(c.width, c.height);
        for (let i = 0, j = 0; j < d.length; i += 4, j += 3) { im.data[i] = d[j]; im.data[i + 1] = d[j + 1]; im.data[i + 2] = d[j + 2]; im.data[i + 3] = 255; }
        c.getContext("2d").putImageData(im, 0, 0);
      }
      const x = c.getContext("2d");
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = "#d00";
      x.font = "20px Inter";
      x.fillText(t.toFixed(2), 8, 22);
      return c.toDataURL("image/png").split(",")[1];
    }, [+times[i], S]);
    writeFileSync(`${dir}/${String(i).padStart(3, "0")}.png`, Buffer.from(b64, "base64"));
  }
}));
await close();
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${dir}/%03d.png`, "-vf", `tile=${cols}x${Math.ceil(times.length / cols)}`, "-frames:v", "1", out]);
rmSync(dir, { recursive: true });
process.exit();
