import { Suspense } from "react";

import { Storefront } from "@/components/bakeshop/products";
import { StorefrontProductsSkeleton } from "@/components/skeletons/storefront-products-skeleton";

export default function Home() {
  return (
    <Suspense fallback={<StorefrontProductsSkeleton />}>
      <Storefront />
    </Suspense>
  );
}
