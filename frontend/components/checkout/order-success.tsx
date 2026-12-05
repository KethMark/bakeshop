"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconCircleCheck } from "@tabler/icons-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function OrderSuccess() {
  const orderId = useSearchParams().get("order");

  return (
    <section className="flex min-h-96 flex-col items-center justify-center gap-4 text-center">
      <IconCircleCheck className="size-16 text-primary" stroke={1.5} />
      <h1 className="text-2xl font-bold">Thank you for your order!</h1>

      {orderId && (
        <p className="text-sm text-muted-foreground">
          Order number:{" "}
          <span className="font-semibold text-foreground wrap-anywhere">
            {orderId}
          </span>
        </p>
      )}

      <p className="text-sm text-muted-foreground">
        Please prepare cash for when it arrives.
      </p>

      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/orders"
          className={cn(buttonVariants(), "h-11 rounded-full px-6 text-base")}
        >
          View my orders
        </Link>
        <Link
          href="/"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-11 rounded-full px-6 text-base",
          )}
        >
          Continue shopping
        </Link>
      </div>
    </section>
  );
}
