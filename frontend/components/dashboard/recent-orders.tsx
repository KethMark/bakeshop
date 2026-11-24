import Link from "next/link";
import {
  IconArrowUpRight,
  IconCircleCheck,
  IconLoader,
} from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const orders = [
  {
    id: "ORD001",
    name: "Maria Santos",
    product: "Strawberry Dream",
    status: "In process",
    amount: "$250.00",
  },
  {
    id: "ORD002",
    name: "John Reyes",
    product: "Vanilla Bean Cupcake",
    status: "Done",
    amount: "$85.00",
  },
  {
    id: "ORD003",
    name: "Anna Cruz",
    product: "Chocolate Ganache",
    status: "Done",
    amount: "$120.00",
  },
  {
    id: "ORD004",
    name: "Mark Lim",
    product: "Berry Celebration",
    status: "In process",
    amount: "$145.00",
  },
  {
    id: "ORD005",
    name: "Sofia Tan",
    product: "Strawberry Dream",
    status: "Done",
    amount: "$60.00",
  },
];

export function RecentOrders() {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between gap-4 p-4">
        <div className="flex flex-col">
          <h3 className="font-semibold">Recent Orders</h3>
          <p className="text-xs text-muted-foreground">
            Your latest customer orders
          </p>
        </div>

        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1 text-sm font-medium"
        >
          View all
          <IconArrowUpRight className="size-4" />
        </Link>
      </div>

      <div className="overflow-x-auto border-t">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Order ID</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="pr-4 text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell className="pl-4 font-medium">{order.id}</TableCell>
                <TableCell>
                  <div className="flex flex-col">
                    <span>{order.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {order.product}
                    </span>
                  </div>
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
                  {order.amount}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
