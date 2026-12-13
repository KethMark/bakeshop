"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import { IconPhotoPlus, IconStarFilled, IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { drawerToast } from "@/components/ui/toast";
import { shrinkPhoto } from "@/lib/ai";
import {
  MAX_COMMENT_LENGTH,
  MAX_REVIEW_PHOTOS,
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
  // Photos already on the review, and new ones with a preview link
  const [keptPhotos, setKeptPhotos] = useState(existing?.photos ?? []);
  const [newPhotos, setNewPhotos] = useState<{ file: File; url: string }[]>([]);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const newPhotosRef = useRef(newPhotos);

  const isBusy = saveReview.isPending || deleteReview.isPending;
  const shownRating = hovered || rating;
  const photoCount = keptPhotos.length + newPhotos.length;

  // Frees the preview links when the dialog closes
  useEffect(() => {
    newPhotosRef.current = newPhotos;
  });
  useEffect(
    () => () =>
      newPhotosRef.current.forEach((photo) => URL.revokeObjectURL(photo.url)),
    [],
  );

  // Shrunk to 1,000 px in the browser, like photos sent to Sugar, so they
  // upload fast. Extra photos past the limit are left out.
  async function addPhotos(files: FileList | null) {
    const room = MAX_REVIEW_PHOTOS - photoCount;
    const picked = Array.from(files ?? []).slice(0, room);
    const shrunk = await Promise.all(picked.map(shrinkPhoto));
    setNewPhotos((photos) => [
      ...photos,
      ...shrunk.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  }

  function removeNewPhoto(url: string) {
    URL.revokeObjectURL(url);
    setNewPhotos((photos) => photos.filter((photo) => photo.url !== url));
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (rating === 0) {
      setRatingError(true);
      return;
    }

    try {
      const review = saveReview.mutateAsync({
        rating,
        comment,
        keepPhotos: keptPhotos.map((photo) => photo.key),
        photos: newPhotos.map((photo) => photo.file),
      });
      await drawerToast.promise(review, {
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

        <div className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <span id="review-photos-label" className="text-sm font-medium">
              Photos (optional)
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {photoCount} / {MAX_REVIEW_PHOTOS}
            </span>
          </div>

          <div
            role="group"
            aria-labelledby="review-photos-label"
            aria-describedby="review-photos-hint"
            className="flex flex-wrap gap-2.5"
          >
            {[
              ...keptPhotos.map((photo) => ({
                url: photo.url,
                remove: () =>
                  setKeptPhotos((photos) =>
                    photos.filter((kept) => kept.key !== photo.key),
                  ),
              })),
              ...newPhotos.map((photo) => ({
                url: photo.url,
                remove: () => removeNewPhoto(photo.url),
              })),
            ].map((photo, index) => (
              <div key={photo.url} className="relative size-19">
                <div className="relative size-full overflow-hidden rounded-md border bg-muted">
                  <Image
                    src={photo.url}
                    alt={`Photo ${index + 1}`}
                    fill
                    sizes="76px"
                    unoptimized={photo.url.startsWith("blob:")}
                    className="object-cover"
                  />
                </div>
                <Button
                  type="button"
                  size="icon-xs"
                  onClick={photo.remove}
                  disabled={isBusy}
                  aria-label={`Remove photo ${index + 1}`}
                  className="absolute -top-1.5 -right-1.5 size-5.5 rounded-full border-2 border-background"
                >
                  <IconX />
                </Button>
              </div>
            ))}

            {photoCount < MAX_REVIEW_PHOTOS && (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={isBusy}
                className="flex size-19 flex-col items-center justify-center gap-1 rounded-md border-[1.5px] border-dashed border-muted-foreground/30 text-[11px] text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50"
              >
                <IconPhotoPlus className="size-5" stroke={1.6} aria-hidden="true" />
                Add photo
              </button>
            )}
            <input
              ref={photoInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(event) => {
                void addPhotos(event.target.files);
                event.target.value = "";
              }}
            />
          </div>
          <p id="review-photos-hint" className="text-xs text-muted-foreground">
            Up to {MAX_REVIEW_PHOTOS} photos. JPEG, PNG or WebP.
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