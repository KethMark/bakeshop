"use client";

import React from "react";
import { IconDots, IconTrash } from "@tabler/icons-react";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { API_ORIGIN } from "@/lib/api-urls";
import type { Product } from "@/lib/products";
import { toast } from "../ui/toast";

export function DeleteProduct({ id, name }: Pick<Product, "id" | "name">) {
  const [open, setOpen] = React.useState(false);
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
    await toast.promise(mutation.mutateAsync(id), {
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
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-full bg-background shadow-sm hover:bg-background"
              aria-label={`Options for ${name}`}
            >
              <IconDots />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuItem variant="destructive" onClick={() => setOpen(true)}>
            <IconTrash stroke={1.5} />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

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
    </>
  );
}
