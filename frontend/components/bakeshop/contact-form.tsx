"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import {
  IconArrowBackUp,
  IconCircleCheck,
  IconPhotoPlus,
} from "@tabler/icons-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { shrinkPhoto } from "@/lib/ai";
import { useSession } from "@/lib/auth";
import { cakeErrorMessage } from "@/lib/custom-cakes";
import {
  concernTopics,
  formatConcernDate,
  ORDER_PROBLEM,
  SHOP_EMAIL,
  useSendConcern,
  useSendFollowUp,
  type ConcernDraft,
  type ConcernTopic,
} from "@/lib/concerns";
import { useMyOrders, type MyOrder } from "@/lib/my-orders";

const pickedClass =
  "aria-pressed:bg-primary aria-pressed:text-primary-foreground rounded-full";

// "ORD-2026-6DDA · Ube Cheese Cake · Dec 15"
function orderLabel(order: MyOrder) {
  const date = new Date(order.createdAt).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });
  return [order.orderId, order.items[0]?.name, date]
    .filter(Boolean)
    .join(" · ");
}

function EmailLink() {
  return (
    <a
      href={`mailto:${SHOP_EMAIL}`}
      className="font-medium text-foreground underline underline-offset-4"
    >
      {SHOP_EMAIL}
    </a>
  );
}

// A button (trigger, labelled children) that opens the contact form in a
// dialog. Used by the footer and the Terms and Privacy pages.
export function ContactDialog({
  trigger,
  children,
  draft,
}: {
  trigger: ReactElement;
  children: ReactNode;
  draft?: ConcernDraft;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Contact Whiskly</DialogTitle>
          <DialogDescription>
            We usually reply within a day. You can also email <EmailLink />.
          </DialogDescription>
        </DialogHeader>
        <ContactForm draft={draft} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

type ContactFormProps = {
  draft?: ConcernDraft;
  // Sugar's chat card: no Cancel, and a note stays after sending
  inChat?: boolean;
  onDone?: () => void;
};

// The one contact form, for the footer, the legal pages and Sugar. You need
// to be signed in; replies go to your account's email. A draft with
// followUp sends a follow-up on that concern: its topic and order stay as
// they were, and its photo is kept.
export function ContactForm({
  draft,
  inChat = false,
  onDone,
}: ContactFormProps) {
  const { data: session, isPending: sessionPending } = useSession();
  const orders = useMyOrders(!!session);
  const sendConcern = useSendConcern();
  const sendFollowUp = useSendFollowUp();
  const followUp = draft?.followUp;

  const [topic, setTopic] = useState<ConcernTopic | "">(draft?.topic ?? "");
  const [order, setOrder] = useState(draft?.order ?? "");
  const [message, setMessage] = useState(draft?.message ?? "");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  // Frees the preview link when it changes or the form closes
  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url);
    },
    [photo],
  );

  if (sessionPending) return null;

  if (!session) {
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p className="text-muted-foreground">
          Sign in so we know who&apos;s writing and can reply to your email. Or
          email <EmailLink /> directly.
        </p>
        <Link href="/login" className={buttonVariants({ className: "w-fit" })}>
          Sign in
        </Link>
      </div>
    );
  }

  if (sent) {
    return (
      <p className="flex gap-2 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">
        <IconCircleCheck className="mt-0.5 size-4 shrink-0" stroke={1.5} />
        <span>
          <span className="font-medium">
            {followUp ? "Follow-up sent" : "Sent to Whiskly"}
          </span>{" "}
          · Concern {sent}
          <span className="block text-green-800">
            We&apos;ll reply to {session.user.email}.
          </span>
        </span>
      </p>
    );
  }

  const needsEvidence = topic === ORDER_PROBLEM && !followUp;
  const errors = {
    topic: !topic && "Pick what it's about",
    order: needsEvidence && !order && "Pick the order",
    message:
      message.trim().length < 10 &&
      "Tell us a bit more (at least 10 characters)",
    photo: needsEvidence && !photo && "Add a photo of the problem",
  };
  const busy = sendConcern.isPending || sendFollowUp.isPending;
  const orderList = orders.data ?? [];
  const pickedOrder = orderList.find((o) => o.orderId === order);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    const shrunk = await shrinkPhoto(file);
    setPhoto({ file: shrunk, url: URL.createObjectURL(shrunk) });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!topic || Object.values(errors).some(Boolean)) {
      setShowErrors(true);
      return;
    }

    try {
      const source = inChat ? "sugar" : "form";
      const sending = followUp
        ? sendFollowUp.mutateAsync({
            id: followUp.id,
            message: message.trim(),
            source,
          })
        : sendConcern.mutateAsync({
            topic,
            order,
            reviewId: draft?.reviewId ?? null,
            message: message.trim(),
            photo: photo?.file ?? null,
            source,
          });
      const { code } = await drawerToast.promise(sending, {
        loading: { title: "Sending..." },
        success: { title: "Sent. We'll reply by email." },
        error: (error: unknown) => ({
          title: cakeErrorMessage(error, "Could not send. Please try again."),
        }),
      });
      if (inChat) setSent(code);
      onDone?.();
    } catch {
      // The toast already shows what went wrong
    }
  }

  const error = (message: string | false) =>
    showErrors && message ? <FieldError>{message}</FieldError> : null;

  return (
    <form noValidate onSubmit={handleSubmit}>
      <FieldGroup className="gap-4">
        {followUp && (
          <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
            <IconArrowBackUp className="size-4 shrink-0" stroke={1.6} />
            <span>
              Follow-up to{" "}
              <span className="font-semibold">{followUp.code}</span> · sent{" "}
              {formatConcernDate(followUp.sentAt)} · no reply yet
            </span>
          </p>
        )}
        <Field data-invalid={showErrors && !!errors.topic}>
          <FieldLabel>What&apos;s it about?</FieldLabel>
          <ToggleGroup
            variant="outline"
            size="sm"
            className="flex-wrap"
            value={topic ? [topic] : []}
            disabled={!!followUp}
            onValueChange={(value) =>
              setTopic((value[0] as ConcernTopic) ?? "")
            }
          >
            {concernTopics.map((item) => (
              <ToggleGroupItem
                key={item}
                value={item}
                aria-invalid={showErrors && !!errors.topic}
                className={pickedClass}
              >
                {item}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {error(errors.topic)}
        </Field>

        {draft?.reviewId && (
          <FieldDescription>
            We&apos;ll look at the review you&apos;re reporting.
          </FieldDescription>
        )}

        <Field data-invalid={showErrors && !!errors.order}>
          <FieldLabel>
            Order
            {!needsEvidence && (
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            )}
          </FieldLabel>
          <Select
            value={order || null}
            onValueChange={(value) => setOrder(value ?? "")}
            disabled={busy || !!followUp}
          >
            <SelectTrigger
              aria-invalid={showErrors && !!errors.order}
              className="w-full **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
            >
              <SelectValue>
                {pickedOrder
                  ? orderLabel(pickedOrder)
                  : order ||
                    (orderList.length ? "Choose an order" : "No orders yet")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {!needsEvidence && (
                  <SelectItem value={null}>No order</SelectItem>
                )}
                {orderList.map((item) => (
                  <SelectItem key={item.id} value={item.orderId}>
                    {orderLabel(item)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {error(errors.order)}
        </Field>

        <Field data-invalid={showErrors && !!errors.message}>
          <FieldLabel htmlFor="concern-message">Message</FieldLabel>
          <Textarea
            id="concern-message"
            aria-invalid={showErrors && !!errors.message}
            value={message}
            maxLength={1000}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="What happened, and how can we help?"
            className="min-h-20 text-sm"
          />
          {error(errors.message)}
        </Field>

        {followUp ? (
          <FieldDescription>
            The photo from {followUp.code} is kept, no need to add it again.
          </FieldDescription>
        ) : (
          <Field data-invalid={showErrors && !!errors.photo}>
            <FieldLabel htmlFor="concern-photo">
              Photo
              {!needsEvidence && (
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              )}
            </FieldLabel>
            <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed p-2.5 text-sm text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
              {photo ? (
                <span className="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted">
                  <Image
                    src={photo.url}
                    alt="Your photo"
                    fill
                    sizes="40px"
                    unoptimized
                    className="object-cover"
                  />
                </span>
              ) : (
                <IconPhotoPlus className="size-5 shrink-0" stroke={1.6} />
              )}
              <span className="min-w-0 truncate">
                {photo ? (
                  <>
                    {photo.file.name} ·{" "}
                    <span className="text-foreground underline">Change</span>
                  </>
                ) : needsEvidence ? (
                  "Add a photo of the problem"
                ) : (
                  "Add a photo"
                )}
              </span>
              <input
                id="concern-photo"
                aria-invalid={showErrors && !!errors.photo}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={busy}
                onChange={(event) => {
                  void pickPhoto(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </label>
            {error(errors.photo)}
          </Field>
        )}

        <p className="text-xs text-muted-foreground">
          We&apos;ll reply to {session.user.email}.
        </p>

        {inChat ? (
          <Button type="submit" className="w-full" disabled={busy}>
            {followUp ? "Send follow-up" : "Send to Whiskly"}
          </Button>
        ) : (
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={onDone}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              Send
            </Button>
          </div>
        )}
      </FieldGroup>
    </form>
  );
}
