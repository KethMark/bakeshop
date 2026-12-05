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

export type Product = {
  id: number;
  name: string;
  category: Category;
  price: number;
  sold: number;
  parStock: number;
  soldThisWeek: number;
  stock: number;
  image: string;
  description: string;
  // From the product's reviews; { average: 0, count: 0 } when there are none
  rating: { average: number; count: number };
};

export const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
