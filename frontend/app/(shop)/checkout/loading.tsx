import { Skeleton } from "@/components/ui/skeleton";

export default function CheckoutLoading() {
  return (
    <div
      role="status"
      aria-label="Loading checkout"
      className="flex flex-col gap-6"
    >
      <Skeleton className="h-8 w-36" />

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="flex flex-col gap-6">
          <div className="space-y-4 rounded-xl border p-5">
            <Skeleton className="h-6 w-36" />
            <div className="flex items-center gap-4">
              <Skeleton className="size-16 shrink-0 rounded-lg sm:size-24" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-5 w-full max-w-48" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-5 w-20" />
            </div>
          </div>
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>

        <div className="space-y-4 rounded-xl border p-5">
          <Skeleton className="h-6 w-36" />
          {[1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-16 w-full rounded-xl" />
          ))}
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
