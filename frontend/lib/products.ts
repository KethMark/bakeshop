export const categories = [
  "Cakes",
  "Cupcakes",
  "Tarts",
  "Seasonal",
] as const;

export type Category = (typeof categories)[number];

export type Product = {
  id: number;
  name: string;
  category: Category;
  price: number;
  sold: number;
  stock: number;
  image: string;
  description: string;
};

export const peso = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
