import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { CustomerDetailPage } from "@/components/customers/customer-detail";

// The customer id comes from the URL, which is read inside <Suspense>
// (like the product page) so this route can still be prerendered
export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6 p-4 lg:p-6">
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-96 w-full rounded-lg" />
        </div>
      }
    >
      <CustomerDetailPage />
    </Suspense>
  );
}