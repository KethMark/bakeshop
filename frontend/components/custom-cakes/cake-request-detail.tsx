"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { IconCake, IconSend, IconSparkles, IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { drawerToast } from "@/components/ui/toast";
import {
  cakeErrorMessage,
  formatCakeTime,
  priceRange,
  sizeLabels,
  toLocalInput,
  useDeclineCakeRequest,
  useSendCakePrice,
  type AdminCakeRequest,
} from "@/lib/custom-cakes";
import { peso } from "@/lib/products";

// One request: the photo, Sugar's notes and the details, then the price and
// ready time to send (or a reason to decline)
export function CakeRequestDetail({ request }: { request: AdminCakeRequest }) {
  const firstName = request.customer.name.split(" ")[0] || "the customer";
  const open = request.status === "New" || request.status === "Price sent";
  const details: [string, string | null][] = [
    ["Size", sizeLabels[request.size] ?? request.size],
    ["Flavor", request.flavor],
    ["Frosting", request.frosting],
    ["Decorations", request.decorations.join(", ") || null],
    ["Message", request.message],
    ["Need it by", request.needBy && formatCakeTime(request.needBy)],
    ["Customer's note", request.notes],
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {request.customer.name} · {request.code}
        </CardTitle>
        <CardDescription>
          Sent {formatCakeTime(request.createdAt)} · {request.customer.email}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
            {request.photo ? (
              <a href={request.photo} target="_blank" rel="noreferrer">
                <Image
                  src={request.photo}
                  unoptimized
                  alt={`${request.customer.name}'s cake photo`}
                  fill
                  sizes="160px"
                  className="object-cover"
                />
              </a>
            ) : (
              <IconCake
                className="absolute inset-0 m-auto size-10 text-muted-foreground"
                stroke={1.5}
              />
            )}
          </div>
          <div className="flex flex-col gap-3">
            {request.sugarNotes && (
              <p className="flex gap-2 rounded-xl bg-brand-banner p-3 text-sm text-brand-caramel">
                <IconSparkles className="mt-0.5 size-4 shrink-0" stroke={1.5} />
                {request.sugarNotes}
              </p>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {details.map(
                ([label, value]) =>
                  value && (
                    <div key={label} className="contents">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ),
              )}
            </dl>
          </div>
        </div>

        {open ? (
          <PriceForm request={request} firstName={firstName} />
        ) : (
          <p className="rounded-xl border bg-muted/40 p-4 text-sm">
            {request.status === "Accepted" && request.orderCode ? (
              <>
                {firstName} accepted {peso.format(request.price ?? 0)}.
                It&apos;s order{" "}
                <Link
                  href="/admin/orders"
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {request.orderCode}
                </Link>{" "}
                on the Orders page.
              </>
            ) : request.status === "Declined" ? (
              <>You declined it: {request.declineReason}</>
            ) : (
              <>{firstName} cancelled this request.</>
            )}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function PriceForm({
  request,
  firstName,
}: {
  request: AdminCakeRequest;
  firstName: string;
}) {
  const sendPrice = useSendCakePrice();
  const [price, setPrice] = useState(
    String(request.price ?? request.estimate.low),
  );
  const [readyAt, setReadyAt] = useState(
    toLocalInput(request.readyAt ?? request.needBy),
  );
  const valid = Number(price) >= 1 && readyAt !== "";

  async function handleSend() {
    try {
      await sendPrice.mutateAsync({
        code: request.code,
        price: Number(price),
        readyAt,
      });
      drawerToast.add({ title: `Price sent to ${firstName}.`, type: "success" });
    } catch (error) {
      drawerToast.add({
        title: cakeErrorMessage(error, "Could not send the price. Try again."),
        type: "warning",
      });
    }
  }

  return (
    <div className="rounded-xl border bg-muted/40 p-4">
      <FieldGroup className="gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="cake-price">Price (₱)</FieldLabel>
            <Input
              id="cake-price"
              type="number"
              min={1}
              step={50}
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
            <FieldDescription>
              Price list says {priceRange(request.estimate)} for this.
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="cake-ready">Ready on</FieldLabel>
            <Input
              id="cake-ready"
              type="datetime-local"
              value={readyAt}
              onChange={(event) => setReadyAt(event.target.value)}
            />
            <FieldDescription>
              The delivery fee is added to the order as usual.
            </FieldDescription>
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={!valid || sendPrice.isPending}
            onClick={handleSend}
          >
            <IconSend aria-hidden="true" />
            {request.status === "Price sent"
              ? `Update price for ${firstName}`
              : `Send price to ${firstName}`}
          </Button>
          <DeclineRequest request={request} />
        </div>
      </FieldGroup>
    </div>
  );
}

function DeclineRequest({ request }: { request: AdminCakeRequest }) {
  const decline = useDeclineCakeRequest();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  async function handleDecline() {
    try {
      await decline.mutateAsync({ code: request.code, reason });
      setOpen(false);
    } catch (error) {
      drawerToast.add({
        title: cakeErrorMessage(error, "Could not decline. Try again."),
        type: "warning",
      });
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <IconX aria-hidden="true" />
        Decline
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => !decline.isPending && setOpen(next)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Decline {request.customer.name}&apos;s request?
            </DialogTitle>
            <DialogDescription>
              The customer sees your reason on My orders.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label="Reason"
            placeholder="We're fully booked that week."
            maxLength={300}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" disabled={decline.isPending} />}
            >
              Keep it
            </DialogClose>
            <Button
              variant="destructive"
              disabled={!reason.trim() || decline.isPending}
              onClick={handleDecline}
            >
              Decline request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
