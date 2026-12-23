export const categories = ["Cakes", "Cupcakes", "Tarts", "Seasonal"] as const;

export type Category = (typeof categories)[number];

// Wording for a category in messages: "No cupcakes yet" / "Add a cupcake"
export const categoryWords: Record<Category, { plural: string; one: string }> =
  {
    Cakes: { plural: "cakes", one: "a cake" },
    Cupcakes: { plural: "cupcakes", one: "a cupcake" },
    Tarts: { plural: "tarts", one: "a tart" },
    Seasonal: { plural: "seasonal treats", one: "a seasonal treat" },
  };

// What the admin form offers. Keep in sync with
// backend/src/validators/product.validator.ts.
export const allergens = [
  "Milk",
  "Eggs",
  "Wheat/gluten",
  "Tree nuts",
  "Peanuts",
  "Soy",
] as const;
export const dietTags = [
  "Less sugar",
  "Sugar-free",
  "Gluten-free",
  "Eggless",
] as const;

export type Allergen = (typeof allergens)[number];
export type DietTag = (typeof dietTags)[number];

// Tags in a sentence: "milk, eggs and wheat/gluten"
export function tagList(names: readonly string[]) {
  const words = names.map((name) => name.toLowerCase());
  return words.length > 1
    ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`
    : (words[0] ?? "");
}

export type Product = {
  id: number;
  name: string;
  category: Category;
  // What it costs today
  price: number;
  // The regular price and percent off while a promo lowers the price
  sale: { regularPrice: number; discount: number } | null;
  sold: number;
  parStock: number;
  soldThisWeek: number;
  stock: number;
  image: string;
  description: string;
  // null until the shop fills them in; [] when it has none of them
  allergens: Allergen[] | null;
  dietTags: DietTag[];
  // From the product's reviews; { average: 0, count: 0 } when there are none
  rating: { average: number; count: number };
  // When the product was added (ISO date); null for older products
  createdAt?: string | null;
  // Whether customers can ask for a message on it, like "Happy birthday, Ana"
  takesMessage: boolean;
};

// How long a newly added product shows the "New" badge, and how many of the
// newest can show it at once
export const NEW_PRODUCT_DAYS = 14;
const NEW_PRODUCT_COUNT = 8;
const DAY_MS = 24 * 60 * 60 * 1000;

export function isNewProduct(
  { createdAt }: Pick<Product, "createdAt">,
  products: Product[],
) {
  if (!createdAt) return false;
  const added = new Date(createdAt).getTime();
  if (Date.now() - added >= NEW_PRODUCT_DAYS * DAY_MS) return false;

  const newer = products.filter(
    (other) => other.createdAt && other.createdAt > createdAt,
  );
  return newer.length < NEW_PRODUCT_COUNT;
}

export const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
