"use client";

import { useState, type FormEvent } from "react";
import { IconMapPin, IconPlus } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import {
  MAX_ADDRESSES,
  addressErrorMessage,
  formatAddress,
  pickAddress,
  useAddresses,
  useDeleteAddress,
  useSaveAddress,
  type SavedAddress,
} from "@/lib/addresses";
import {
  addressSchema,
  type AddressFormValues,
} from "@/lib/checkout-schema";
import { cn } from "@/lib/utils";
import z from "zod";

type FieldErrors = Partial<Record<keyof AddressFormValues, string[]>>;

// "list" shows the saved addresses; "form" adds one (editing: null) or edits one
type View =
  | { name: "list" }
  | { name: "form"; editing: SavedAddress | null; needsName?: boolean };

const addressFields = [
  { name: "recipientName", label: "Recipient's full name" },
  { name: "phone", label: "Mobile number" },
  { name: "street", label: "House, building, street, or sitio" },
  { name: "barangay", label: "Barangay" },
  { name: "city", label: "City or municipality" },
  { name: "province", label: "Province" },
  { name: "label", label: "Label (optional)", placeholder: "Home, Work..." },
] as const;

type CheckoutAddressProps = {
  invalid: boolean;
  chosenId: number | null;
  onChoose: (id: number) => void;
};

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

    // Older addresses have no recipient name; the order needs one
    if (!draft.recipientName) {
      setView({ name: "form", editing: draft, needsName: true });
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
      <p
        role="alert"
        className="rounded-xl border p-5 text-xs text-destructive"
      >
        Could not load your addresses. Make sure you&apos;re signed in, then
        refresh.
      </p>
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
        <h2 className="mb-4 text-lg font-bold">Delivery Information</h2>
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

      <DialogContent className="max-h-[90dvh] overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden sm:max-w-md">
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

function AddressSummary({ address }: { address: SavedAddress }) {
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

function AddressList({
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
          Use this address
        </Button>
      </div>
    </>
  );
}

type AddressFormProps = {
  editing: SavedAddress | null;
  needsName: boolean;
  isFirstAddress: boolean;
  onBack: () => void;
  onSaved: (address: SavedAddress) => void;
  onDeleted: (id: number) => void;
};

function AddressForm({
  editing,
  needsName,
  isFirstAddress,
  onBack,
  onSaved,
  onDeleted,
}: AddressFormProps) {
  const saveAddress = useSaveAddress();
  const deleteAddress = useDeleteAddress();
  const [errors, setErrors] = useState<FieldErrors>(
    needsName
      ? { recipientName: ["Add the recipient's name to use this address"] }
      : {},
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // The first address is always the default, and the current default can
  // only change by making another address the default
  const defaultLocked = isFirstAddress || !!editing?.isDefault;
  const [isDefault, setIsDefault] = useState(defaultLocked);

  const isBusy = saveAddress.isPending || deleteAddress.isPending;

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = addressSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget)),
    );

    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }

    setErrors({});

    const saving = saveAddress.mutateAsync({
      ...result.data,
      isDefault,
      id: editing?.id,
    });

    try {
      await toast.promise(saving, {
        loading: { title: "Saving address..." },
        success: { title: "Address saved." },
        error: (error: unknown) => ({
          title: addressErrorMessage(
            error,
            "Could not save your address. Please try again.",
          ),
        }),
      });
      onSaved(await saving);
    } catch {
      // The toast already shows what went wrong
    }
  }

  async function handleDelete() {
    if (!editing) return;

    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }

    try {
      await toast.promise(deleteAddress.mutateAsync(editing.id), {
        loading: { title: "Deleting address..." },
        success: { title: "Address deleted." },
        error: (error: unknown) => ({
          title: addressErrorMessage(
            error,
            "Could not delete your address. Please try again.",
          ),
        }),
      });
      onDeleted(editing.id);
    } catch {
      setConfirmingDelete(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{editing ? "Edit address" : "New address"}</DialogTitle>
        <DialogDescription>
          Enter the delivery address and who will receive the order.
        </DialogDescription>
      </DialogHeader>

      <form noValidate onSubmit={handleSave} className="grid gap-4">
        {addressFields.map((field) => {
          const { name, label } = field;
          const error = errors[name]?.[0];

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
                defaultValue={editing?.[name] ?? ""}
                placeholder={"placeholder" in field ? field.placeholder : undefined}
                required={name !== "label"}
                autoFocus={needsName && name === "recipientName"}
                aria-invalid={!!error}
                aria-describedby={error ? `delivery-${name}-error` : undefined}
                className="rounded-md aria-invalid:border-destructive!"
              />

              {error && (
                <p
                  id={`delivery-${name}-error`}
                  className="text-xs text-destructive"
                >
                  {error}
                </p>
              )}
            </div>
          );
        })}

        <div className="grid gap-1">
          <label className="flex items-center gap-2 text-sm font-medium">
            <Checkbox
              checked={isDefault}
              disabled={defaultLocked}
              onCheckedChange={(checked) => setIsDefault(checked === true)}
            />
            Set as default address
          </label>
          {defaultLocked && (
            <p className="pl-6 text-xs text-muted-foreground">
              {isFirstAddress
                ? "Your first address becomes your default."
                : "This is your default. Set another address as default to change it."}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {editing && (
            <Button
              type="button"
              variant={confirmingDelete ? "destructive" : "ghost"}
              className={cn(
                "mr-auto rounded-md",
                !confirmingDelete && "text-destructive",
              )}
              disabled={isBusy}
              onClick={handleDelete}
            >
              {confirmingDelete ? "Confirm delete" : "Delete"}
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            className="ml-auto rounded-md"
            disabled={isBusy}
            onClick={onBack}
          >
            {isFirstAddress ? "Cancel" : "Back"}
          </Button>

          <Button type="submit" className="rounded-md" disabled={isBusy}>
            Save
          </Button>
        </div>
      </form>
    </>
  );
}
