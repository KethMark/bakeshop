"use client";

import Image from "next/image";
import Link from "next/link";
import { IconCake } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { drawerToast } from "@/components/ui/toast";
import { pickAddress, useAddresses } from "@/lib/addresses";
import {
  cakeErrorMessage,
  cakeStatusInfo,
  cakeTitle,
  priceRange,
  formatCakeTime,
  useAcceptCakePrice,
  useCancelCakeRequest,
  type SentCakeRequest,
} from "@/lib/custom-cakes";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";

const sentOn = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
});

// A custom cake request on My Orders. Once the shop sends a price, the
// customer accepts it (placing a cash on delivery order to their default
// address) or declines it.
export function CakeRequestCard({ request }: { request: SentCakeRequest }) {
  const status = cakeStatusInfo[request.status];
  const details = [
    ...request.decorations,
    request.message && `"${request.message}"`,
  ].filter(Boolean);

  return (
    <article
      id={request.code}
      className="scroll-mt-32 rounded-xl border bg-background p-4 sm:p-5"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            Custom cake request · sent{" "}
            {sentOn.format(new Date(request.createdAt))}
          </p>
          <h2 className="text-sm font-semibold">{cakeTitle(request)}</h2>
        </div>
        <Badge variant="outline" className={cn("shrink-0", status.pill)}>
          {status.label}
        </Badge>
      </header>

      <div className="mt-3 flex gap-3">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-lg bg-muted">
          {request.photo ? (
            <Image
              src={request.photo}
              unoptimized
              alt=""
              fill
              sizes="80px"
              className="object-cover"
            />
          ) : (
            <IconCake
              className="absolute inset-0 m-auto size-8 text-muted-foreground"
              stroke={1.5}
            />
          )}
        </div>
        <div className="min-w-0 text-sm text-muted-foreground">
          {details.length > 0 && <p>{details.join(", ")}</p>}
          <p>
            {request.readyAt
              ? `Ready ${formatCakeTime(request.readyAt)}`
              : request.needBy && `Needed by ${formatCakeTime(request.needBy)}`}
          </p>
          {request.status === "Declined" && request.declineReason && (
            <p className="mt-1 text-foreground">
              The shop: {request.declineReason}
            </p>
          )}
          {request.status === "Accepted" && request.orderCode && (
            <Link
              href={`/orders#${encodeURIComponent(request.orderCode)}`}
              className="mt-1 inline-block font-medium text-foreground underline-offset-4 hover:underline"
            >
              Ordered as {request.orderCode}
            </Link>
          )}
        </div>
      </div>

      {request.status === "New" && <WaitingForPrice request={request} />}
      {request.status === "Price sent" && <PriceReady request={request} />}
    </article>
  );
}

function WaitingForPrice({ request }: { request: SentCakeRequest }) {
  const cancel = useCancelCakeRequest();

  return (
    <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
      <p className="text-xs text-muted-foreground">
        Estimate {priceRange(request.estimate)}. The shop replies with the final
        price here.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0 rounded-full text-xs"
        disabled={cancel.isPending}
        onClick={() => cancel.mutate(request.code)}
      >
        Cancel request
      </Button>
    </div>
  );
}

function PriceReady({ request }: { request: SentCakeRequest }) {
  const addresses = useAddresses();
  const accept = useAcceptCakePrice();
  const decline = useCancelCakeRequest();
  const address = pickAddress(addresses.data, null);
  const busy = accept.isPending || decline.isPending;

  async function handleAccept() {
    if (!address) return;
    try {
      const { orderCode } = await accept.mutateAsync({
        code: request.code,
        addressId: address.id,
      });
      drawerToast.add({ title: `Ordered as ${orderCode}.`, type: "success" });
    } catch (error) {
      drawerToast.add({
        title: cakeErrorMessage(error, "Could not place the order. Try again."),
        type: "warning",
      });
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-muted/40 p-4">
      <div>
        <p className="text-sm text-muted-foreground">Whiskly&apos;s price</p>
        <p className="text-2xl font-semibold tabular-nums">
          {peso.format(request.price ?? 0)}
        </p>
        <p className="text-xs text-muted-foreground">
          {address
            ? `+ delivery to ${address.city} · cash on delivery`
            : "+ delivery · cash on delivery"}
        </p>
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-full"
          disabled={busy}
          onClick={() => decline.mutate(request.code)}
        >
          Decline
        </Button>
        {address || addresses.isPending ? (
          <Button
            type="button"
            className="rounded-full"
            disabled={busy || !address}
            onClick={handleAccept}
          >
            Accept and place order
          </Button>
        ) : (
          <Link
            href="/checkout"
            className={cn(buttonVariants(), "rounded-full")}
          >
            Add a delivery address
          </Link>
        )}
      </div>
    </div>
  );
}
