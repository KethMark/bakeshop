"use client";

import { useState } from "react";
import { IconAlertCircle, IconMapPin } from "@tabler/icons-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { pickAddress, useAddresses, type SavedAddress } from "@/lib/addresses";
import { type AddressFormValues } from "@/lib/checkout-schema";
import { isDeliveryLocation } from "@/lib/delivery-locations";
import { cn } from "@/lib/utils";
import { AddressForm } from "./checkout-address-form";
import { AddressList, AddressSummary } from "./checkout-address-list";

export type FieldErrors = Partial<Record<keyof AddressFormValues, string[]>>;

// "list" shows the saved addresses; "form" adds one (editing: null) or edits one
type View =
  | { name: "list" }
  | { name: "form"; editing: SavedAddress | null; needsName?: boolean };

// Two columns from the sm breakpoint up; "wide" fields take the full row
export const addressFields = [
  { name: "recipientName", label: "Recipient's full name" },
  { name: "phone", label: "Mobile number", placeholder: "09171234567" },
  {
    name: "street",
    label: "House no., building, street, or sitio",
    placeholder: "e.g. 123 Rizal St., Purok 2",
    wide: true,
  },
] as const;

const addressLabels = ["Home", "Work", "Other"];

export type CheckoutAddressProps = {
  invalid: boolean;
  chosenId: number | null;
  onChoose: (id: number) => void;
};

export function labelChoices(current: string | null) {
  const labels =
    current && !addressLabels.includes(current)
      ? [...addressLabels, current]
      : addressLabels;

  return [
    { label: "No label", value: null },
    ...labels.map((label) => ({ label, value: label })),
  ];
}

export function CheckoutAddress({
  invalid,
  chosenId,
  onChoose,
}: CheckoutAddressProps) {
  const { data: addresses, isPending, isLoadingError } = useAddresses();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>({ name: "list" });
  // The radio the customer is on; it only applies after "Use this address"
  const [draftId, setDraftId] = useState<number | null>(null);

  const address = pickAddress(addresses, chosenId);
  const savedAddresses = addresses ?? [];

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setDraftId(address?.id ?? null);
      // No saved addresses yet: go straight to the form
      setView(
        savedAddresses.length === 0
          ? { name: "form", editing: null }
          : { name: "list" },
      );
    }
    setOpen(nextOpen);
  }

  function handleUseAddress() {
    const draft = savedAddresses.find(({ id }) => id === draftId);
    if (!draft) return;

    // Older addresses may have no recipient name or be outside Bohol
    if (!draft.recipientName || !isDeliveryLocation(draft)) {
      setView({
        name: "form",
        editing: draft,
        needsName: !draft.recipientName,
      });
      return;
    }

    onChoose(draft.id);
    setOpen(false);
  }

  function handleSaved(saved: SavedAddress) {
    // Coming from an empty list, the first address is the one to use
    if (savedAddresses.length === 0) {
      onChoose(saved.id);
      setOpen(false);
      return;
    }

    setDraftId(saved.id);
    setView({ name: "list" });
  }

  function handleDeleted(id: number) {
    if (draftId === id) setDraftId(null);
    if (savedAddresses.length <= 1) {
      setOpen(false);
      return;
    }
    setView({ name: "list" });
  }

  if (isPending) {
    return <Skeleton className="h-32 w-full rounded-xl" />;
  }

  if (isLoadingError) {
    return (
      <Alert variant="destructive">
        <IconAlertCircle aria-hidden="true" />
        <AlertTitle>Could not load your addresses</AlertTitle>
        <AlertDescription>
          Make sure you&apos;re signed in, then refresh.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <section
        className={cn(
          "rounded-xl border p-5",
          invalid && "border-destructive!",
        )}
      >
        <h2 className="mb-4 text-lg font-bold">Delivery information</h2>
        <Item
          role="group"
          aria-label="Delivery address"
          className="w-full flex-nowrap gap-2 border-0 p-0"
        >
          <ItemMedia className="h-7 shrink-0 items-center border-r pr-2">
            <IconMapPin className="size-5" stroke={1.5} aria-hidden="true" />
          </ItemMedia>

          <ItemContent className="min-w-0 flex-1">
            {address ? (
              <AddressSummary address={address} />
            ) : (
              <ItemDescription className="text-xs text-foreground">
                Add a delivery address before placing your order.
              </ItemDescription>
            )}
          </ItemContent>

          <ItemActions className="shrink-0">
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  className="rounded-full text-xs"
                />
              }
            >
              {address ? "Edit address" : "Add address"}
            </DialogTrigger>
          </ItemActions>
        </Item>
      </section>

      <DialogContent
        className={cn(
          "max-h-[90dvh] overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden",
          // The form needs room for two columns; the list reads better narrow
          view.name === "form" ? "sm:max-w-xl" : "sm:max-w-md",
        )}
      >
        {view.name === "list" ? (
          <AddressList
            addresses={savedAddresses}
            draftId={draftId}
            onDraftChange={setDraftId}
            onAdd={() => setView({ name: "form", editing: null })}
            onEdit={(editing) => setView({ name: "form", editing })}
            onCancel={() => setOpen(false)}
            onUse={handleUseAddress}
          />
        ) : (
          <AddressForm
            // A fresh form (and fresh errors) for each address
            key={view.editing?.id ?? "new"}
            editing={view.editing}
            needsName={view.needsName ?? false}
            isFirstAddress={savedAddresses.length === 0}
            onBack={() =>
              savedAddresses.length === 0
                ? setOpen(false)
                : setView({ name: "list" })
            }
            onSaved={handleSaved}
            onDeleted={handleDeleted}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
