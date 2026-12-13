"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { drawerToast } from "@/components/ui/toast";
import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { useRemoveRider } from "@/lib/admin-riders";

import type { Rider } from "./schema";

type RemoveRiderDialogProps = {
  rider: Rider;
  open: boolean;
  setOpen: (open: boolean) => void;
};

export function RemoveRiderDialog({
  rider,
  open,
  setOpen,
}: RemoveRiderDialogProps) {
  const removeRider = useRemoveRider();

  async function handleRemove() {
    try {
      await drawerToast.promise(removeRider.mutateAsync(rider.id), {
        loading: { title: `Removing ${rider.name}...` },
        success: { title: `${rider.name} is no longer a rider.` },
        error: (error: unknown) => ({
          title: adminOrderErrorMessage(
            error,
            "Could not remove the rider. Please try again.",
          ),
        }),
      });
    } catch {
      // The toast already shows what went wrong
    }

    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!removeRider.isPending) setOpen(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Remove {rider.name}?</DialogTitle>
          <DialogDescription>
            They go back to a regular customer account.
            {rider.assigned > 0 &&
              ` Their ${rider.assigned} undelivered order${rider.assigned === 1 ? "" : "s"} will need another rider.`}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            variant="outline"
            disabled={removeRider.isPending}
            onClick={() => setOpen(false)}
          >
            Keep rider
          </Button>
          <Button
            variant="destructive"
            disabled={removeRider.isPending}
            onClick={handleRemove}
          >
            Remove rider
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
