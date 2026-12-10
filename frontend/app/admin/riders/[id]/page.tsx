import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { RiderDetailPage } from "@/components/riders/rider-detail";

// The rider id comes from the URL, which is read inside <Suspense> (like the
// customer page) so this route can still be prerendered
export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6 p-4 lg:p-6">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <RiderDetailPage />
    </Suspense>
  );
}
