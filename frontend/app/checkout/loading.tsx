"use client";
import Link from "next/link";
import { IconArrowNarrowLeft } from "@tabler/icons-react";

import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export default function CheckoutLoading() {
  return (
    <main>
      <div className="mx-auto h-dvh w-full max-w-4xl">
        <div className="flex flex-col gap-4 p-2">
          <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center">
            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: "default", size: "lg" }),
                "justify-self-start gap-0.5",
              )}
            >
              <IconArrowNarrowLeft stroke={1.5} />
              Back
            </Link>

            <span className="text-center text-lg font-semibold">
              Sweet & Co.
            </span>
          </div>
          <div role="status" aria-label="Loading checkout">
            <div className="mt-4 flex items-center gap-3 rounded-lg border p-4">
              <Skeleton className="size-6 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-full max-w-72" />
              <Skeleton className="ml-auto h-8 w-24 shrink-0 rounded-lg" />
            </div>

            <div className="mt-6 flex justify-between border-b px-2 pb-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-24" />
            </div>

            <div className="flex items-center gap-3 border-b px-2 py-4">
              <Skeleton className="size-10 shrink-0 rounded-lg sm:size-14" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-full max-w-48" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-4 w-16 sm:mr-16" />
              <Skeleton className="h-4 w-20" />
            </div>

            <Skeleton className="mt-6 h-5 w-36" />
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[1, 2, 3].map((card) => (
                <div key={card} className="space-y-3 rounded-2xl border p-4">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-40 max-w-full" />
                </div>
              ))}
            </div>

            <div className="mt-10 border-t pt-4">
              <div className="ml-auto space-y-3 sm:w-80">
                {[1, 2, 3].map((row) => (
                  <div key={row} className="flex justify-between">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-20" />
                  </div>
                ))}
                <Skeleton className="ml-auto h-9 w-24 rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
