"use client";

import { IconAlertCircle } from "@tabler/icons-react";
import { InventoryCards } from "@/components/inventory/inventory-card";
import { useProducts } from "@/hooks/use-products";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ProductCardsSkeleton } from "@/components/skeletons/admin-products-cards-skeleton";

export default function Page() {
  const {
    data: products,
    isPending,
    isLoadingError,
  } = useProducts({ fresh: true });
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
        ) : isLoadingError ? (
          <Alert variant="destructive">
            <IconAlertCircle aria-hidden="true" />
            <AlertTitle>Could not load products</AlertTitle>
            <AlertDescription>Refresh the page to try again.</AlertDescription>
          </Alert>
        ) : (
          products && <InventoryCards products={products} />
        )}
      </div>
    </div>
  );
}
