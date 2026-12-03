import { Suspense } from "react";

import { OrderSuccess } from "@/components/checkout/order-success";

export default function OrderSuccessPage() {
  return (
    <Suspense>
      <OrderSuccess />
    </Suspense>
  );
}
