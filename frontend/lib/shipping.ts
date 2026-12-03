// Keep in sync with backend/src/services/order.service.ts, which charges the fee.
export const shippingTiers = [
  { minimum: 5000, fee: 150 },
  { minimum: 3000, fee: 100 },
  { minimum: 0, fee: 50 },
];

export function calculateShippingFee(subtotal: number): number {
  return shippingTiers.find(({ minimum }) => subtotal >= minimum)?.fee ?? 50;
}
