"use client";

import { IconCircleCheck, IconLoader } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminOrders } from "@/lib/admin-orders";
import { peso } from "@/lib/products";
import { timeAgo } from "@/lib/reviews";
import { DashboardTableCard, TableStateRows } from "./dashboard-table-card";

const RECENT_ORDERS = 5;

export function RecentOrders() {
  // Same data as the Orders page (newest first), so "Mark as done" there
  // updates this list too
  const { data, isPending, isError } = useAdminOrders();
  const orders = data?.slice(0, RECENT_ORDERS) ?? [];

  return (
    <DashboardTableCard
      title="Recent Orders"
      description="Your latest customer orders"
      href="/admin/orders"
      linkLabel="View all"
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Order</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="pr-4 text-right">Amount</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.length === 0 ? (
            <TableStateRows
              columns={3}
              isPending={isPending}
              message={
                isError
                  ? "Couldn't load orders. Refresh to try again."
                  : "No orders yet."
              }
            />
          ) : (
            orders.map((order) => {
              const [first, ...rest] = order.items;
              const products = `${first?.name ?? ""}${rest.length > 0 ? ` + ${rest.length} more` : ""}`;

              return (
                <TableRow key={order.id}>
                  {/* Takes the leftover width and truncates, so the table
                      never scrolls sideways */}
                  <TableCell className="w-full max-w-0 pl-4">
                    <p className="truncate font-medium">{order.customerName}</p>
                    {/* Products first, so on narrow cards the long order ID
                        is what gets cut off */}
                    <p
                      title={`${products} · ${order.orderId}`}
                      className="truncate text-xs text-muted-foreground"
                    >
                      {products} · {order.orderId}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className="px-1.5 text-muted-foreground"
                    >
                      {order.status === "Done" ? (
                        <IconCircleCheck className="fill-green-500 dark:fill-green-400" />
                      ) : (
                        <IconLoader />
                      )}
                      {order.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <p className="tabular-nums">{peso.format(order.total)}</p>
                    <time
                      dateTime={order.createdAt}
                      className="text-xs text-muted-foreground"
                    >
                      {timeAgo(order.createdAt)}
                    </time>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </DashboardTableCard>
  );
}