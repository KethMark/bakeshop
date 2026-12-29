import { Skeleton } from "@/components/ui/skeleton";

// Same layout as Sugar's empty chat: greeting and suggested
// questions in the middle, message box below
export function SugarChatSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading Sugar"
      className="flex h-full w-full flex-col"
    >
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-6 w-48" />
        <div className="flex w-full max-w-72 flex-col gap-2">
          <Skeleton className="h-10 w-full rounded-2xl" />
          <Skeleton className="h-10 w-full rounded-2xl" />
          <Skeleton className="h-10 w-full rounded-2xl" />
        </div>
      </div>
      <div className="space-y-3 px-4 pt-2 pb-3">
        <Skeleton className="h-14 w-full rounded-3xl" />
        <Skeleton className="mx-auto h-3 w-52" />
      </div>
    </div>
  );
}
