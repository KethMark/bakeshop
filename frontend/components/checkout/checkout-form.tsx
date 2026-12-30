"use client";

import {
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import { drawerToast } from "@/components/ui/toast";
import { useSession } from "@/lib/auth";
import { pickAddress, useAddresses } from "@/lib/addresses";
import { checkoutSchema } from "@/lib/checkout-schema";
import { useMyOrders } from "@/lib/my-orders";
import {
  MAX_COD_PIECES,
  MAX_ONLINE_PIECES,
  MAX_OPEN_COD_ORDERS,
  MAX_UNPAID_ORDERS,
  openCod,
  unpaidOrders,
} from "@/lib/order-limits";
import {
  orderErrorMessage,
  usePlaceOrder,
  type OrderLine,
} from "@/lib/orders";
import { onlinePaymentsOn } from "@/lib/payment-methods";
import { CheckoutAddress } from "./checkout-address";
import { CheckoutLimit, type CheckoutLimitKind } from "./checkout-limit";
import { CheckoutOrderSummary } from "./checkout-order-summary";
import { CheckoutPayment } from "./checkout-payment";

type CheckoutFormProps = {
  children: ReactNode;
  items: OrderLine[];
  subtotal: number;
  shippingFee: number;
};

export function CheckoutForm({
  children,
  items,
  subtotal,
  shippingFee,
}: CheckoutFormProps) {
  const router = useRouter();
  const { data: session, isPending: isSessionPending } = useSession();
  const { data: addresses } = useAddresses();
  // null until the customer picks one; until then their default is used
  const [chosenId, setChosenId] = useState<number | null>(null);
  const address = pickAddress(addresses, chosenId);
  const placeOrder = usePlaceOrder();
  const [isLeaving, startLeaving] = useTransition();
  const [chosenMethod, setChosenMethod] = useState("cod");
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const [isPaying, setIsPaying] = useState(false);

  // Stays true until the next page shows, so an order can't be sent twice
  const isPlacing = placeOrder.isPending || isLeaving || isPaying;

  // The server checks these too, but it's better to know before trying
  const { data: orders = [] } = useMyOrders(!!session);
  const pieces = items.reduce((sum, { quantity }) => sum + quantity, 0);
  const cod = openCod(orders);
  const overCodLimit =
    cod.orders >= MAX_OPEN_COD_ORDERS || cod.pieces + pieces > MAX_COD_PIECES;
  const payOnlineInstead = overCodLimit && onlinePaymentsOn;
  const paymentMethod =
    payOnlineInstead && chosenMethod === "cod" ? "gcash" : chosenMethod;

  let blockedBy: CheckoutLimitKind | null = null;
  if (paymentMethod === "cod") {
    if (overCodLimit) blockedBy = "cod";
  } else if (pieces > MAX_ONLINE_PIECES) blockedBy = "online";
  else if (unpaidOrders(orders) >= MAX_UNPAID_ORDERS) blockedBy = "unpaid";
  const limit = blockedBy ?? (payOnlineInstead ? "payOnline" : null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The contact form opened from here is a form of its own
    if (event.target !== event.currentTarget) return;
    if (isPlacing || blockedBy) return;

    if (!session && !isSessionPending) {
      router.push("/login");
      return;
    }

    setSubmitAttempted(true);

    const result = checkoutSchema.safeParse({
      addressId: address?.id,
      paymentMethod,
    });

    if (!result.success || !address) {
      drawerToast.add({
        title: address
          ? "Check your delivery address and payment method."
          : "Add a delivery address before placing your order.",
        type: "warning",
      });
      return;
    }

    if (!address.recipientName) {
      drawerToast.add({
        title: "Add the recipient's name to your delivery address.",
        type: "warning",
      });
      return;
    }

    try {
      const { orderId, checkoutUrl } = await placeOrder.mutateAsync({
        items,
        addressId: result.data.addressId,
        total: subtotal + shippingFee,
        paymentMethod: result.data.paymentMethod,
      });

      if (checkoutUrl) {
        setIsPaying(true);
        // Going back from PayMongo skips the checkout, where it would be easy
        // to order twice
        window.location.replace(checkoutUrl);
        return;
      }

      startLeaving(() => {
        router.replace(
          `/checkout/success?${new URLSearchParams({ order: orderId })}`,
        );
      });
    } catch (error) {
      drawerToast.add({ title: orderErrorMessage(error), type: "warning" });
      // Shows the current prices and stock
      router.refresh();
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <div className="flex min-w-0 flex-col gap-6">
        {children}
        <CheckoutAddress
          invalid={submitAttempted && !address?.recipientName}
          chosenId={chosenId}
          onChoose={setChosenId}
        />
      </div>

      {items.length > 0 && (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-6 rounded-xl border p-5"
        >
          <h2 className="text-lg font-bold">Order summary</h2>

          <CheckoutPayment
            value={paymentMethod}
            onMethodChange={setChosenMethod}
            invalid={submitAttempted && !paymentMethod}
            codDisabled={payOnlineInstead}
          />

          {limit && <CheckoutLimit kind={limit} cod={cod} />}

          <CheckoutOrderSummary
            subtotal={subtotal}
            shippingFee={shippingFee}
            isPlacing={isPlacing}
            blocked={blockedBy !== null}
            payOnline={paymentMethod !== "cod"}
          />
        </form>
      )}
    </div>
  );
}
