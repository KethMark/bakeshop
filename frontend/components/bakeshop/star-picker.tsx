"use client";

import { useState } from "react";
import { IconStarFilled } from "@tabler/icons-react";

import { ratingWords } from "@/lib/reviews";
import { cn } from "@/lib/utils";

// Five stars to pick a rating from, with its word beside them. Native radio
// buttons, so arrow keys and screen readers work. errorId points at the
// error shown under it, if any.
export function StarPicker({
  value,
  onChange,
  errorId,
}: {
  value: number;
  onChange: (star: number) => void;
  errorId?: string;
}) {
  const [hovered, setHovered] = useState(0);
  const shown = hovered || value;

  return (
    <div className="flex items-center gap-3">
      <div className="flex" onMouseLeave={() => setHovered(0)}>
        {[1, 2, 3, 4, 5].map((star) => (
          <label
            key={star}
            className="cursor-pointer p-0.5"
            onMouseEnter={() => setHovered(star)}
          >
            <input
              type="radio"
              name="rating"
              value={star}
              checked={value === star}
              onChange={() => onChange(star)}
              aria-describedby={errorId}
              className="peer sr-only"
            />
            <IconStarFilled
              aria-hidden="true"
              className={cn(
                "size-7 rounded-sm transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-ring/30",
                star <= shown ? "text-brand-star" : "text-muted-foreground/25",
              )}
            />
            <span className="sr-only">
              {star} {star === 1 ? "star" : "stars"}, {ratingWords[star - 1]}
            </span>
          </label>
        ))}
      </div>

      {shown > 0 && (
        <span className="text-xs text-muted-foreground">
          {shown} · {ratingWords[shown - 1]}
        </span>
      )}
    </div>
  );
}
