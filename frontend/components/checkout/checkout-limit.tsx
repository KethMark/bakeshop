import Link from "next/link";
import { IconAlertCircle } from "@tabler/icons-react";

import { ContactDialog } from "@/components/bakeshop/contact-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  MAX_COD_PIECES,
  MAX_ONLINE_PIECES,
  MAX_UNPAID_ORDERS,
} from "@/lib/order-limits";

// cod: too many pieces for cash on delivery, with no other way to pay.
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

// Why the order can't be placed like this, shown before the customer tries
export function CheckoutLimit({ kind }: { kind: CheckoutLimitKind }) {
  return (
    <Alert>
      <IconAlertCircle aria-hidden="true" />
      <AlertDescription>
        {kind === "cod" && (
          <>
            Cash on delivery is for up to {MAX_COD_PIECES} pieces in total.{" "}
            {contactUs}
          </>
        )}
        {kind === "payOnline" &&
          `Cash on delivery is for up to ${MAX_COD_PIECES} pieces in total. Please pay for this order by GCash or card.`}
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
