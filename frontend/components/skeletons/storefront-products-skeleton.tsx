import {
  Card,
  CardAction,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function StorefrontProductsSkeleton() {
  return (
    <div role="status" aria-label="Loading products" className="w-full px-1 py-2">
      {/* Category tabs */}
      <Skeleton className="mb-4 h-8 w-64 max-w-full rounded-full" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((card) => (
          <Card key={card} className="min-w-0 overflow-hidden pt-0">
            {/* Image */}
            <Skeleton className="aspect-video w-full rounded-none" />

            <CardHeader>
              {/* Stock badge */}
              <CardAction>
                <Skeleton className="h-5 w-16 rounded-full" />
              </CardAction>

              {/* Name */}
              <Skeleton className="h-5 w-3/4" />

              {/* Price */}
              <Skeleton className="h-6 w-24" />

              {/* Description */}
              <div className="space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>

              {/* Sold */}
              <Skeleton className="h-3 w-14" />
            </CardHeader>

            <CardFooter className="mt-auto w-full px-4">
              <div className="flex w-full items-center gap-2">
                <Skeleton className="size-11 shrink-0 rounded-full" />
                <Skeleton className="h-8 flex-1 rounded-full" />
              </div>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}