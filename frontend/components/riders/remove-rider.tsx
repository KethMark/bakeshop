"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!removeRider.isPending) setOpen(nextOpen);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {rider.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            They go back to a regular customer account.
            {rider.assigned > 0 &&
              ` Their ${rider.assigned} undelivered order${rider.assigned === 1 ? "" : "s"} will need another rider.`}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={removeRider.isPending}>
            Keep rider
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={removeRider.isPending}
            onClick={handleRemove}
          >
            Remove rider
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
