"use client";
import { IconPencil, IconPlus } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ItemDescription,
} from "@/components/ui/item";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  MAX_ADDRESSES,
  formatAddress,
  type SavedAddress,
} from "@/lib/addresses";

export function AddressSummary({ address }: { address: SavedAddress }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
        <span>{address.recipientName ?? "Recipient name needed"}</span>
        <span className="font-normal text-muted-foreground">
          {address.phone}
        </span>
        {address.label && <Badge variant="outline">{address.label}</Badge>}
        {address.isDefault && <Badge variant="secondary">Default</Badge>}
      </div>
      <ItemDescription className="line-clamp-none wrap-anywhere text-xs text-foreground">
        {formatAddress(address)}
      </ItemDescription>
    </>
  );
}

type AddressListProps = {
  addresses: SavedAddress[];
  draftId: number | null;
  onDraftChange: (id: number) => void;
  onAdd: () => void;
  onEdit: (address: SavedAddress) => void;
  onCancel: () => void;
  onUse: () => void;
};

export function AddressList({
  addresses,
  draftId,
  onDraftChange,
  onAdd,
  onEdit,
  onCancel,
  onUse,
}: AddressListProps) {
  const isFull = addresses.length >= MAX_ADDRESSES;

  return (
    <>
      <DialogHeader>
        <DialogTitle>My addresses</DialogTitle>
        <DialogDescription>
          Choose where to deliver this order.
        </DialogDescription>
      </DialogHeader>

      <RadioGroup
        aria-label="Saved addresses"
        value={draftId === null ? "" : String(draftId)}
        onValueChange={(value) => onDraftChange(Number(value))}
      >
        {addresses.map((address) => {
          const id = `address-${address.id}`;

          return (
            <div
              key={address.id}
              className="flex items-start gap-3 rounded-lg border p-3 has-data-checked:border-primary"
            >
              <RadioGroupItem
                id={id}
                value={String(address.id)}
                className="mt-0.5"
              />

              <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
                <AddressSummary address={address} />
                {!address.recipientName && (
                  <p className="mt-1 text-xs text-destructive">
                    Add the recipient&apos;s name to use this address.
                  </p>
                )}
              </label>

              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto shrink-0 p-0 text-xs"
                aria-label={`Edit address: ${formatAddress(address)}`}
                onClick={() => onEdit(address)}
              >
                <IconPencil className="size-3.5" aria-hidden="true" />
                Edit
              </Button>
            </div>
          );
        })}
      </RadioGroup>

      <Button
        type="button"
        variant="outline"
        className="rounded-md"
        disabled={isFull}
        onClick={onAdd}
      >
        <IconPlus className="size-4" aria-hidden="true" />
        Add new address ({addresses.length}/{MAX_ADDRESSES})
      </Button>
      {isFull && (
        <p className="-mt-2 text-xs text-muted-foreground">
          You can save up to {MAX_ADDRESSES} addresses. Delete one to add
          another.
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-md"
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          type="button"
          className="rounded-md"
          disabled={draftId === null}
          onClick={onUse}
        >
          Save address
        </Button>
      </div>
    </>
  );
}
