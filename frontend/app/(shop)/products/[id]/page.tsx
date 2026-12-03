import { Suspense } from "react";

import { ProductDetailsPage } from "@/components/bakeshop/product-details-page";
import { ProductPageSkeleton } from "@/components/skeletons/storefront-products-skeleton";

export default function ProductPage() {
  return (
    <Suspense fallback={<ProductPageSkeleton />}>
      <ProductDetailsPage />
    </Suspense>
  );
}
