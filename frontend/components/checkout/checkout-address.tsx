"use client";

import { useState, type FormEvent } from "react";
import { IconMapPin } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
} from "@/components/ui/item";
import { addressSchema, type DeliveryAddress } from "@/lib/checkout-schema";
import { cn } from "@/lib/utils";

type CheckoutAddressProps = {
  address: DeliveryAddress | null;
  invalid: boolean;
  onSave: (address: DeliveryAddress) => void;
};

const emptyAddress: DeliveryAddress = {
  street: "",
  barangay: "",
  city: "",
  province: "",
  phone: "",
};

const addressFields = [
  { name: "street", label: "House, building, street, or sitio" },
  { name: "barangay", label: "Barangay" },
  { name: "city", label: "City or municipality" },
  { name: "province", label: "Province" },
  { name: "phone", label: "Mobile number" },
] as const;

export function CheckoutAddress({
  address,
  invalid,
  onSave,
}: CheckoutAddressProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DeliveryAddress>({
    ...emptyAddress,
    ...address,
  });
  const [saveAttempted, setSaveAttempted] = useState(false);

  const result = addressSchema.safeParse(draft);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setDraft({ ...emptyAddress, ...address });
      setSaveAttempted(false);
    }

    setOpen(nextOpen);
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaveAttempted(true);

    if (!result.success) return;

    onSave(result.data);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Item
        variant="outline"
        role="group"
        aria-label="Delivery address"
        className={cn(
          "w-full flex-nowrap gap-2 rounded-md p-4 pl-3",
          invalid && "border-destructive!",
        )}
      >
        <ItemMedia className="h-7 shrink-0 items-center border-r pr-2">
          <IconMapPin className="size-5" stroke={1.5} aria-hidden="true" />
        </ItemMedia>

        <ItemContent className="min-w-0 flex-1">
          <ItemDescription className="line-clamp-none wrap-anywhere text-xs text-foreground">
            {address
              ? [
                  address.street,
                  address.barangay,
                  address.city,
                  address.province,
                ].join(", ")
              : "Add a delivery address before placing your order."}
          </ItemDescription>

          {address?.phone && (
            <ItemDescription className="text-xs">
              Mobile: {address.phone}
            </ItemDescription>
          )}
        </ItemContent>

        <ItemActions className="shrink-0">
          <DialogTrigger
            render={
              <Button type="button" size="sm" className="rounded-md text-xs" />
            }
          >
            {address ? "Edit address" : "Add address"}
          </DialogTrigger>
        </ItemActions>
      </Item>

      <DialogContent className="max-h-[90dvh] overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delivery address</DialogTitle>
          <DialogDescription>
            Enter your delivery address and contact number.
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSave} className="grid gap-4">
          {addressFields.map(({ name, label }) => {
            const fieldError =
              saveAttempted && !result.success
                ? result.error.issues.find((issue) => issue.path[0] === name)
                : undefined;

            return (
              <div key={name} className="grid gap-1">
                <label
                  htmlFor={`delivery-${name}`}
                  className="text-sm font-medium"
                >
                  {label}
                </label>

                <Input
                  id={`delivery-${name}`}
                  name={name}
                  value={draft[name]}
                  required
                  aria-invalid={!!fieldError}
                  aria-describedby={
                    fieldError ? `delivery-${name}-error` : undefined
                  }
                  className="rounded-md aria-invalid:border-destructive!"
                  onChange={(event) => {
                    const value = event.target.value;

                    setDraft((previous) => ({
                      ...previous,
                      [name]: value,
                    }));
                  }}
                />

                {fieldError && (
                  <p
                    id={`delivery-${name}-error`}
                    className="text-xs text-destructive"
                  >
                    {fieldError.message}
                  </p>
                )}
              </div>
            );
          })}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-md"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>

            <Button type="submit" className="rounded-md">
              Save address
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
