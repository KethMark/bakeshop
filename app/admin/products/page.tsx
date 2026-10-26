import { AddProduct } from "@/components/products/add-product";
import { ProductCards } from "@/components/products/card-product";

const products = [
  { name: "Strawberry Dream", category: "Cakes", price: "$48.00", sold: 24 },
  { name: "Chocolate Ganache", category: "Cakes", price: "$52.00", sold: 18 },
  {
    name: "Vanilla Bean Cupcake",
    category: "Cupcakes",
    price: "$4.50",
    sold: 64,
  },
  {
    name: "Berry Celebration",
    category: "Seasonal",
    price: "$68.00",
    sold: 12,
  },
  { name: "Lemon Meringue Tart", category: "Tarts", price: "$36.00", sold: 9 },
];

export default function Page() {
  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Catalog Workspace
          </p>
          <h1 className="font-serif text-4xl">Products</h1>
          <p className="text-xs text-muted-foreground">
            Keep your cakes, cupcakes, and custom treats organized.
          </p>
        </div>
        <AddProduct />
      </div>
      <ProductCards products={products} />
    </div>
  );
}
