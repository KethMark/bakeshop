"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { IconChevronRight, IconMotorbike } from "@tabler/icons-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { useSession } from "@/lib/auth";
import { orderStatusInfo } from "@/lib/order-status";
import { peso } from "@/lib/products";
import {
  shopToday,
  useMyRiderDay,
  useRiderOrders,
  useRiderStatus,
  type RiderOrder,
} from "@/lib/rider";
import { cn } from "@/lib/utils";

import { DeliveredCard } from "./delivered-card";

function riderOrderHref(id: number) {
  return `/rider/orders/${id}`;
}

// The rider's home: the orders the shop gave them
export function RiderDeliveries() {
  const { data: session } = useSession();
  const { data: orders, isPending, isError } = useRiderOrders();
  const firstName = session?.user.name.split(" ")[0];

  return (
    <div className="grid gap-4 px-4 py-6 sm:px-6">
      <div>
        <p className="h-5 text-sm text-muted-foreground">
          {firstName && `Hi, ${firstName}`}
        </p>
        <h1 className="text-3xl font-semibold">My deliveries</h1>
        <p className="text-sm text-muted-foreground">
          Orders the shop gave you. New ones show up on their own.
        </p>
      </div>

      <Tabs defaultValue="todo" className="gap-4">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="todo" className="flex-1 sm:flex-none">
            To deliver{orders && ` (${orders.length})`}
          </TabsTrigger>
          <TabsTrigger value="done" className="flex-1 sm:flex-none">
            Done
          </TabsTrigger>
        </TabsList>

        <TabsContent value="todo" className="grid gap-4">
          {isPending ? (
            <div className="grid gap-3 md:grid-cols-2">
              <Skeleton className="h-44 rounded-xl" />
              <Skeleton className="h-44 rounded-xl" />
            </div>
          ) : isError ? (
            <p
              role="alert"
              className="rounded-xl border p-5 text-sm text-destructive"
            >
              Could not load your deliveries. Refresh the page to try again.
            </p>
          ) : orders.length === 0 ? (
            <p className="rounded-xl border p-5 text-sm text-muted-foreground">
              Nothing to deliver right now. Orders the shop gives you show up
              here.
            </p>
          ) : (
            <>
              <ul className="grid gap-3 md:grid-cols-2">
                {orders.map((order) => (
                  <DeliveryCard key={order.id} order={order} />
                ))}
              </ul>
              <p className="text-center text-sm text-muted-foreground">
                Delivered orders move to Done.
              </p>
            </>
          )}
        </TabsContent>

        <TabsContent value="done">
          <DoneDeliveries />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// What the rider delivered on a day. Read-only, so nothing can be tapped by
// mistake, with the cash to hand over to the shop.
function DoneDeliveries() {
  const [date, setDate] = useState(shopToday);
  const { data, isPending, isError } = useMyRiderDay(date);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          type="date"
          aria-label="Day"
          value={date}
          max={shopToday()}
          onChange={(event) => {
            if (event.target.value) setDate(event.target.value);
          }}
          className="w-auto rounded-md"
        />
        {data && data.delivered > 0 && (
          <p className="text-sm">
            {data.delivered} delivered ·{" "}
            <span className="font-semibold tabular-nums">
              {peso.format(data.collected)}
            </span>{" "}
            collected
          </p>
        )}
      </div>

      {isPending ? (
        <Skeleton className="h-36 rounded-xl" />
      ) : isError ? (
        <p
          role="alert"
          className="rounded-xl border p-5 text-sm text-destructive"
        >
          Could not load this day. Refresh the page to try again.
        </p>
      ) : data.deliveries.length === 0 ? (
        <p className="rounded-xl border p-5 text-sm text-muted-foreground">
          Nothing delivered this day.
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {data.deliveries.map((order) => (
            <DeliveredCard key={order.id} order={order} />
          ))}
        </ul>
      )}
    </div>
  );
}

function DeliveryCard({ order }: { order: RiderOrder }) {
  const router = useRouter();
  const updateStatus = useRiderStatus();
  const onTheWay = order.status === "Out for delivery";
  const { pill, icon: StatusIcon } = orderStatusInfo[order.status];

  async function startDelivery() {
    try {
      await toast.promise(
        updateStatus.mutateAsync({ id: order.id, status: "Out for delivery" }),
        {
          loading: { title: "Starting the delivery..." },
          success: {
            title: `On the way to ${order.recipientName ?? order.city}.`,
          },
          error: (error: unknown) => ({
            title: adminOrderErrorMessage(
              error,
              "Could not start the delivery. Please try again.",
            ),
          }),
        },
      );
      router.push(riderOrderHref(order.id));
    } catch {
      // The toast already shows what went wrong
    }
  }

  return (
    <li
      className={cn(
        "grid content-start gap-3 rounded-xl border p-4",
        onTheWay &&
          "border-sky-300 bg-sky-50/60 dark:border-sky-800 dark:bg-sky-950/30",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{order.recipientName ?? "Customer"}</p>
          <p className="text-sm text-muted-foreground">
            {order.street}, {order.barangay}, {order.city}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
            pill,
          )}
        >
          <StatusIcon className="size-3.5" aria-hidden="true" />
          {order.status}
        </span>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <p className="text-muted-foreground">
          {order.items
            .map(({ name, quantity }) => `${name} ×${quantity}`)
            .join(", ")}
        </p>
        <p className="font-semibold tabular-nums">
          Collect {peso.format(order.total)}
        </p>
      </div>

      {onTheWay ? (
        <Link
          href={riderOrderHref(order.id)}
          className={cn(buttonVariants({ size: "lg" }), "w-full")}
        >
          Continue delivery
          <IconChevronRight aria-hidden="true" />
        </Link>
      ) : (
        <div className="grid gap-1.5">
          <Button
            variant="outline"
            size="lg"
            className="w-full"
            disabled={updateStatus.isPending}
            onClick={startDelivery}
          >
            <IconMotorbike aria-hidden="true" />
            Start delivery
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Tap when you have the order in hand.
          </p>
        </div>
      )}
    </li>
  );
}
