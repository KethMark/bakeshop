"use client";

import { useState } from "react";
import { IconCircleCheck, IconLoader } from "@tabler/icons-react";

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
import { toast } from "@/components/ui/toast";
import { adminOrderErrorMessage, useMarkOrderDone } from "@/lib/admin-orders";

import type { Order, OrderStatus } from "./schema";

const statuses = [
  { label: "In process", value: "In process" },
  { label: "Done", value: "Done" },
];

export function OrderStatusCell({ order }: { order: Order }) {
  const markDone = useMarkOrderDone();
  const [confirming, setConfirming] = useState(false);

  if (order.status === "Done") {
    return (
      <Badge variant="outline" className="px-1.5 text-muted-foreground">
        <IconCircleCheck className="fill-green-500 dark:fill-green-400" />
        Done
      </Badge>
    );
  }

  async function handleConfirm() {
    try {
      await toast.promise(markDone.mutateAsync(order.id), {
        loading: { title: `Marking ${order.orderId} as done...` },
        success: { title: `${order.orderId} marked as done.` },
        error: (error: unknown) => ({
          title: adminOrderErrorMessage(
            error,
            "Could not update the order. Please try again.",
          ),
        }),
      });
      setConfirming(false);
    } catch {
      // The toast already shows what went wrong; keep the dialog open
    }
  }

  return (
    <>
      <Select
        items={statuses}
        // Stays "In process" until the admin confirms
        value={order.status as OrderStatus}
        onValueChange={(value) => {
          if (value === "Done") setConfirming(true);
        }}
      >
        <SelectTrigger
          aria-label={`Status of ${order.orderId}`}
          className="w-38 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
          size="sm"
        >
          <SelectValue>
            <span className="flex items-center gap-2">
              <IconLoader />
              In process
            </span>
          </SelectValue>
        </SelectTrigger>

        <SelectContent align="end">
          <SelectGroup>
            <SelectItem value="In process">
              <IconLoader />
              In process
            </SelectItem>
            <SelectItem value="Done">
              <IconCircleCheck />
              Done
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      <Dialog
        open={confirming}
        onOpenChange={(open) => {
          if (!markDone.isPending) setConfirming(open);
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Mark {order.orderId} as done?</DialogTitle>
            <DialogDescription>
              Do this once the order has been delivered to{" "}
              {order.recipientName ?? order.customerName}. The customer can
              then review the items. You can&apos;t undo this.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <DialogClose
              render={<Button variant="outline" disabled={markDone.isPending} />}
            >
              Cancel
            </DialogClose>
            <Button onClick={handleConfirm} disabled={markDone.isPending}>
              Mark as done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}