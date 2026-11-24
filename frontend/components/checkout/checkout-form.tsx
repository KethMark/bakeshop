"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";

import {
  addressSchema,
  checkoutSchema,
  type DeliveryAddress,
} from "@/lib/checkout-schema";
import { CheckoutAddress } from "./checkout-address";
import { CheckoutPayment } from "./checkout-payment";

type CheckoutFormProps = {
  children: ReactNode;
  orderSummary: ReactNode;
  initialAddress?: DeliveryAddress | null;
};

export function CheckoutForm({
  children,
  orderSummary,
  initialAddress = null,
}: CheckoutFormProps) {
  const [address, setAddress] = useState<DeliveryAddress | null>(() => {
    const saved = addressSchema.safeParse(initialAddress);
    return saved.success ? saved.data : null;
  });

  const [paymentMethod, setPaymentMethod] = useState("");
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const result = checkoutSchema.safeParse({
    deliveryAddress: address,
    paymentMethod,
  });

  const errors = result.success
    ? undefined
    : z.flattenError(result.error).fieldErrors;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitAttempted(true);

    if (!result.success) return;

    // Connect your order action here using result.data.
  }

  return (
    <div className="flex flex-col gap-4">
      <CheckoutAddress
        address={address}
        onSave={setAddress}
        invalid={submitAttempted && Boolean(errors?.deliveryAddress)}
      />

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
            invalid={submitAttempted && Boolean(errors?.paymentMethod)}
          />

          {orderSummary}
        </form>
      )}
    </div>
  );
}