"use client";

import { IconAlertCircle } from "@tabler/icons-react";
import { AddProduct } from "@/components/products/add-product";
import { ProductCards } from "@/components/products/card-product";
import { useProducts } from "@/hooks/use-products";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ProductCardsSkeleton } from "@/components/skeletons/admin-products-cards-skeleton";

export default function Page() {
  const {
    data: products,
    isPending,
    isLoadingError,
  } = useProducts({ fresh: true });
  // Bottom room so the Sugar button doesn't cover the page arrows
  return (
    <div className="flex flex-col gap-6 p-4 pb-24 lg:p-6 lg:pb-24">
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
      {isPending ? (
        <ProductCardsSkeleton />
      ) : isLoadingError ? (
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load products</AlertTitle>
          <AlertDescription>Refresh the page to try again.</AlertDescription>
        </Alert>
      ) : (
        products && <ProductCards products={products} />
      )}
    </div>
  );
}
