"use client";

import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { drawerToast } from "@/components/ui/toast";
import {
  adminOrderErrorMessage,
  useUpdateOrderStatus,
} from "@/lib/admin-orders";
import {
  isFinal,
  nextStatuses,
  orderStatusInfo,
  orderStatusOptions,
} from "@/lib/order-status";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";

import type { Order, OrderStatus } from "./schema";

export function OrderStatusIcon({ status }: { status: OrderStatus }) {
  const { icon: Icon, iconClass } = orderStatusInfo[status];
  return <Icon className={cn(iconClass)} />;
}

// What the admin is asked before a change that can't be undone
function confirmation(order: Order, status: "Done" | "Cancelled") {
  const deliverTo = order.recipientName ?? order.customerName;

  return status === "Done"
    ? {
        title: `Mark ${order.orderId} as done?`,
        body: `Do this once the order has been delivered to ${deliverTo}. The customer can then review the items. You can't undo this.`,
        action: "Mark as done",
      }
    : {
        title: `Cancel ${order.orderId}?`,
        body: `The items go back in stock and ${order.customerName} sees the order as cancelled.${
          order.paymentMethod === "cod"
            ? ""
            : ` Their ${peso.format(order.total)} is refunded in full.`
        } You can't undo this.`,
        action: "Cancel order",
      };
}

export function OrderStatusCell({ order }: { order: Order }) {
  const updateStatus = useUpdateOrderStatus();
  const [confirming, setConfirming] = useState<"Done" | "Cancelled" | null>(
    null,
  );

  if (isFinal(order.status)) {
    return (
      <Badge variant="outline" className="px-1.5 text-muted-foreground">
        <OrderStatusIcon status={order.status} />
        {order.status}
      </Badge>
    );
  }

  async function changeTo(status: OrderStatus) {
    try {
      await drawerToast.promise(updateStatus.mutateAsync({ id: order.id, status }), {
        loading: { title: `Moving ${order.orderId} to ${status}...` },
        success: {
          title:
            status === "Cancelled"
              ? `${order.orderId} cancelled.`
              : `${order.orderId} is now ${status}.`,
        },
        error: (error: unknown) => ({
          title: adminOrderErrorMessage(
            error,
            "Could not update the order. Please try again.",
          ),
        }),
      });
      setConfirming(null);
    } catch {
      // The toast already shows what went wrong; keep the dialog open
    }
  }

  const choices = [order.status, ...nextStatuses(order.status)];
  const asked = confirming && confirmation(order, confirming);

  return (
    <>
      <Select
        items={orderStatusOptions}
        // Stays on the current status until the change goes through
        value={order.status}
        disabled={updateStatus.isPending}
        onValueChange={(value) => {
          const status = value as OrderStatus;
          if (status === order.status) return;
          if (status === "Done" || status === "Cancelled") {
            setConfirming(status);
          } else {
            void changeTo(status);
          }
        }}
      >
        <SelectTrigger
          aria-label={`Status of ${order.orderId}`}
          className="w-44 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
          size="sm"
        >
          <SelectValue>
            <span className="flex items-center gap-2">
              <OrderStatusIcon status={order.status} />
              {order.status}
            </span>
          </SelectValue>
        </SelectTrigger>

        <SelectContent align="end">
          <SelectGroup>
            {choices.map((status) => (
              <SelectItem key={status} value={status}>
                <OrderStatusIcon status={status} />
                {status === "Cancelled" ? "Cancel order" : status}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Dialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open && !updateStatus.isPending) setConfirming(null);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          {asked && (
            <>
              <DialogHeader>
                <DialogTitle>{asked.title}</DialogTitle>
                <DialogDescription>{asked.body}</DialogDescription>
              </DialogHeader>

              <DialogFooter>
                <DialogClose
                  render={
                    <Button
                      variant="outline"
                      disabled={updateStatus.isPending}
                    />
                  }
                >
                  Keep as {order.status}
                </DialogClose>
                <Button
                  variant={confirming === "Cancelled" ? "destructive" : "default"}
                  onClick={() => confirming && changeTo(confirming)}
                  disabled={updateStatus.isPending}
                >
                  {asked.action}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
