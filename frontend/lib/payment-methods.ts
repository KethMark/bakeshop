// GCash and card need a payment provider before they can be turned on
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
    description: "Not available yet.",
    disabled: true,
  },
  {
    value: "card",
    label: "Debit or credit card",
    description: "Not available yet.",
    disabled: true,
  },
];
