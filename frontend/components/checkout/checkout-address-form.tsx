"use client";

import { Fragment, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { drawerToast } from "@/components/ui/toast";
import {
  addressErrorMessage,
  useDeleteAddress,
  useSaveAddress,
  type SavedAddress,
} from "@/lib/addresses";
import { addressSchema } from "@/lib/checkout-schema";
import { cn } from "@/lib/utils";
import z from "zod";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DELIVERY_PROVINCE,
  isDeliveryLocation,
  type DeliveryLocation,
  type MapPoint,
} from "@/lib/delivery-locations";
import { savedPin, useBarangayCenter } from "@/lib/delivery-map";
import { addressFields, FieldErrors, labelChoices } from "./checkout-address";
import { LocationPicker } from "./checkout-location-picker";

// Mapbox only loads when the form opens
const PinMap = dynamic(
  () => import("./checkout-pin-map").then(({ PinMap }) => PinMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-56 rounded-md sm:h-64" />,
  },
);

type AddressFormProps = {
  editing: SavedAddress | null;
  needsName: boolean;
  isFirstAddress: boolean;
  onBack: () => void;
  onSaved: (address: SavedAddress) => void;
  onDeleted: (id: number) => void;
};

export function AddressForm({
  editing,
  needsName,
  isFirstAddress,
  onBack,
  onSaved,
  onDeleted,
}: AddressFormProps) {
  const saveAddress = useSaveAddress();
  const deleteAddress = useDeleteAddress();
  const [errors, setErrors] = useState<FieldErrors>(() => ({
    ...(needsName && {
      recipientName: ["Add the recipient's name to use this address"],
    }),
    ...(editing &&
      !isDeliveryLocation(editing) && {
        barangay: ["We only deliver within Bohol for now. Choose a new place."],
      }),
  }));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [label, setLabel] = useState<string | null>(editing?.label ?? null);
  const labelItems = labelChoices(editing?.label ?? null);
  // Older addresses outside Bohol start empty so the customer picks again
  const [location, setLocation] = useState<DeliveryLocation>(
    editing && isDeliveryLocation(editing)
      ? editing
      : { province: DELIVERY_PROVINCE, city: "", barangay: "" },
  );
  const locationError =
    errors.province?.[0] ?? errors.city?.[0] ?? errors.barangay?.[0];
  const [pin, setPin] = useState<MapPoint | null>(editing && savedPin(editing));
  const { data: barangayCenter = null } = useBarangayCenter(location);
  const pinError = errors.latitude?.[0] ?? errors.longitude?.[0];

  // The first address is always the default, and the current default can
  // only change by making another address the default
  const defaultLocked = isFirstAddress || !!editing?.isDefault;
  const [isDefault, setIsDefault] = useState(defaultLocked);

  const isBusy = saveAddress.isPending || deleteAddress.isPending;

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const result = addressSchema.safeParse({
      ...Object.fromEntries(new FormData(event.currentTarget)),
      province: location.province,
      city: location.city,
      barangay: location.barangay,
      latitude: pin?.latitude,
      longitude: pin?.longitude,
      label: label ?? "",
    });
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
      await drawerToast.promise(saving, {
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
      await drawerToast.promise(deleteAddress.mutateAsync(editing.id), {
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

      <form noValidate onSubmit={handleSave}>
        <FieldGroup className="grid gap-x-3 gap-y-4 sm:grid-cols-2">
          {addressFields.map((field) => {
            const { name, label } = field;
            const error = errors[name]?.[0];

            return (
              <Fragment key={name}>
                {name === "street" && (
                  <Field
                    data-invalid={!!locationError}
                    className="gap-1.5 sm:col-span-2"
                  >
                    <FieldLabel htmlFor="delivery-location">
                      Province, city or municipality, barangay
                    </FieldLabel>
                    <LocationPicker
                      id="delivery-location"
                      value={location}
                      invalid={!!locationError}
                      describedBy={
                        locationError ? "delivery-location-error" : undefined
                      }
                      onChange={(next) => {
                        // A pin from another barangay would be in the wrong place
                        if (next.barangay !== location.barangay) setPin(null);
                        setLocation(next);
                      }}
                    />
                    <FieldError id="delivery-location-error">
                      {locationError}
                    </FieldError>
                  </Field>
                )}
                <Field
                  data-invalid={!!error}
                  className={cn("gap-1.5", "wide" in field && "sm:col-span-2")}
                >
                  <FieldLabel htmlFor={`delivery-${name}`}>{label}</FieldLabel>

                  <Input
                    id={`delivery-${name}`}
                    name={name}
                    defaultValue={editing?.[name] ?? ""}
                    placeholder={
                      "placeholder" in field ? field.placeholder : undefined
                    }
                    required
                    autoFocus={needsName && name === "recipientName"}
                    aria-invalid={!!error}
                    aria-describedby={
                      error ? `delivery-${name}-error` : undefined
                    }
                    className="rounded-md aria-invalid:border-destructive!"
                  />

                  <FieldError id={`delivery-${name}-error`}>{error}</FieldError>
                </Field>
                {name === "street" && (
                  <Field
                    data-invalid={!!pinError}
                    aria-labelledby="delivery-pin-label"
                    className="gap-1.5 sm:col-span-2"
                  >
                    <FieldTitle id="delivery-pin-label">
                      Pin your house on the map
                    </FieldTitle>
                    <PinMap
                      value={pin}
                      barangayCenter={barangayCenter}
                      invalid={!!pinError}
                      onChange={setPin}
                    />
                    {pinError ? (
                      <FieldError>{pinError}</FieldError>
                    ) : (
                      <FieldDescription className="text-xs">
                        Helps our rider find you. Tap the target button to use
                        your current location.
                      </FieldDescription>
                    )}
                  </Field>
                )}
              </Fragment>
            );
          })}

          <Field className="gap-1.5">
            <FieldLabel htmlFor="delivery-label">Label (optional)</FieldLabel>

            <Select
              items={labelItems}
              value={label}
              onValueChange={(next) => setLabel(next)}
            >
              <SelectTrigger
                id="delivery-label"
                className="h-8 w-full rounded-md"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent alignItemWithTrigger={false} align="start">
                <SelectGroup>
                  {labelItems.map((item) => (
                    <SelectItem key={item.label} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field
            orientation="horizontal"
            data-disabled={defaultLocked || undefined}
            className="gap-2 sm:col-span-2"
          >
            <Checkbox
              id="delivery-default"
              checked={isDefault}
              disabled={defaultLocked}
              onCheckedChange={(checked) => setIsDefault(checked === true)}
            />
            <FieldContent>
              <FieldLabel htmlFor="delivery-default">
                Set as default address
              </FieldLabel>
              {defaultLocked && (
                <FieldDescription className="text-xs">
                  {isFirstAddress
                    ? "Your first address becomes your default."
                    : "This is your default. Set another address as default to change it."}
                </FieldDescription>
              )}
            </FieldContent>
          </Field>

          <div className="flex items-center gap-2 sm:col-span-2">
            {editing && (
              <Button
                type="button"
                variant="destructive"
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
        </FieldGroup>
      </form>
    </>
  );
}
