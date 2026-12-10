import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { RiderDelivering } from "@/components/rider/rider-delivering";

// The order id comes from the URL, which is read inside <Suspense> (like the
// customer page) so this route can still be prerendered
export default function Page() {
  return (
    <Suspense fallback={<Skeleton className="m-4 h-96 rounded-xl" />}>
      <RiderDelivering />
    </Suspense>
  );
}
