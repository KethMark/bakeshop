"use client";

import { InventoryCards } from "@/components/inventory/inventory-card";
import { useProducts } from "@/hooks/use-products";
import { ProductCardsSkeleton } from "@/components/skeletons/admin-products-cards-skeleton";

export default function Page() {
  const { data: products, isPending } = useProducts({ fresh: true });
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
        {isPending ? (
          <ProductCardsSkeleton />
        ) : (
          products && <InventoryCards products={products} />
        )}
      </div>
    </div>
  );
}
