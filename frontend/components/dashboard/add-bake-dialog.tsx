"use client";

import React from "react";
import { useForm } from "@tanstack/react-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { drawerToast } from "@/components/ui/toast";
import type { BakePlanItem } from "@/lib/bake-plan";
import { inventoryErrorMessage, useRestockProducts } from "@/lib/inventory";

// The API adds up to this many units at a time; 0 skips the product
const bakeSchema = z.object({
  items: z.array(
    z.object({
      productId: z.number(),
      quantity: z
        .string()
        .regex(/^\d+$/, "Enter a whole number.")
        .refine((value) => Number(value) <= 1000, "Enter 1000 or less."),
    }),
  ),
});

function total(items: { quantity: string }[]) {
  return items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
}

// "Baked these? Add N to stock": adds the plan's bake numbers to stock, after
// they're checked and changed to what was really baked
export function AddBakeDialog({ items }: { items: BakePlanItem[] }) {
  const [open, setOpen] = React.useState(false);
  const toBake = items.filter((item) => item.bake > 0);
  const planned = toBake.reduce((sum, item) => sum + item.bake, 0);

  if (planned === 0) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        Baked these? Add {planned} to stock
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add today&apos;s bake to stock</DialogTitle>
          <DialogDescription>
            Change a number if you baked a different amount.
          </DialogDescription>
        </DialogHeader>

        {/* Mounts when the dialog opens, so it starts from the latest plan */}
        <AddBakeForm items={toBake} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddBakeForm({
  items,
  onDone,
}: {
  items: BakePlanItem[];
  onDone: () => void;
}) {
  const restock = useRestockProducts();

  const form = useForm({
    defaultValues: {
      items: items.map((item) => ({
        productId: item.productId,
        quantity: String(item.bake),
      })),
    },
    validators: { onSubmit: bakeSchema },
    onSubmit: async ({ value }) => {
      if (restock.isPending) return;
      const added = value.items
        .map((item) => ({
          id: item.productId,
          quantity: Number(item.quantity),
        }))
        .filter((item) => item.quantity > 0);
      if (added.length === 0) return onDone();

      try {
        await drawerToast.promise(restock.mutateAsync(added), {
          loading: "Saving stock...",
          success: `Added ${total(value.items)} to stock.`,
          error: (error: unknown) =>
            inventoryErrorMessage(
              error,
              "Couldn't add everything. Check the stock before trying again.",
            ),
        });
      } catch {
        // The toast already shows the error
        return;
      }

      onDone();
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <FieldGroup className="gap-3">
        {items.map((item, index) => (
          <form.Field key={item.productId} name={`items[${index}].quantity`}>
            {(field) => {
              const isInvalid =
                field.state.meta.isTouched && !field.state.meta.isValid;
              const inputId = `bake-${item.productId}`;

              return (
                <Field
                  orientation="horizontal"
                  data-invalid={isInvalid}
                  className="items-center justify-between gap-3"
                >
                  <FieldContent>
                    <FieldLabel htmlFor={inputId}>{item.name}</FieldLabel>
                    {isInvalid ? (
                      <FieldError errors={field.state.meta.errors} />
                    ) : (
                      <FieldDescription className="text-xs">
                        {item.stock} in stock now
                      </FieldDescription>
                    )}
                  </FieldContent>
                  <Input
                    id={inputId}
                    name={field.name}
                    inputMode="numeric"
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    aria-invalid={isInvalid}
                    className="w-20 rounded-md text-right"
                  />
                </Field>
              );
            }}
          </form.Field>
        ))}
      </FieldGroup>

      <DialogFooter>
        <DialogClose
          render={<Button variant="outline" className="rounded-md" />}
        >
          Cancel
        </DialogClose>
        <form.Subscribe selector={(state) => total(state.values.items)}>
          {(sum) => (
            <Button
              type="submit"
              disabled={restock.isPending || sum === 0}
              className="rounded-md"
            >
              Add {sum} to stock
            </Button>
          )}
        </form.Subscribe>
      </DialogFooter>
    </form>
  );
}
