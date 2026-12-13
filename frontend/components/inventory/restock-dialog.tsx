"use client";

import React from "react";
import { IconPlus, IconSparkles } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { drawerToast } from "@/components/ui/toast";
import {
  inventoryErrorMessage,
  useRestockProduct,
  useUpdateParStock,
} from "@/lib/inventory";
import { parStockFormSchema, restockFormSchema } from "@/lib/product-schema";
import type { Product } from "@/lib/products";
import { stockLevel } from "@/lib/stock-status";

// The API adds up to this many units at a time
const MAX_RESTOCK = 1000;

type RestockProduct = Pick<
  Product,
  "id" | "name" | "stock" | "parStock" | "soldThisWeek"
>;

export function RestockDialog({ product }: { product: RestockProduct }) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Restock ${product.name}`}
            className="rounded-full bg-background shadow-sm hover:bg-background"
          >
            <IconPlus stroke={1.5} />
          </Button>
        }
      />

      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Restock {product.name}</DialogTitle>
          <DialogDescription>
            {product.stock} in stock · par level {product.parStock}
          </DialogDescription>
        </DialogHeader>

        {/* The forms mount when the dialog opens, so they start from the
            product's latest stock and par level. Both close the dialog when
            saved, since a restocked product can leave the "Needs restock" tab */}
        <AddStockForm product={product} onDone={() => setOpen(false)} />
        <FieldSeparator />
        <ParLevelForm product={product} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddStockForm({
  product,
  onDone,
}: {
  product: RestockProduct;
  onDone: () => void;
}) {
  const restock = useRestockProduct(product.id);
  const fillToPar = Math.min(stockLevel(product).toPar, MAX_RESTOCK);

  const form = useForm({
    defaultValues: { quantity: "" },
    validators: { onSubmit: restockFormSchema },
    onSubmit: async ({ value }) => {
      if (restock.isPending) return;

      try {
        await drawerToast.promise(restock.mutateAsync(Number(value.quantity)), {
          loading: "Saving stock...",
          success: `Added ${value.quantity} to stock.`,
          error: (error: unknown) =>
            inventoryErrorMessage(
              error,
              "Couldn't confirm the restock. Check the stock before trying again.",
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
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <form.Field name="quantity">
        {(field) => {
          const isInvalid =
            field.state.meta.isTouched && !field.state.meta.isValid;
          const inputId = `quantity-${product.id}`;

          return (
            <Field data-invalid={isInvalid} className="gap-2">
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor={inputId}>Units to add</FieldLabel>
                {fillToPar > 0 && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs"
                    onClick={() => field.handleChange(String(fillToPar))}
                  >
                    Fill to par (+{fillToPar})
                  </Button>
                )}
              </div>

              <div className="flex items-start gap-2">
                <Input
                  id={inputId}
                  name={field.name}
                  inputMode="numeric"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                  placeholder="Quantity"
                  className="flex-1 rounded-md"
                />
                <Button
                  type="submit"
                  disabled={restock.isPending}
                  className="rounded-md"
                >
                  Add stock
                </Button>
              </div>

              {isInvalid && <FieldError errors={field.state.meta.errors} />}
            </Field>
          );
        }}
      </form.Field>
    </form>
  );
}

function ParLevelForm({
  product,
  suggested,
  onDone,
}: {
  product: Pick<Product, "id" | "parStock">;
  // Starts the field at this number instead of the current par level
  suggested?: number;
  onDone: () => void;
}) {
  const updatePar = useUpdateParStock(product.id);

  const form = useForm({
    defaultValues: { parStock: String(suggested ?? product.parStock) },
    validators: { onSubmit: parStockFormSchema },
    onSubmit: async ({ value }) => {
      if (updatePar.isPending) return;

      try {
        await drawerToast.promise(updatePar.mutateAsync(Number(value.parStock)), {
          loading: "Saving par level...",
          success: `Par level set to ${value.parStock}.`,
          error: (error: unknown) =>
            inventoryErrorMessage(error, "Couldn't save the par level."),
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
      onSubmit={(e) => {
        e.preventDefault();
        form.handleSubmit();
      }}
    >
      <form.Field name="parStock">
        {(field) => {
          const isInvalid =
            field.state.meta.isTouched && !field.state.meta.isValid;
          const inputId = `par-stock-${product.id}`;

          return (
            <Field data-invalid={isInvalid} className="gap-2">
              <FieldLabel htmlFor={inputId}>Par level</FieldLabel>

              <div className="flex items-start gap-2">
                <Input
                  id={inputId}
                  name={field.name}
                  inputMode="numeric"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                  className="flex-1 rounded-md"
                />
                <form.Subscribe selector={(state) => state.values.parStock}>
                  {(parStock) => (
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={
                        updatePar.isPending ||
                        parStock === String(product.parStock)
                      }
                      className="rounded-md"
                    >
                      Save
                    </Button>
                  )}
                </form.Subscribe>
              </div>

              {isInvalid ? (
                <FieldError errors={field.state.meta.errors} />
              ) : (
                <FieldDescription className="text-xs">
                  This product&apos;s full stock. It shows as Low at half and
                  Critical at a quarter.
                </FieldDescription>
              )}
            </Field>
          );
        }}
      </form.Field>
    </form>
  );
}

// A par level change Sugar suggested, opened from its tip. The field starts
// at Sugar's number and can be changed before saving.
export function ParLevelDialog({
  product,
  suggested,
  reason,
  trigger,
}: {
  product: Pick<Product, "id" | "name" | "stock" | "parStock">;
  suggested: number;
  reason: string;
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />

      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Set {product.name}&apos;s par level</DialogTitle>
          <DialogDescription>
            {product.stock} in stock · par level {product.parStock}
          </DialogDescription>
        </DialogHeader>

        <p className="flex gap-2 rounded-lg bg-brand-banner p-3 text-sm text-brand-caramel">
          <IconSparkles className="mt-0.5 size-4 shrink-0" stroke={1.5} />
          Sugar suggests {suggested}. {reason}
        </p>

        <ParLevelForm
          product={product}
          suggested={suggested}
          onDone={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
