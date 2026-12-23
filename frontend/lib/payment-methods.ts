// GCash and card are paid on PayMongo's page. Turn them on together with the
// backend's PAYMONGO_SECRET_KEY.
export const onlinePaymentsOn =
  process.env.NEXT_PUBLIC_ONLINE_PAYMENTS === "true";

export const paymentMethods = [
  {
    value: "cod",
    label: "Cash on delivery",
    description: "Pay cash when your order arrives.",
    disabled: false,
  },
  {
    value: "gcash",
    label: "GCash",
    description: onlinePaymentsOn
      ? "Pay with your GCash app on the next page."
      : "Not available yet.",
    disabled: !onlinePaymentsOn,
  },
  {
    value: "card",
    label: "Debit or credit card",
    description: onlinePaymentsOn
      ? "Visa or Mastercard, on a secure page."
      : "Not available yet.",
    disabled: !onlinePaymentsOn,
  },
];
