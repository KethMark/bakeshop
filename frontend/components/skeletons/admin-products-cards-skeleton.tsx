import { Skeleton } from "@/components/ui/skeleton";

export function ProductCardsSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className="space-y-6">
      <Skeleton className="h-9 w-72 max-w-full rounded-full" />

      <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((card) => (
          <div key={card} className="space-y-3">
            <Skeleton className="aspect-square w-full rounded-lg" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
