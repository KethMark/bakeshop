import { IconStarFilled } from "@tabler/icons-react";

const PLACEHOLDER_REVIEW_COUNT = 121;

export function StarRating() {
  return (
    <div
      role="img"
      aria-label={`Rated 5 out of 5 from ${PLACEHOLDER_REVIEW_COUNT} reviews`}
      className="flex items-center gap-0.5"
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <IconStarFilled key={star} className="size-3.5 text-brand-star" />
      ))}
      <span className="ml-1 text-xs text-foreground/80">
        ({PLACEHOLDER_REVIEW_COUNT})
      </span>
    </div>
  );
}
