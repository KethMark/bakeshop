# The Whiskly film

A 44-second launch film for the shop, 1920 × 1080 at 60 frames a second. It is
all code: the cakes, the phone, the bakery line, the town and the music are
drawn and played from the files here, so any price, name or line of text can be
changed and rendered again.

```sh
npm install
npm run film        # sound + picture → out/whiskly-film.mp4
```

Rendering needs `ffmpeg` and Playwright's Chromium, and takes about half an hour
on four cores. A stopped render picks up where it left off. **After changing
anything in `src/`, delete `out/chunk-*.mp4`** (or only the seconds you touched;
the numbers in the names are frames).

- `node preview.mjs sheet.png 4 1.2 5.4 9.5 27.6`: a contact sheet of those
  seconds, four across. `W=1920 S=6` in front gives final quality.
- Serve this folder and open `index.html?t=9.5` to look at one moment.

| Seconds | Scene | File |
| --- | --- | --- |
| 0 – 3.1 | Chocolate becomes the logo, then the phone | `src/scene-logo.js` |
| 3.1 – 13.5 | Browse, ask Sugar, turn a cake, change flavor, order | `src/scene-phone.js`, `src/screen.js` |
| 13.2 – 18 | The bakery line | `src/scene-bakery.js` |
| 18 – 27 | The ride across town | `src/scene-town.js` |
| 27 – 34 | Unboxing and the slice | `src/scene-box.js` |
| 34 – 39.3 | Everything in one shop | `src/scene-bento.js` |
| 39.3 – 44 | Back to the logo | `src/scene-logo.js` |

The phone shows the real shop. `node capture.mjs` opens the live site at phone
width, measures every box, icon and line of text into `src/site.json`, and
fetches the product photos; `src/paint.js` draws them and `src/screen.js` times
them (`T`). Run it again after a redesign or a price change. It orders nothing
and uses no AI search: those two replies are filled in inside its own browser.

Other prices are in `MENU` in `src/screen.js`; the cakes are in `src/models.js`; music
and sound effects are in `audio.mjs`.

The rider "Paolo", the arrival times, the order number and the automated bakery
line are there for the story. Products, prices and the logo are the
shop's own. Fonts are Inter (SIL Open Font License).
