// node render.mjs [--from s] [--to s] [--samples n] [--workers n] [--out file]
//   [--sound file.wav --final file.mp4]  also joins the sound to the picture
// Draws every frame in headless Chromium and hands the pixels to ffmpeg.
import { spawn, execFileSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const need = createRequire(import.meta.url);
const playwright = () => { try { return need("playwright"); } catch { return createRequire("/")("playwright"); } };
const TYPES = { html: "text/html", js: "text/javascript", svg: "image/svg+xml", webp: "image/webp", otf: "font/otf", woff2: "font/woff2", json: "application/json" };

// Frames that move so fast that they need finer blur: scrolling, the flying cake, the whip
const FAST = [[284, 317], [560, 605], [632, 653], [700, 729], [786, 816]];

export async function openPages(count, W, H, onFrame) {
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (req.method === "POST") {
      const parts = [];
      req.on("data", (d) => parts.push(d));
      req.on("end", async () => { await onFrame(+url.searchParams.get("w"), Buffer.concat(parts)); res.end(); });
      return;
    }
    const file = join(root, normalize(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(root) || !existsSync(file)) return res.writeHead(404).end();
    res.setHeader("content-type", TYPES[file.split(".").pop()] ?? "application/octet-stream");
    createReadStream(file).pipe(res);
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const { port } = server.address();
  const browsers = await Promise.all(Array.from({ length: count }, () => playwright().chromium.launch({ args: ["--disable-background-timer-throttling"] })));
  const pages = await Promise.all(browsers.map(async (b) => {
    const page = await b.newPage();
    page.on("pageerror", (e) => console.error("page:", e.message));
    page.on("console", (m) => /GL Driver|GPU stall/.test(m.text()) || console.error("page:", m.text()));
    await page.goto(`http://127.0.0.1:${port}/?render`);
    await page.waitForFunction("window.makeFilm");
    await page.evaluate(async ([w, h]) => { window.film = await makeFilm(w, h); }, [W, H]);
    return page;
  }));
  return { pages, close: async () => { await Promise.all(browsers.map((b) => b.close())); server.close(); } };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
  const FPS = 60;
  const from = Math.round(+arg("from", 0) * FPS);
  const to = Math.round(+arg("to", 44) * FPS);
  const samples = +arg("samples", 6);
  const workers = +arg("workers", 4);
  const W = +arg("width", 1920), H = (W * 9) / 16;
  const out = arg("out", join(root, "out/film-silent.mp4"));
  mkdirSync(dirname(out), { recursive: true });
  // Each worker takes a run of chunks; finished chunks are kept, so a stopped
  // render picks up where it left off
  const SIZE = 60;
  const chunks = [];
  for (let a = from; a < to; a += SIZE) chunks.push([a, Math.min(to, a + SIZE)]);
  const name = ([a, b]) => join(root, `out/chunk-${W}-${samples}-${a}-${b}.mp4`);
  const todo = chunks.filter((c) => !existsSync(name(c)));
  const sinks = [];
  const { pages, close } = await openPages(Math.min(workers, Math.max(1, todo.length)), W, H, (w, buf) =>
    new Promise((ok) => (sinks[w].write(buf) ? ok() : sinks[w].once("drain", ok))));
  const t0 = Date.now();
  let done = 0;
  await Promise.all(pages.map(async (page, w) => {
    while (todo.length) {
      const c = todo.shift();
      const tmp = name(c).replace(".mp4", ".part.mp4");
      const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", FPS, "-i", "-", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "fast", "-crf", "12", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", tmp], { stdio: ["pipe", "inherit", "inherit"] });
      sinks[w] = ff.stdin;
      const ended = new Promise((ok, no) => ff.on("close", (code) => (code ? no(new Error("ffmpeg")) : ok())));
      await page.evaluate(async ([a, b, s, w, FAST]) => {
        for (let n = a; n < b; n++) await fetch(`/?w=${w}`, { method: "POST", body: await film.frame(n, FAST.some(([a, b]) => n >= a && n < b) ? s * 3 : s) });
      }, [...c, samples, w, FAST]);
      ff.stdin.end();
      await ended;
      execFileSync("mv", [tmp, name(c)]);
      done += c[1] - c[0];
      console.log(`${(c[0] / FPS).toFixed(0)}s done, ${done} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
  }));
  await close();
  const listFile = join(root, "out/chunks.txt");
  writeFileSync(listFile, chunks.map((c) => `file '${name(c)}'`).join("\n"));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", out]);
  const sound = arg("sound"), final = arg("final");
  if (sound && final) execFileSync("ffmpeg", ["-v", "error", "-y", "-i", out, "-i", sound, "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", final]);
  console.log(final ?? out);
  process.exit();
}
