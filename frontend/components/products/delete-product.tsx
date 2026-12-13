"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { API_ORIGIN } from "@/lib/api-urls";
import type { Product } from "@/lib/products";
import { drawerToast } from "../ui/toast";

type DeleteProductDialogProps = Pick<Product, "id" | "name"> & {
  open: boolean;
  setOpen: (open: boolean) => void;
};

export function DeleteProductDialog({
  id,
  name,
  open,
  setOpen,
}: DeleteProductDialogProps) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async (productId: Product["id"]): Promise<void> => {
      await axios.delete(`${API_ORIGIN}/api/v1/products/${productId}`, {
        withCredentials: true,
      });
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["admin", "products"],
      });
    },
  });

  async function handleDelete() {
    try {
      await drawerToast.promise(mutation.mutateAsync(id), {
        loading: "Deleting product...",
        success: `${name} was deleted.`,
        error: (error: unknown) =>
          (axios.isAxiosError<{ message?: string }>(error) &&
            error.response?.data?.message) ||
          "Couldn't confirm the delete. Check the product list before trying again.",
      });
    } catch {
      // The toast already shows the error
    }

    setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!mutation.isPending) setOpen(nextOpen);
      }}
    >
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            This permanently deletes the product. You can&apos;t undo this.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button
            variant="outline"
            className="rounded-md"
            disabled={mutation.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            className="rounded-md"
            disabled={mutation.isPending}
            onClick={handleDelete}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
