import Link from "next/link";
import { IconArrowUpRight, IconChevronRight } from "@tabler/icons-react";

import { ProductsLink } from "@/components/bakeshop/products-link";
import { OrderTracking } from "@/components/my-orders/order-tracking";
import { isAwaitingPayment, useMyOrders } from "@/lib/my-orders";
import { orderStatusInfo, type OrderStatus } from "@/lib/order-status";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";

// Chats show this many orders, then a link to the rest
const ORDERS_SHOWN = 5;

export type SugarOrder = {
  orderCode: string;
  status: OrderStatus;
  items: { name: string; quantity: number }[];
  total: number;
};

// The My Orders page scrolls to and highlights the order in the hash
export function myOrderHref(orderCode: string) {
  return `/orders#${encodeURIComponent(orderCode)}`;
}

// The customer's orders that Sugar looked up. The live order data (rider
// position, map) comes from the same query as the My Orders page.
export function OrdersCard({
  orders,
  totalOrders,
}: {
  orders: SugarOrder[];
  totalOrders: number;
}) {
  const live = useMyOrders(true);
  const shown = orders.slice(0, ORDERS_SHOWN);

  if (orders.length === 0) {
    return (
      <Link
        href="/orders"
        className="flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-sm font-medium transition-colors hover:bg-muted"
      >
        No orders here. Open My orders
        <IconArrowUpRight className="size-4" stroke={1.5} />
      </Link>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border">
      <ul className="divide-y">
        {shown.map((order) => {
          const status = orderStatusInfo[order.status];
          const StatusIcon = status.icon;
          const full = live.data?.find(
            (candidate) => candidate.orderId === order.orderCode,
          );
          const delivery = full?.delivery;

          return (
            <li key={order.orderCode} className="p-3">
              <Link
                href={myOrderHref(order.orderCode)}
                className="group flex items-start gap-3 rounded-md outline-none"
              >
                {/* Code, items and status stack so nothing is cut off on phones */}
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <span className="text-sm font-medium break-all group-hover:underline group-focus-visible:underline">
                    {order.orderCode}
                  </span>
                  <span className="line-clamp-2 text-xs text-muted-foreground">
                    {order.items
                      .map((item) => `${item.name} ×${item.quantity}`)
                      .join(", ")}{" "}
                    · {peso.format(order.total)}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      status.pill,
                    )}
                  >
                    <StatusIcon className="size-3.5" aria-hidden="true" />
                    {full && isAwaitingPayment(full)
                      ? "Waiting for payment"
                      : status.customerLabel}
                  </span>
                </span>
                <IconChevronRight
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  stroke={1.5}
                />
              </Link>
              {delivery?.riderNear && delivery.rider && (
                <p className="mt-2 rounded-lg bg-green-50 px-2.5 py-1.5 text-xs text-green-900 dark:bg-green-950/40 dark:text-green-200">
                  <span className="font-semibold">
                    {delivery.rider.firstName} is almost there.
                  </span>{" "}
                  {full?.paymentMethod === "cod"
                    ? `Get ${peso.format(order.total)} ready in cash.`
                    : "Please get ready to receive your order."}
                </p>
              )}
              {full && delivery && full.status === "Out for delivery" && (
                <OrderTracking order={full} delivery={delivery} />
              )}
            </li>
          );
        })}
      </ul>
      <Link
        href="/orders"
        className="flex items-center justify-center gap-1.5 border-t p-2.5 text-sm font-medium transition-colors hover:bg-muted"
      >
        {totalOrders > shown.length
          ? `See all ${totalOrders} orders on My orders`
          : "Open My orders"}
        <IconArrowUpRight className="size-4" stroke={1.5} />
      </Link>
    </div>
  );
}

// A link under a finished change, like "View ORD-… on My Orders". products:
// a shop link that scrolls to the products, like the site's own
export function ResultLink({
  href,
  products = false,
  children,
}: {
  href: string;
  products?: boolean;
  children: React.ReactNode;
}) {
  const LinkTo = products ? ProductsLink : Link;
  return (
    <LinkTo
      href={href}
      className="flex items-center justify-center gap-1.5 rounded-xl border p-2.5 text-sm font-medium transition-colors hover:bg-muted"
    >
      {children}
      <IconArrowUpRight className="size-4" stroke={1.5} />
    </LinkTo>
  );
}
