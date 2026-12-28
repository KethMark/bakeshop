"use client";

import { useState } from "react";
import Image from "next/image";
import { IconBan } from "@tabler/icons-react";

import { Stars } from "@/components/bakeshop/star-rating";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { drawerToast } from "@/components/ui/toast";
import {
  blockReasons,
  useBlockCustomer,
  useRemoveReview,
} from "@/lib/admin-customers";
import { cakeErrorMessage } from "@/lib/custom-cakes";

import type { CustomerDetail } from "./schema";

type Review = CustomerDetail["reviews"][number];

function saveWithToast(
  promise: Promise<unknown>,
  titles: { loading: string; success: string },
) {
  return drawerToast.promise(promise, {
    loading: { title: titles.loading },
    success: { title: titles.success },
    error: (error: unknown) => ({
      title: cakeErrorMessage(error, "Could not save. Please try again."),
    }),
  });
}

// "Block account" (with a reason and an optional note), or "Unblock" while
// the account is blocked
export function BlockButton({ customer }: { customer: CustomerDetail }) {
  const blockCustomer = useBlockCustomer(customer.id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<string>(blockReasons[0]);
  const [note, setNote] = useState("");

  if (customer.block) {
    return (
      <Button
        variant="outline"
        disabled={blockCustomer.isPending}
        onClick={() =>
          void saveWithToast(blockCustomer.mutateAsync(null), {
            loading: "Unblocking...",
            success: `${customer.name} can sign in again.`,
          }).catch(() => {})
        }
      >
        Unblock
      </Button>
    );
  }

  async function block() {
    try {
      await saveWithToast(blockCustomer.mutateAsync({ reason, note }), {
        loading: "Blocking...",
        success: `${customer.name} is blocked and signed out.`,
      });
      setOpen(false);
    } catch {
      // The toast already shows what went wrong
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="outline" className="text-destructive" />}
      >
        <IconBan data-icon="inline-start" aria-hidden="true" />
        Block account
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Block {customer.name}?</DialogTitle>
          <DialogDescription>
            For misuse or bad behaviour. You can unblock them any time.
          </DialogDescription>
        </DialogHeader>
        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel>Reason</FieldLabel>
            <Select
              value={reason}
              onValueChange={(value) => value && setReason(value)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {blockReasons.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="block-note">
              Note for admins
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            </FieldLabel>
            <Textarea
              id="block-note"
              value={note}
              maxLength={300}
              onChange={(event) => setNote(event.target.value)}
              placeholder="What happened?"
              className="min-h-16 text-sm"
            />
          </Field>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            <li>Signed out everywhere, and can&apos;t sign in again</li>
            <li>Can&apos;t order, review, or chat with Sugar</li>
            <li>Open orders stay, so you can cancel them</li>
          </ul>
        </FieldGroup>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={blockCustomer.isPending}
            onClick={block}
          >
            Block account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Asks before removing a review (with all its photos) or one photo of it
export function RemoveReviewDialog({
  customer,
  target,
  onClose,
}: {
  customer: CustomerDetail;
  // index set: just that photo
  target: { review: Review; index?: number } | null;
  onClose: () => void;
}) {
  const removeReview = useRemoveReview(customer.id);
  const firstName = customer.name.split(" ")[0] || "They";
  const photo = target?.index === undefined ? null : target.index;

  async function remove() {
    if (!target) return;
    try {
      await saveWithToast(
        removeReview.mutateAsync({
          reviewId: target.review.id,
          index: target.index,
        }),
        {
          loading: "Removing...",
          success: photo === null ? "Review removed." : "Photo removed.",
        },
      );
      onClose();
    } catch {
      // The toast already shows what went wrong
    }
  }

  return (
    <AlertDialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        {target && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {photo === null ? "Remove this review?" : "Remove this photo?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {photo === null
                  ? `The review${target.review.photos.length ? " and its photos come" : " comes"} off the shop for good. ${firstName} can write a new review later.`
                  : "Only this photo comes off. The rest of the review stays."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {photo === null ? (
              <div className="rounded-lg border p-3 text-sm">
                <p className="flex items-center gap-2 font-medium">
                  {target.review.productName}
                  <Stars value={target.review.rating} />
                </p>
                {target.review.comment && (
                  <p className="mt-1 text-xs wrap-anywhere text-foreground/80">
                    &ldquo;{target.review.comment}&rdquo;
                  </p>
                )}
              </div>
            ) : (
              <div className="relative h-40 overflow-hidden rounded-lg bg-muted">
                <Image
                  src={target.review.photos[photo] ?? ""}
                  unoptimized
                  alt=""
                  fill
                  sizes="400px"
                  className="object-contain"
                />
              </div>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={removeReview.isPending}
                onClick={remove}
              >
                {photo === null ? "Remove review" : "Remove photo"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
