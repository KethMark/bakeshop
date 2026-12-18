import { Skeleton } from "@/components/ui/skeleton";

export function StorefrontProductsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading products"
      className="flex flex-col gap-10"
    >
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-[1fr_20rem]">
        <Skeleton className="h-120 rounded-xl sm:h-128 md:h-80 lg:h-90" />
        <div className="grid h-36 grid-cols-2 gap-3 sm:h-40 sm:gap-4 lg:h-auto lg:grid-cols-1">
          <Skeleton className="rounded-xl" />
          <Skeleton className="rounded-xl" />
        </div>
      </div>

      <section
        data-products
        className="flex min-h-[calc(100dvh-8.5rem)] scroll-mt-34 flex-col gap-8 lg:min-h-[calc(100dvh-5.5rem)] lg:scroll-mt-22"
      >
        <Skeleton className="h-8 w-56" />

        <div className="-mt-4 flex flex-wrap gap-3">
          {[1, 2, 3, 4].map((pill) => (
            <Skeleton key={pill} className="h-9 w-28 rounded-full" />
          ))}
        </div>

        <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((card) => (
            <div key={card} className="space-y-3">
              <Skeleton className="aspect-square w-full rounded-xl" />
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3 w-full" />
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="size-9 rounded-full sm:h-10 sm:w-20" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ProductPageSkeleton() {
  return (
    <div role="status" aria-label="Loading product">
      <Skeleton className="mb-6 h-5 w-64 max-w-full" />

      <div className="grid gap-8 md:grid-cols-2 lg:gap-16">
        <Skeleton className="aspect-square w-full rounded-xl" />

        <div className="space-y-6">
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-12 w-40 rounded-full" />
          <div className="flex gap-4">
            <Skeleton className="h-12 flex-1 rounded-full" />
            <Skeleton className="h-12 flex-1 rounded-full" />
          </div>
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
