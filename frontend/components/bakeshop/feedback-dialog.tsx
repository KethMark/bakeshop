"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { IconCircleCheck } from "@tabler/icons-react";

import { StarPicker } from "@/components/bakeshop/star-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

// How long a visitor browses before we ask for feedback
const FEEDBACK_DELAY_MS = 3 * 60 * 1000;
// When this visit started, kept in this tab so a reload doesn't restart it
const STARTED_KEY = "feedback-started-at";
// Set once the visitor sends or closes the form, so we only ask once
const DONE_KEY = "feedback-done";

// Asks shoppers how the site is, 3 minutes after they open it. Not on
// checkout, so it never gets in the way of paying.
export function FeedbackDialog() {
  const pathname = usePathname();
  const [due, setDue] = useState(false);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [ratingError, setRatingError] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DONE_KEY)) return;
      const started =
        Number(sessionStorage.getItem(STARTED_KEY)) || Date.now();
      sessionStorage.setItem(STARTED_KEY, String(started));
      const timer = setTimeout(
        () => setDue(true),
        Math.max(started + FEEDBACK_DELAY_MS - Date.now(), 0),
      );
      return () => clearTimeout(timer);
    } catch {
      // Storage is blocked, so we can't tell if we asked before
    }
  }, []);

  // Waits until they leave checkout if the time comes up there
  if (due && !open && pathname !== "/checkout") {
    setDue(false);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {
      // Storage is blocked; we may ask again next visit
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating === 0) {
      setRatingError(true);
      return;
    }
    // Preview: where feedback is saved is still to be decided
    setSent(true);
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && close()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>How&apos;s your visit so far?</DialogTitle>
          <DialogDescription>
            Tell us what you think of Whiskly. It takes less than a minute.
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <div className="grid gap-4">
            <p className="flex gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">
              <IconCircleCheck className="mt-0.5 size-4 shrink-0" stroke={1.5} />
              Thank you! Your feedback helps us bake a better shop.
            </p>
            <Button className="justify-self-end" onClick={close}>
              Done
            </Button>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="grid gap-4">
            <fieldset className="grid gap-1">
              <legend className="mb-1 text-sm font-medium">
                Rate your experience
              </legend>
              <StarPicker
                value={rating}
                onChange={(star) => {
                  setRating(star);
                  setRatingError(false);
                }}
                errorId={ratingError ? "feedback-rating-error" : undefined}
              />
              {ratingError && (
                <p
                  id="feedback-rating-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  Pick from 1 to 5 stars.
                </p>
              )}
            </fieldset>

            <div className="grid gap-1">
              <label htmlFor="feedback-comment" className="text-sm font-medium">
                Anything we could do better? (optional)
              </label>
              <Textarea
                id="feedback-comment"
                value={comment}
                maxLength={1000}
                onChange={(event) => setComment(event.target.value)}
                placeholder="Finding cakes, ordering, delivery..."
                className="min-h-20 rounded-md text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={close}>
                Not now
              </Button>
              <Button type="submit">Send feedback</Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
