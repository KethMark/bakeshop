import { Skeleton } from "@/components/ui/skeleton";

export function ProductCardsSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className="space-y-6">
      {/* Category tabs */}
      <Skeleton className="h-9 w-72 max-w-full rounded-full" />

      {/* Product cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((card) => (
          <div key={card} className="overflow-hidden rounded-3xl border">
            <Skeleton className="aspect-video w-full rounded-none" />

            <div className="space-y-3 p-5">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-5 w-24" />

              <div className="flex justify-between gap-3">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}