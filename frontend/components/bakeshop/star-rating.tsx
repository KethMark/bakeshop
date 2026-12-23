import { IconStarFilled } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5];

// Five stars filled up to `value`, to the nearest half star
export function Stars({
  value,
  className,
}: {
  value: number;
  className?: string;
}) {
  const shown = Math.round(value * 2) / 2;

  return (
    <span aria-hidden="true" className={cn("flex items-center gap-0.5", className)}>
      {STARS.map((star) => {
        const fill = Math.min(Math.max(shown - (star - 1), 0), 1);

        return (
          <span key={star} className="relative inline-flex">
            <IconStarFilled className="size-3.5 text-muted-foreground/25" />
            {fill > 0 && (
              <span
                className="absolute inset-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <IconStarFilled className="size-3.5 text-brand-star" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

// A product's average with its review count, e.g. ★★★½☆ (13)
export function StarRating({
  average,
  count,
}: {
  average: number;
  count: number;
}) {
  const label =
    count === 0
      ? "No reviews yet"
      : `Rated ${average} out of 5 from ${count} ${count === 1 ? "review" : "reviews"}`;

  if (count === 0) {
    return <p className="text-xs text-muted-foreground">No reviews yet</p>;
  }

  return (
    <div role="img" aria-label={label} className="flex items-center gap-1">
      <Stars value={average} />
      <span className="text-xs text-foreground/80 tabular-nums">({count})</span>
    </div>
  );
}