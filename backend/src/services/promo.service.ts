import { db } from "../prisma/db.js";
import type { PromoInput } from "../validators/promo.validator.js";
import { shopDay } from "./rider-status.js";

function allPromos() {
  return db.orm.public.Promo.orderBy((promo) => promo.id.desc()).all();
}

type Promo = Awaited<ReturnType<typeof allPromos>>[number];

function promoStatus({ active, startsOn, endsOn }: Promo) {
  const today = shopDay(new Date());
  if (endsOn && endsOn < today) return "Ended" as const;
  if (!active) return "Off" as const;
  return startsOn > today ? ("Scheduled" as const) : ("Showing now" as const);
}

// Every promo for the admin Promotions page, newest first
export async function listPromos() {
  const promos = await allPromos();
  return promos.map((promo) => ({ ...promo, status: promoStatus(promo) }));
}

// The promos the shop shows today, newest first
export async function listShowingPromos() {
  const promos = await allPromos();
  return promos
    .filter((promo) => promoStatus(promo) === "Showing now")
    .map(({ active, createdAt, ...promo }) => promo);
}

// Prices products with today's promos. sale is null at the regular price; when
// promos overlap, the biggest discount counts. Discounted prices are whole
// pesos (keep in sync with salePrice in frontend/lib/promos.ts).
export async function todaysPrices() {
  const promos = await listShowingPromos();

  return (product: { id: number; category: string; price: unknown }) => {
    const regularPrice = Number(product.price);
    const discount = Math.max(
      0,
      ...promos
        .filter(({ category, productId }) =>
          category ? category === product.category : productId === product.id,
        )
        .map((promo) => promo.discount),
    );
    const price = Math.round((regularPrice * (100 - discount)) / 100);

    return discount > 0 && price < regularPrice
      ? { price, sale: { regularPrice, discount } }
      : { price: regularPrice, sale: null };
  };
}

// Whether the promo's product is on the menu, and in the category when it
// promotes one
export async function promoProductFits({ productId, category }: PromoInput) {
  const product = await db.orm.public.Product.where({
    id: productId,
    customCake: false,
  }).first();
  return !!product && (category === null || product.category === category);
}

export function createPromo(input: PromoInput) {
  return db.orm.public.Promo.create(input);
}

// Saves the form's fields, or turns the promo on or off. null when it was
// deleted.
export function updatePromo(
  id: number,
  changes: PromoInput | { active: boolean },
) {
  return db.orm.public.Promo.where({ id }).update(changes);
}

export function deletePromo(id: number) {
  return db.orm.public.Promo.where({ id }).delete();
}
