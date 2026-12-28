"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IconAlertCircle,
  IconChevronRight,
  IconMotorbike,
} from "@tabler/icons-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { useSession } from "@/lib/auth";
import { MAX_TRIP_STOPS } from "@/lib/delivery-map";
import { peso } from "@/lib/products";
import {
  collectText,
  shopToday,
  useMyRiderDay,
  useRiderOrders,
  useStartTrip,
  type RiderOrder,
} from "@/lib/rider";
import { cn } from "@/lib/utils";

import { DeliveredCard } from "./delivered-card";

// The rider's home: the orders the shop gave them
export function RiderDeliveries() {
  const { data: session } = useSession();
  const { data, isPending, isError } = useRiderOrders();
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
            To deliver{data && ` (${data.orders.length})`}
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
            <Alert variant="destructive">
              <IconAlertCircle aria-hidden="true" />
              <AlertTitle>Could not load your deliveries</AlertTitle>
              <AlertDescription>
                Refresh the page to try again.
              </AlertDescription>
            </Alert>
          ) : data.orders.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconMotorbike aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>Nothing to deliver right now</EmptyTitle>
                <EmptyDescription>
                  Orders the shop gives you show up here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ToDeliver orders={data.orders} />
          )}
        </TabsContent>

        <TabsContent value="done">
          <DoneDeliveries />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// The trip on the way, then the waiting orders by barangay. The rider ticks
// the ones they have in hand, or starts a whole barangay at once.
function ToDeliver({ orders }: { orders: RiderOrder[] }) {
  const router = useRouter();
  const startTrip = useStartTrip();
  const [picked, setPicked] = useState<number[]>([]);
  const onTheWay = orders.filter(({ status }) => status === "Out for delivery");
  const groups = Object.entries(
    Object.groupBy(
      orders.filter(({ status }) => status !== "Out for delivery"),
      ({ barangay, city }) => `${barangay}, ${city}`,
    ),
  );
  // Orders that left the list (given to another rider) can't be started
  const ids = picked.filter((id) => orders.some((order) => order.id === id));

  async function start(ids: number[]) {
    try {
      await toast.promise(startTrip.mutateAsync(ids), {
        loading: { title: "Starting the trip..." },
        success: {
          title: `On the way with ${ids.length} order${ids.length === 1 ? "" : "s"}.`,
        },
        error: (error: unknown) => ({
          title: adminOrderErrorMessage(
            error,
            "Could not start the trip. Please try again.",
          ),
        }),
      });
      router.push("/rider/trip");
    } catch {
      // The toast already shows what went wrong
    }
  }

  return (
    <>
      {onTheWay.length > 0 && (
        <div className="grid gap-3 rounded-xl border border-sky-300 bg-sky-50/60 p-4 dark:border-sky-800 dark:bg-sky-950/30">
          <div>
            <p className="font-semibold">
              On the way · {onTheWay.length} order
              {onTheWay.length === 1 ? "" : "s"}
            </p>
            <p className="text-sm text-muted-foreground">
              {onTheWay
                .map(
                  ({ recipientName, barangay }) =>
                    `${recipientName ?? "Customer"} (${barangay})`,
                )
                .join(", ")}
            </p>
          </div>
          <Link
            href="/rider/trip"
            className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-fit")}
          >
            Continue trip
            <IconChevronRight data-icon="inline-end" aria-hidden="true" />
          </Link>
        </div>
      )}

      {groups.map(([place, group = []]) => (
        <section key={place} className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-semibold">
              {place}{" "}
              <span className="font-normal text-muted-foreground">
                · {group.length} order{group.length === 1 ? "" : "s"}
              </span>
            </h2>
            <Button
              variant="outline"
              disabled={startTrip.isPending}
              onClick={() =>
                start(group.slice(0, MAX_TRIP_STOPS).map(({ id }) => id))
              }
            >
              <IconMotorbike data-icon="inline-start" aria-hidden="true" />
              {group.length > MAX_TRIP_STOPS
                ? `Start ${MAX_TRIP_STOPS}`
                : "Start trip"}
            </Button>
          </div>
          <ul className="grid gap-3 md:grid-cols-2">
            {group.map((order) => {
              const checked = ids.includes(order.id);
              return (
                <DeliveryCard
                  key={order.id}
                  order={order}
                  checked={checked}
                  disabled={!checked && ids.length >= MAX_TRIP_STOPS}
                  onCheckedChange={(on) =>
                    setPicked(
                      on
                        ? [...ids, order.id]
                        : ids.filter((id) => id !== order.id),
                    )
                  }
                />
              );
            })}
          </ul>
        </section>
      ))}

      {ids.length > 0 ? (
        // Stays at the bottom of the screen while picking
        <div className="sticky bottom-0 -mx-4 grid gap-1.5 border-t bg-background p-4 sm:-mx-6 sm:px-6 md:static md:m-0 md:justify-items-end md:border-0 md:p-0">
          <Button
            size="lg"
            className="w-full md:w-fit"
            disabled={startTrip.isPending}
            onClick={() => start(ids)}
          >
            <IconMotorbike data-icon="inline-start" aria-hidden="true" />
            Start trip with {ids.length} order{ids.length === 1 ? "" : "s"}
          </Button>
          {ids.length >= MAX_TRIP_STOPS && (
            <p className="text-center text-xs text-muted-foreground">
              A trip takes up to {MAX_TRIP_STOPS} orders.
            </p>
          )}
        </div>
      ) : (
        groups.length > 0 && (
          <p className="text-center text-sm text-muted-foreground">
            Tick the orders you have in hand, or start a whole barangay.
            Delivered orders move to Done.
          </p>
        )
      )}
    </>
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
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load this day</AlertTitle>
          <AlertDescription>Refresh the page to try again.</AlertDescription>
        </Alert>
      ) : data.deliveries.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconMotorbike aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Nothing delivered this day</EmptyTitle>
          </EmptyHeader>
        </Empty>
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

// A waiting order, ticked to go on the trip
function DeliveryCard({
  order,
  checked,
  disabled,
  onCheckedChange,
}: {
  order: RiderOrder;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <li>
      <label
        className={cn(
          "flex h-full items-start gap-3 rounded-xl border p-4",
          checked && "border-primary bg-primary/5",
          disabled && "opacity-60",
        )}
      >
        <Checkbox
          checked={checked}
          disabled={disabled}
          onCheckedChange={(on) => onCheckedChange(on === true)}
          className="mt-1"
        />
        <span className="grid min-w-0 flex-1 gap-2">
          <span>
            <span className="block font-semibold">
              {order.recipientName ?? "Customer"}
            </span>
            <span className="block text-sm text-muted-foreground">
              {order.street}, {order.barangay}
              {order.latitude === null && " · no map pin"}
            </span>
          </span>
          <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
            <span className="text-muted-foreground">
              {order.items
                .map(({ name, quantity }) => `${name} ×${quantity}`)
                .join(", ")}
            </span>
            <span className="font-semibold tabular-nums">
              {collectText(order)}
            </span>
          </span>
        </span>
      </label>
    </li>
  );
}
