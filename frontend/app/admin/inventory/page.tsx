import { InventoryCards } from "@/components/inventory/inventory-card";
import { products } from "@/lib/products";

export default function Page() {
  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          OPERATIONS WORKSPACE
        </p>
        <h1 className="font-serif text-4xl">Inventory</h1>
        <p className="text-xs text-muted-foreground">
          Know what is ready, low, and needed for tomorrow.
        </p>
      </div>

      <div className="@container/main">
        <InventoryCards products={products}/>
      </div>
    </div>
  );
}
