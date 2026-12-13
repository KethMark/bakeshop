"use client";

import { useState, type FormEvent } from "react";
import { IconStarFilled } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { drawerToast } from "@/components/ui/toast";
import {
  MAX_COMMENT_LENGTH,
  ratingWords,
  reviewErrorMessage,
  useDeleteReview,
  useSaveReview,
  type MyReview,
} from "@/lib/reviews";
import { cn } from "@/lib/utils";

type ReviewFormProps = {
  productId: number;
  productName: string;
  // How the customer's name appears on reviews, e.g. "Ana C."
  displayName: string;
  existing: MyReview | null;
  onDone: () => void;
};

// The contents of the "Write a review" dialog
export function ReviewForm({
  productId,
  productName,
  displayName,
  existing,
  onDone,
}: ReviewFormProps) {
  const saveReview = useSaveReview(productId);
  const deleteReview = useDeleteReview(productId);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [ratingError, setRatingError] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const isBusy = saveReview.isPending || deleteReview.isPending;
  const shownRating = hovered || rating;

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (rating === 0) {
      setRatingError(true);
      return;
    }

    try {
      await drawerToast.promise(saveReview.mutateAsync({ rating, comment }), {
        loading: { title: "Saving your review..." },
        success: { title: "Review saved." },
        error: (error: unknown) => ({
          title: reviewErrorMessage(
            error,
            "Could not save your review. Please try again.",
          ),
        }),
      });
      onDone();
    } catch {
      // The toast already shows what went wrong
    }
  }

  async function handleDelete() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }

    try {
      await drawerToast.promise(deleteReview.mutateAsync(), {
        loading: { title: "Deleting your review..." },
        success: { title: "Review deleted." },
        error: (error: unknown) => ({
          title: reviewErrorMessage(
            error,
            "Could not delete your review. Please try again.",
          ),
        }),
      });
      onDone();
    } catch {
      setConfirmingDelete(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="wrap-anywhere">Review {productName}</DialogTitle>
        <DialogDescription>
          Your name shows as &ldquo;{displayName}&rdquo;.
        </DialogDescription>
      </DialogHeader>

      <form noValidate onSubmit={handleSave} className="grid gap-4">
        <fieldset className="grid gap-1">
          <legend className="mb-1 text-sm font-medium">Your rating</legend>

          <div className="flex items-center gap-3">
            {/* Native radio buttons: arrow keys and screen readers work */}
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
                    checked={rating === star}
                    onChange={() => {
                      setRating(star);
                      setRatingError(false);
                    }}
                    aria-describedby={ratingError ? "rating-error" : undefined}
                    className="peer sr-only"
                  />
                  <IconStarFilled
                    aria-hidden="true"
                    className={cn(
                      "size-7 rounded-sm transition-colors peer-focus-visible:ring-3 peer-focus-visible:ring-ring/30",
                      star <= shownRating
                        ? "text-brand-star"
                        : "text-muted-foreground/25",
                    )}
                  />
                  <span className="sr-only">
                    {star} {star === 1 ? "star" : "stars"}, {ratingWords[star - 1]}
                  </span>
                </label>
              ))}
            </div>

            {shownRating > 0 && (
              <span className="text-xs text-muted-foreground">
                {shownRating} · {ratingWords[shownRating - 1]}
              </span>
            )}
          </div>

          {ratingError && (
            <p id="rating-error" role="alert" className="text-xs text-destructive">
              Pick from 1 to 5 stars.
            </p>
          )}
        </fieldset>

        <div className="grid gap-1">
          <label htmlFor="review-comment" className="text-sm font-medium">
            Comment (optional)
          </label>
          <Textarea
            id="review-comment"
            value={comment}
            maxLength={MAX_COMMENT_LENGTH}
            onChange={(event) => setComment(event.target.value)}
            placeholder="How was it? Taste, freshness, packaging..."
            aria-describedby="review-comment-count"
            className="min-h-20 rounded-md text-sm"
          />
          <p
            id="review-comment-count"
            className="text-right text-xs text-muted-foreground tabular-nums"
          >
            {comment.length} / {MAX_COMMENT_LENGTH}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {existing && (
            <Button
              type="button"
              variant={confirmingDelete ? "destructive" : "ghost"}
              className={cn(
                "mr-auto rounded-md",
                !confirmingDelete && "text-destructive",
              )}
              disabled={isBusy}
              onClick={handleDelete}
            >
              {confirmingDelete ? "Confirm delete" : "Delete review"}
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            className="ml-auto rounded-md"
            disabled={isBusy}
            onClick={onDone}
          >
            Cancel
          </Button>
          <Button type="submit" className="rounded-md" disabled={isBusy}>
            Save review
          </Button>
        </div>
      </form>
    </>
  );
}