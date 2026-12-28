import Image from "next/image";
import Link from "next/link";
import { IconArrowUpRight, IconCake, IconSparkles } from "@tabler/icons-react";

import { buttonVariants } from "@/components/ui/button";
import {
  formatCakeTime,
  priceRange,
  sizeLabels,
  type CakeRequest,
} from "@/lib/custom-cakes";
import { cn } from "@/lib/utils";

// The custom cake request Sugar filled in, with a link that opens it on the
// Custom cake page to change anything before sending
export function CakeDraftCard({
  draft,
}: {
  draft: CakeRequest & { link: string };
}) {
  const rows: [string, string | null][] = [
    ["Size", sizeLabels[draft.size] ?? draft.size],
    ["Flavor", draft.flavor],
    ["Frosting", draft.frosting],
    ["Decorations", draft.decorations.join(", ") || "None"],
    ["Message", draft.message],
    ["Need it by", draft.needBy && formatCakeTime(draft.needBy)],
  ];

  return (
    <div className="flex flex-col gap-3 rounded-xl border p-3">
      <p className="flex items-center gap-1.5 text-sm font-medium">
        <IconSparkles className="size-4 text-brand-caramel" stroke={1.5} />
        Custom cake request
        <span className="font-normal text-muted-foreground">· draft</span>
      </p>
      <div className="flex gap-3">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
          {draft.photo ? (
            <Image
              src={draft.photo}
              unoptimized
              alt=""
              fill
              sizes="80px"
              className="object-cover"
            />
          ) : (
            <IconCake
              className="absolute inset-0 m-auto size-8 text-muted-foreground"
              stroke={1.5}
            />
          )}
        </div>
        <dl className="grid min-w-0 grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd
                className={cn(
                  !value &&
                    (label === "Flavor" || label === "Need it by") &&
                    "text-brand-accent",
                )}
              >
                {value ??
                  (label === "Flavor" || label === "Need it by"
                    ? "Not picked yet"
                    : "None")}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 p-2.5">
        <div>
          <p className="text-xs text-muted-foreground">Estimated price</p>
          <p className="text-sm font-semibold tabular-nums">
            {priceRange(draft.estimate)}
          </p>
        </div>
        <Link
          href={draft.link}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "rounded-full",
          )}
        >
          Open on the Custom cake page
          <IconArrowUpRight data-icon="inline-end" />
        </Link>
      </div>
    </div>
  );
}
