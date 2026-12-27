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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { drawerToast } from "@/components/ui/toast";
import { cakeErrorMessage } from "@/lib/custom-cakes";
import { useSendFeedback } from "@/lib/feedback";

// How long a visitor browses before we ask for feedback
const FEEDBACK_DELAY_MS = 15 * 60 * 1000;
// When this visit started, kept in this tab so a reload doesn't restart it
const STARTED_KEY = "feedback-started-at";
// Set once the visitor sends or closes the form, so we only ask once
const DONE_KEY = "feedback-done";

// Asks shoppers how the site is, 15 minutes after they open it. Not on
// checkout, so it never gets in the way of paying.
export function FeedbackDialog() {
  const pathname = usePathname();
  const sendFeedback = useSendFeedback();
  const [due, setDue] = useState(false);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DONE_KEY)) return;
      const started = Number(sessionStorage.getItem(STARTED_KEY)) || Date.now();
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

  const errors = {
    rating: rating === 0 && "Pick from 1 to 5 stars.",
    comment: comment.trim().length < 3 && "Tell us a little about it.",
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (errors.rating || errors.comment) {
      setShowErrors(true);
      return;
    }

    try {
      await drawerToast.promise(
        sendFeedback.mutateAsync({ rating, comment: comment.trim() }),
        {
          loading: { title: "Sending..." },
          success: { title: "Thanks for your feedback." },
          error: (error: unknown) => ({
            title: cakeErrorMessage(error, "Could not send. Please try again."),
          }),
        },
      );
      setSent(true);
    } catch {
      // The toast already shows what went wrong
    }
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
              <IconCircleCheck
                className="mt-0.5 size-4 shrink-0"
                stroke={1.5}
              />
              Thank you! Your feedback helps us bake a better shop.
            </p>
            <Button className="justify-self-end" onClick={close}>
              Done
            </Button>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit}>
            <FieldGroup className="gap-4">
              <FieldSet>
                <FieldLegend variant="label" className="mb-2">
                  Rate your experience
                </FieldLegend>
                <Field
                  data-invalid={showErrors && !!errors.rating}
                  className="gap-1"
                >
                  <StarPicker
                    value={rating}
                    onChange={setRating}
                    errorId={
                      showErrors && errors.rating
                        ? "feedback-rating-error"
                        : undefined
                    }
                  />
                  {showErrors && (
                    <FieldError id="feedback-rating-error">
                      {errors.rating}
                    </FieldError>
                  )}
                </Field>
              </FieldSet>

              <Field
                data-invalid={showErrors && !!errors.comment}
                className="gap-1.5"
              >
                <FieldLabel htmlFor="feedback-comment">
                  Anything we could do better?
                </FieldLabel>
                <Textarea
                  id="feedback-comment"
                  value={comment}
                  maxLength={1000}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Finding cakes, ordering, delivery..."
                  aria-invalid={showErrors && !!errors.comment}
                  aria-describedby={
                    showErrors && errors.comment
                      ? "feedback-comment-error"
                      : undefined
                  }
                  className="min-h-20 rounded-md text-sm"
                />
                {showErrors && (
                  <FieldError id="feedback-comment-error">
                    {errors.comment}
                  </FieldError>
                )}
              </Field>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={sendFeedback.isPending}
                  onClick={close}
                >
                  Not now
                </Button>
                <Button type="submit" disabled={sendFeedback.isPending}>
                  Send feedback
                </Button>
              </div>
            </FieldGroup>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
