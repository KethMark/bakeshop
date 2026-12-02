"use client";

import { useState, type FormEvent, type ReactNode } from "react";

import { checkoutSchema } from "@/lib/checkout-schema";
import { CheckoutAddress, useAddress } from "./checkout-address";
import { CheckoutPayment } from "./checkout-payment";

type CheckoutFormProps = {
  children: ReactNode;
  orderSummary: ReactNode;
};

export function CheckoutForm({ children, orderSummary }: CheckoutFormProps) {
  const { data: address } = useAddress();
  const [paymentMethod, setPaymentMethod] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);

    const result = checkoutSchema.safeParse({
      deliveryAddress: address,
      paymentMethod,
    });

    if (!result.success) return;

    // Connect your order action here using result.data.
  }

  return (
    <div className="flex flex-col gap-4">
      <CheckoutAddress invalid={submitAttempted && !address} />

      {children}

      {orderSummary && (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="flex flex-col gap-4"
        >
          <CheckoutPayment
            value={paymentMethod}
            onMethodChange={setPaymentMethod}
            invalid={submitAttempted && !paymentMethod}
          />

          {orderSummary}
        </form>
      )}
    </div>
  );
}