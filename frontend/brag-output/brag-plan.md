# Whiskly Bakeshop: launch loop (brag-slim)

**What it is:** Whiskly Bakeshop (bakeshop-beta.vercel.app) is an online bakeshop. You browse freshly baked cakes, cupcakes and tarts, pick one, add a message on the cake and order it. The shop's own riders deliver it, and you can track the order live.

**Who it's for:** People in Guindulman, Bohol who want a cake delivered, for a birthday or just because.

**Angle:** Copy the motion language of the reference loop (nexoxh, a 12.6s "Spotify 2.0" concept). Real UI floats in a dark space with a colored glow, and a camera glides, zooms and tilts with directional motion blur. The beats are: a pill click, a content reveal, a blurred scroll, a card expanding, typing, a send press, kinetic text and a logo build. Every UI piece is Bakeshop's real, live output. On top of the reference, the video opens on a browser tab where the URL is typed, as requested.

**Hook:** A browser tab where `bakeshop-beta.vercel.app` is typed letter by letter. It loads the real homepage, then the camera dives straight into the shop.

**Highlights:**
1. Filter by category: the real "All categories" dropdown, pick **Cakes**, and the pill flips to "Cakes" with "Clear" appearing (the site's real filtered state).
2. Scroll the real cake grid (22 cakes, real photos) and land on **Ube Coconut Cake**. The card expands into its real product page (₱780.00, 18 in stock).
3. Type in "Message on the cake", then press **Buy Now**.

**Punchline:** Kinetic text from the site's own copy: "Baked fresh [cake photos] every morning." → "Delivered by our riders" → "Track your order live", then the Whiskly Bakeshop logo builds, with the URL beneath.

**Tone:** Polished motion-design loop (reference-matched): restrained, slick, soft fades and blur cuts.

**Visual identity:** Exact site colors: chocolate `#3b1d16` (primary), cream `#fef1e3` (banner), caramel `#6f3612`, accent `#c2244f`, secondary `#faf5f3`. The scene background is a deep chocolate (`#120a08`) with a caramel and rose glow, which replaces the reference's green glow. Font: Inter (the site's own, loaded from its build). The logo comes from `/brand/whiskly-bakeshop.svg`, recolored to cream for the dark background.

**Real UI used:** The site's compiled CSS plus live DOM captured from bakeshop-beta.vercel.app: the homepage body, the filter bar (default and "Cakes" states), the category dropdown, the cake grid and the product page for /products/24. Scripts are stripped and all images are served from local copies.

**Personal data:** The site footer contains a contact email. It is stripped from the captured markup and never appears. The cake message name ("Mia") is a fictional stand-in.

## Music
120 BPM (one beat is 0.5s, 15 frames), in D major and soft warm house: kick, shaker, sub bass, Rhodes-like chords and a pluck. The effects are tuned to the key on the same grid: soft key ticks for typing, filtered whooshes on camera moves, a tuned "pop" on clicks and a chime on the logo.

## Storyboard (30fps, 17.0s = 510 frames, cuts on the 120 BPM grid)

| # | Time | Beat (reference) | Scene |
|---|---|---|---|
| 0 | 0.0–3.0 | (added) | A browser window blurs in. `bakeshop-beta.vercel.app` is typed into the address bar (one character every 1/24s), with suggestions. Enter at 1.75. The tab becomes "Whiskly Bakeshop" and the real homepage loads at 2.0. |
| 1 | 3.0–4.5 | ref 0.0–1.4 | The camera dives into the real filter row. The real "All categories" dropdown opens, "Cakes" is highlighted then clicked at 4.0, the pill flips to "Cakes", "✕ Clear" pops in and the count reads 22 items. |
| 2 | 4.5–5.5 | ref 1.4–2.1 | The real cakes grid slides up with blur-in and stagger. |
| 3 | 5.5–6.5 | ref 2.1–3.1 | A fast scroll with directional motion blur lands on Red Velvet Cake. |
| 4 | 6.5–7.5 | ref 3.1–4.25 | The card lifts, a click at 7.0, and the real Red Velvet product page (₱950.00) grows out of it. |
| 5 | 7.5–8.6 | ref 4.25–5.0 | Close-up on "Message on the cake": "Happy birthday, Mia!" is typed and the counter counts up. |
| 6 | 8.6–9.5 | ref 5.0–6.25 | Close-up on Buy Now: pressed at 9.0 with a rose glow ring, then blurs out. |
| 7 | 9.5–11.5 | ref 6.25–7.9 | "Baked fresh (3 cake photos) every morning." builds word by word. |
| 8 | 11.5–13.0 | ref 8.0–8.9 | "Delivered by our riders" |
| 9 | 13.0–14.0 | ref 9.0–9.9 | "Track your order live", which shrinks away. |
| 10 | 14.0–17.0 | ref 10.0–12.65 | The whisk mark pops, the wordmark slides out from behind it and the URL pill fades in, then a fade to dark for a clean loop. |

Poster/frame 0: the settled "Baked fresh … every morning." frame (t = 11.0s).
