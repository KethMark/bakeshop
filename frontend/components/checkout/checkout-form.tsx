"use client";

import {
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

import { toast } from "@/components/ui/toast";
import { useSession } from "@/lib/auth";
import { checkoutSchema } from "@/lib/checkout-schema";
import {
  orderErrorMessage,
  usePlaceOrder,
  type OrderLine,
} from "@/lib/orders";
import { CheckoutAddress, useAddress } from "./checkout-address";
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
  const { data: address } = useAddress();
  const placeOrder = usePlaceOrder();
  const [isLeaving, startLeaving] = useTransition();
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Stays true until the success page shows, so an order can't be sent twice
  const isPlacing = placeOrder.isPending || isLeaving;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPlacing) return;

    if (!session && !isSessionPending) {
      router.push("/login");
      return;
    }

    setSubmitAttempted(true);

    const result = checkoutSchema.safeParse({
      deliveryAddress: address,
      paymentMethod,
    });

    if (!result.success) {
      toast.add({
        title: address
          ? "Check your delivery address and payment method."
          : "Add a delivery address before placing your order.",
        type: "warning",
      });
      return;
    }

    try {
      const { orderId } = await placeOrder.mutateAsync({
        items,
        paymentMethod: result.data.paymentMethod,
      });

      startLeaving(() => {
        router.replace(
          `/checkout/success?${new URLSearchParams({ order: orderId })}`,
        );
      });
    } catch (error) {
      toast.add({ title: orderErrorMessage(error), type: "warning" });
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <div className="flex min-w-0 flex-col gap-6">
        {children}
        <CheckoutAddress invalid={submitAttempted && !address} />
      </div>

      {items.length > 0 && (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-6 rounded-xl border p-5"
        >
          <h2 className="text-lg font-bold">Order Summary</h2>

          <CheckoutPayment
            value={paymentMethod}
            onMethodChange={setPaymentMethod}
            invalid={submitAttempted && !paymentMethod}
          />

          <CheckoutOrderSummary
            subtotal={subtotal}
            shippingFee={shippingFee}
            isPlacing={isPlacing}
          />
        </form>
      )}
    </div>
  );
}
