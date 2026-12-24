---
name: product-film
description: Make or change a smooth, fully coded launch film for the bakeshop (3D product shots, phone screens, kinetic type, original soundtrack) in the style of film/. Use when asked for a promo or launch video, a motion-design piece, a new scene, or a shorter or vertical cut of the Whiskly film.
---

# Product film

The working example is `film/`; read `film/README.md` first and reuse its parts
(`models.js`, `props.js`, `text.js`, `logo.js`, `util.js`) before writing new ones.

## Learn from a reference first

If there is a reference video, pull it apart before designing: contact sheets
twice a second, then every frame around each transition, plus the loudness and the
beat of the sound. Write down what each beat *does* (introduces, proves, hands
over), and rebuild those beats with our own products, copy, music and brand.
Never reuse its footage, audio or logos.

## What makes it feel expensive

1. **One continuous shot.** Every scene ends as the first frame of the next: the
   logo melts into the phone, the parcel on the porch is the box being opened,
   the cake shrinks into a card, the cards become letters. Allow one hard whip.
2. **Everything is a pure function of time.** `draw(t)` gives the same picture for
   the same `t`; no state carried from frame to frame. That is what allows
   motion blur, previews of any moment and parallel rendering.
3. **Real motion blur.** Average several sub-frames inside a 0.62 shutter, moving
   the camera by part of a pixel and the light a little each time. The same
   samples give smooth edges and soft shadows.
4. **Overlap.** The next thing starts before the last one has settled. Stagger
   letters by 0.012 – 0.03 s and cards by about 0.1 s.
5. **Springs for arrivals, ease-in-out for the camera, linear drift for holds.**
   Nothing is ever fully still, and the camera's speed matches across a cut.
6. **Three words at a time.** One large headline per beat, on screen for at least
   0.8 s once it has landed. Give each a different entrance.
7. **One surface colour** (`BRAND.bg`) from start to finish, soft contact shadows,
   and one strong product colour at a time.
8. **Sound on the grid.** 120 BPM puts a beat every half second; put cuts and
   landings on it. Drop the drums just before each big moment. Every visible
   movement gets a quiet sound. Aim for -14 LUFS.

## Keep it true

Use real products, prices and wording from the shop. Phone screens come from the
live site: run `node capture.mjs` and draw what it measured, rather than making
up an interface. Compare each one with a screenshot at 390 px. No made-up
reviews, ratings or discounts, and no payment method the shop has not switched
on. Tell the owner which details are only illustrative.

## Steps

1. List the beats with times, and what each one hands to the next.
2. Build one scene at a time. Check with `node preview.mjs`, always including the
   last frame of one scene beside the first of the next.
3. Look at final-quality stills (`W=1920 S=6`) for overlaps, cropped objects,
   clipped text and things passing through each other.
4. Write the sound to the same times in `audio.mjs`.
5. Delete stale `out/chunk-*.mp4`, render, then check the finished file: length,
   size, loudness, and a contact sheet made from the video itself.
