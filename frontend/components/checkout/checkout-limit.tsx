import Link from "next/link";
import { IconAlertCircle } from "@tabler/icons-react";

import { ContactDialog } from "@/components/bakeshop/contact-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  MAX_COD_PIECES,
  MAX_ONLINE_PIECES,
  MAX_OPEN_COD_ORDERS,
  MAX_UNPAID_ORDERS,
  type OpenCod,
} from "@/lib/order-limits";

// cod: over a cash on delivery limit, with no other way to pay.
// payOnline: the same, but GCash and card are on.
export type CheckoutLimitKind = "cod" | "payOnline" | "online" | "unpaid";

const contactUs = (
  <>
    For a bigger order, please{" "}
    <ContactDialog
      trigger={
        <Button
          variant="link"
          className="h-auto p-0 text-foreground underline"
        />
      }
    >
      contact us
    </ContactDialog>
    .
  </>
);

// The limit the customer has reached. The same words as codProblem in
// backend/src/services/order.service.ts.
function codLimit({ orders, pieces }: OpenCod) {
  if (orders >= MAX_OPEN_COD_ORDERS)
    return `You already have ${MAX_OPEN_COD_ORDERS} open cash on delivery orders. You can place another once one is delivered or cancelled.`;
  if (pieces === 0)
    return `Cash on delivery is for up to ${MAX_COD_PIECES} pieces in total.`;
  const holding = `You have ${pieces} ${pieces === 1 ? "piece" : "pieces"} in open cash on delivery orders`;
  return pieces >= MAX_COD_PIECES
    ? `${holding}. You can order again once an order is delivered or cancelled.`
    : `${holding}, so you can order up to ${MAX_COD_PIECES - pieces} more.`;
}

// Why the order can't be placed like this, shown before the customer tries
export function CheckoutLimit({
  kind,
  cod,
}: {
  kind: CheckoutLimitKind;
  cod: OpenCod;
}) {
  // A smaller order wouldn't help either
  const noneLeft =
    cod.orders >= MAX_OPEN_COD_ORDERS || cod.pieces >= MAX_COD_PIECES;

  return (
    <Alert>
      <IconAlertCircle aria-hidden="true" />
      <AlertDescription>
        {kind === "cod" && (
          <>
            {codLimit(cod)} {!noneLeft && contactUs}
          </>
        )}
        {kind === "payOnline" &&
          `${codLimit(cod)} ${cod.orders === 0 ? "Please" : "Or"} pay for this order by GCash or card.`}
        {kind === "online" && (
          <>
            You can order up to {MAX_ONLINE_PIECES} pieces online at a time.{" "}
            {contactUs}
          </>
        )}
        {kind === "unpaid" && (
          <>
            You have {MAX_UNPAID_ORDERS} orders waiting for payment. Pay for one
            or cancel one on{" "}
            <Link href="/orders" className="font-medium text-foreground">
              My orders
            </Link>{" "}
            first.
          </>
        )}
      </AlertDescription>
    </Alert>
  );
}
