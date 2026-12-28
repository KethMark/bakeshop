"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { drawerToast } from "@/components/ui/toast";
import { adminOrderErrorMessage, useAssignRider } from "@/lib/admin-orders";
import { useAdminRiders } from "@/lib/admin-riders";
import { isStale, useNow } from "@/lib/delivery-map";
import { isFinal } from "@/lib/order-status";
import { cn } from "@/lib/utils";

import type { Order } from "./schema";

// Picks who delivers an order, or several ticked in the table at once.
// Done and Cancelled orders keep their rider.
export function OrderRiderCell({
  orders,
  onAssigned,
}: {
  orders: Order[];
  onAssigned?: () => void;
}) {
  const { data: riders = [] } = useAdminRiders();
  const assignRider = useAssignRider();
  const now = useNow();
  // The rider they all share, if they do
  const rider = orders.every(({ rider }) => rider?.id === orders[0]?.rider?.id)
    ? orders[0]?.rider
    : null;
  const what =
    orders.length === 1 ? orders[0].orderId : `${orders.length} orders`;

  if (orders.length === 1 && isFinal(orders[0].status)) {
    return (
      <span className="text-sm text-muted-foreground">
        {rider?.name ?? "No rider"}
      </span>
    );
  }

  async function assign(riderId: string | null) {
    const name = riders.find(({ id }) => id === riderId)?.name;

    try {
      await drawerToast.promise(
        assignRider.mutateAsync({ ids: orders.map(({ id }) => id), riderId }),
        {
          loading: { title: `Updating the rider of ${what}...` },
          success: {
            title: name
              ? `${name} will deliver ${what}.`
              : `${what} ${orders.length === 1 ? "has" : "have"} no rider now.`,
          },
          error: (error: unknown) => ({
            title: adminOrderErrorMessage(
              error,
              "Could not change the rider. Please try again.",
            ),
          }),
        },
      );
      onAssigned?.();
    } catch {
      // The toast already shows what went wrong
    }
  }

  return (
    <Select
      // Stays on the current rider until the change goes through
      value={rider?.id ?? null}
      disabled={assignRider.isPending}
      onValueChange={(value) => {
        if (value !== (rider?.id ?? null)) void assign(value);
      }}
    >
      <SelectTrigger
        aria-label={`Rider of ${what}`}
        className={cn(
          "w-44 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate",
          !rider && "border-primary/60",
        )}
        size="sm"
      >
        <SelectValue>
          {rider ? (
            <span className="flex items-center gap-2">
              {rider.location && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    isStale(rider.location, now)
                      ? "bg-destructive"
                      : "bg-green-500",
                  )}
                />
              )}
              {rider.name}
            </span>
          ) : (
            "Choose rider"
          )}
        </SelectValue>
      </SelectTrigger>

      <SelectContent align="end">
        <SelectGroup>
          {riders.map(({ id, name, assigned, status }) => (
            // Only verified riders with a valid license can take orders
            <SelectItem key={id} value={id} disabled={status !== "Verified"}>
              <span className="flex w-full items-center justify-between gap-4">
                {name}
                <span
                  className={cn(
                    "text-xs",
                    status !== "Verified" || assigned
                      ? "text-muted-foreground"
                      : "text-green-700",
                  )}
                >
                  {status !== "Verified"
                    ? status
                    : assigned
                      ? `${assigned} order${assigned === 1 ? "" : "s"}`
                      : "Free"}
                </span>
              </span>
            </SelectItem>
          ))}
          {riders.length === 0 && (
            <p className="px-2 py-1.5 text-xs text-muted-foreground">
              Add riders on the Riders page first.
            </p>
          )}
        </SelectGroup>
        {rider && (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectItem value={null}>No rider</SelectItem>
            </SelectGroup>
          </>
        )}
      </SelectContent>
    </Select>
  );
}
