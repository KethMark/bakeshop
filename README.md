<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/whiskly-logo-light.svg">
    <img src="frontend/public/brand/whiskly-bakeshop.svg" alt="Whiskly Bakeshop" width="260">
  </picture>
</p>

<p align="center">
  An online bakeshop for Guindulman, Bohol: order cakes, cupcakes and tarts,<br>
  ask an AI helper what to get, and follow the rider to your door.
</p>

<p align="center">
  <a href="https://bakeshop-beta.vercel.app"><b>Visit the shop</b></a> ·
  <a href="docs/whiskly-film.mp4?raw=true"><b>Download the film</b></a> (44 s, with sound)
</p>

<p align="center">
  <a href="docs/whiskly-film.mp4?raw=true">
    <img src="docs/whiskly-film.gif" alt="Clips from the Whiskly film: finding a cake on the phone, ordering it, and the delivery" width="800">
  </a>
</p>

## Key features

### For customers

- **Smart search.** Type "chocolate cake for 10 under ₱1,500" and AI picks
  matching treats from the menu, with a reason for each.
- **Sugar, the AI helper.** Chat to get ideas, fill the cart, place, track or
  cancel an order. Send a photo and Sugar finds the closest treat.
- **Custom cakes.** Describe a cake or send a photo, see an estimate, and accept
  the price the shop sends back.
- **Easy checkout.** Saved addresses with a map pin, a message on the cake, and
  cash on delivery. GCash and cards work through PayMongo when switched on.
- **Live tracking.** Follow each step and see the rider on the map. A text
  message says when they are about 500 m away.
- **Reviews and favorites.** Rate what you ordered, add photos, and save treats
  for later.
- **No password.** Sign in with Google or a 6-digit code sent by email.

### For riders

- **Turn-by-turn directions** with voice, on the phone.
- **Drop-off check.** An order can be marked delivered only near the customer's
  pin.
- **Works through weak signal.** A delivery marked offline is saved and sent
  later.

### For the shop

- **One dashboard** for sales, orders, products, promotions, customers, custom
  cakes, concerns and feedback.
- **Deliveries on a map,** with riders assigned to orders.
- **Stock levels** that show what to restock.
- **Weekly report by AI:** what sold, what reviewers said, and a plan for the
  week ahead.
- **Sugar for admins:** ask about the shop, or have it update orders, riders and
  stock.

## Built with

| Part | Tools |
| --- | --- |
| [`frontend`](frontend) | Next.js, React, Tailwind CSS, shadcn/ui, Mapbox |
| [`backend`](backend) | Express, PostgreSQL with Prisma, Better Auth, Upstash Redis, S3 storage |
| AI | Claude, through the AI SDK |
| [`film`](film) | The launch film, made entirely in code with three.js |

The rider, order number and arrival times in the film are only examples.
