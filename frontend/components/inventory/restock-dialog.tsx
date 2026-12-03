"use client";

import React from "react";
import { IconPlus } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { API_ORIGIN } from "@/lib/api-urls";
import { toast } from "../ui/toast";
import {
  restockFormSchema,
  type ProductFormRestock,
} from "@/lib/product-schema";
import { Product } from "@/lib/products";

export function RestockDialog({ name, id }: { name: string; id: number }) {
  const [open, setOpen] = React.useState(false);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async ({
      quantity,
    }: ProductFormRestock): Promise<Pick<Product, "id" | "stock">> => {
      const { data } = await axios.post<Pick<Product, "id" | "stock">>(
        `${API_ORIGIN}/api/v1/products/${id}/restock`,
        { quantity: Number(quantity) },
        { withCredentials: true },
      );
      return data;
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["admin", "products"],
      });
    },
  });

  const form = useForm({
    defaultValues: { quantity: "" },
    validators: { onSubmit: restockFormSchema },
    onSubmit: async ({ value, formApi }) => {
      if (mutation.isPending) return;

      await toast.promise(
        mutation.mutateAsync({ ...value, quantity: value.quantity }),
        {
          loading: "Saving stock...",
          success: `Added ${value.quantity} to stock.`,
          error: (error: unknown) =>
            (axios.isAxiosError<{ message?: string }>(error) &&
              error.response?.data?.message) ||
            "Couldn't confirm the restock. Check the stock before trying again.",
        },
      );

      formApi.reset();
      setOpen(false);
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) form.reset();
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Restock ${name}`}
            className="rounded-full bg-background shadow-sm hover:bg-background"
          >
            <IconPlus stroke={1.5} />
          </Button>
        }
      />

      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Restock {name}</DialogTitle>
          <DialogDescription>
            Enter how many units you&apos;re adding to your current stock.
          </DialogDescription>
        </DialogHeader>

        <form
          noValidate
          className="flex items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
        >
          <form.Field name="quantity">
            {(field) => {
              const isInvalid =
                field.state.meta.isTouched && !field.state.meta.isValid;

              return (
                <Field data-invalid={isInvalid} className="flex-1 gap-2">
                  <Input
                    id={`${field.name}-${id}`}
                    name={field.name}
                    inputMode="numeric"
                    min={1}
                    max={1000}
                    step={1}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    aria-label="Quantity to add"
                    aria-invalid={isInvalid}
                    placeholder="Quantity"
                    className="rounded-md"
                  />
                  {isInvalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>

          <Button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-md"
          >
            Add stock
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
