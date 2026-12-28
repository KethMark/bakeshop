"use client";

import { useState } from "react";
import { IconPencil, IconStar } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth";
import type { Product } from "@/lib/products";
import {
  shortName,
  timeAgo,
  useMyReview,
  useProductReviews,
  type PublicReview,
} from "@/lib/reviews";

import { ContactDialog } from "./contact-form";
import { ReviewForm } from "./review-dialog";
import { ReviewPhotos } from "./review-photos";
import { StarRating, Stars } from "./star-rating";

// Reviews count as edited when changed more than a minute after posting
const EDIT_GRACE_MS = 60_000;

export function ProductReviews({ product }: { product: Product }) {
  const { data: session } = useSession();
  const reviews = useProductReviews(product.id);
  const mine = useMyReview(product.id, !!session);
  const [writing, setWriting] = useState(false);

  const firstPage = reviews.data?.pages[0];
  const allReviews = reviews.data?.pages.flatMap((page) => page.reviews) ?? [];
  // The product's own numbers show until the reviews load
  const average = firstPage?.average ?? product.rating.average;
  const count = firstPage?.count ?? product.rating.count;

  return (
    <section
      aria-labelledby="reviews-heading"
      className="rounded-xl border p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 id="reviews-heading" className="text-sm font-semibold">
            Customer reviews
          </h2>
          {count === 0 ? (
            <StarRating average={0} count={0} />
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <span role="img" aria-label={`Rated ${average} out of 5`}>
                <Stars value={average} />
              </span>
              <span>
                <span className="font-semibold text-foreground">{average}</span>{" "}
                out of 5 · {count} {count === 1 ? "review" : "reviews"}
              </span>
            </p>
          )}
        </div>

        {/* Only customers with a delivered order for this product */}
        {mine.data?.canReview && session && (
          <Dialog open={writing} onOpenChange={setWriting}>
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-full text-xs"
                />
              }
            >
              <IconPencil
                data-icon="inline-start"
                className="size-3.5"
                aria-hidden="true"
              />
              {mine.data.review ? "Edit your review" : "Write a review"}
            </DialogTrigger>

            <DialogContent className="sm:max-w-md">
              <ReviewForm
                productId={product.id}
                productName={product.name}
                displayName={shortName(session.user.name)}
                existing={mine.data.review}
                onDone={() => setWriting(false)}
              />
            </DialogContent>
          </Dialog>
        )}
      </div>

      <div className="mt-3">
        {reviews.isPending ? (
          <div className="space-y-3 border-t pt-3">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : reviews.isError ? (
          <p role="alert" className="border-t pt-3 text-xs text-destructive">
            Could not load reviews. Refresh the page to try again.
          </p>
        ) : allReviews.length === 0 ? (
          <Empty className="rounded-none border-t border-solid p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconStar aria-hidden="true" />
              </EmptyMedia>
              <EmptyDescription>
                Customers who receive this item can leave the first review.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-y border-t">
            {allReviews.map((review) => (
              <ReviewItem key={review.id} review={review} />
            ))}
          </ul>
        )}

        {reviews.hasNextPage && (
          <div className="mt-3 text-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full text-xs"
              disabled={reviews.isFetchingNextPage}
              onClick={() => reviews.fetchNextPage()}
            >
              {reviews.isFetchingNextPage ? "Loading..." : "Show more reviews"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

function ReviewItem({ review }: { review: PublicReview }) {
  const edited =
    new Date(review.updatedAt).getTime() -
      new Date(review.createdAt).getTime() >
    EDIT_GRACE_MS;

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className="text-xs font-semibold">{review.name}</span>
        <span role="img" aria-label={`${review.rating} out of 5 stars`}>
          <Stars value={review.rating} />
        </span>
        <span className="text-xs text-muted-foreground">
          · <time dateTime={review.createdAt}>{timeAgo(review.createdAt)}</time>
          {edited && " · edited"} ·{" "}
          <ContactDialog
            trigger={
              <button
                type="button"
                className="rounded-sm underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              />
            }
            draft={{ topic: "Report a review", reviewId: review.id }}
          >
            Report
          </ContactDialog>
        </span>
      </div>
      {review.comment && (
        <p className="mt-1 text-xs leading-relaxed whitespace-pre-line text-foreground/80 wrap-anywhere">
          {review.comment}
        </p>
      )}
      <ReviewPhotos
        photos={review.photos}
        name={review.name}
        caption={
          <>
            <span className="flex items-center justify-center gap-2">
              <span className="font-semibold">{review.name}</span>
              <span role="img" aria-label={`${review.rating} out of 5 stars`}>
                <Stars value={review.rating} />
              </span>
            </span>
            {review.comment && (
              <p className="mx-auto mt-1 max-w-md whitespace-pre-line text-foreground/80 wrap-anywhere">
                {review.comment}
              </p>
            )}
          </>
        }
      />
    </li>
  );
}
