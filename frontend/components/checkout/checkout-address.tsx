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
import { API_ORIGIN } from "@/lib/api-urls";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios, { isAxiosError } from "axios";
import { Skeleton } from "../ui/skeleton";
import z from "zod";
import { toast } from "@/components/ui/toast";

type FieldErrors = Partial<Record<keyof DeliveryAddress, string[]>>;

const addressUrl = `${API_ORIGIN}/api/v1/addresses`;

const addressFields = [
  { name: "street", label: "House, building, street, or sitio" },
  { name: "barangay", label: "Barangay" },
  { name: "city", label: "City or municipality" },
  { name: "province", label: "Province" },
  { name: "phone", label: "Mobile number" },
] as const;

export const addressQueryKey = ["address"] as const;

export function useAddress() {
  return useQuery({
    queryKey: addressQueryKey,
    queryFn: async () => {
      const { data } = await axios.get<DeliveryAddress[]>(addressUrl, {
        withCredentials: true,
      });
      return data[0] ?? null;
    },
    retry: false,
  });
}

export function CheckoutAddress({ invalid }: { invalid: boolean }) {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const queryClient = useQueryClient();
  const { data: address, isPending, isLoadingError } = useAddress();

  const saveAddress = useMutation({
    mutationFn: async (newAddress: DeliveryAddress) => {
      const { data } = await axios.post<DeliveryAddress>(
        addressUrl,
        newAddress,
        { withCredentials: true },
      );
      return data;
    },
    onSuccess: (savedAddress) => {
      queryClient.setQueryData(addressQueryKey, savedAddress);
      setOpen(false);
    },
  });

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) setErrors({});
    setOpen(nextOpen);
  }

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

    await toast.promise(saveAddress.mutateAsync(result.data), {
      loading: { title: "Saving address..." },
      success: { title: "Address saved." },
      error: (error: unknown) => ({
        title:
          (isAxiosError<{ message?: string }>(error) &&
            error.response?.data.message) ||
          "Could not save your address. Please try again.",
      }),
    });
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
        Could not load your address. Make sure you&apos;re signed in, then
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
            <ItemDescription className="line-clamp-none wrap-anywhere text-xs text-foreground">
              {address
                ? `${address.street}, ${address.barangay}, ${address.city}, ${address.province}`
                : "Add a delivery address before placing your order."}
            </ItemDescription>

            {address && (
              <ItemDescription className="text-xs">
                Mobile: {address.phone}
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
        <DialogHeader>
          <DialogTitle>Delivery address</DialogTitle>
          <DialogDescription>
            Enter your delivery address and contact number.
          </DialogDescription>
        </DialogHeader>

        <form noValidate onSubmit={handleSave} className="grid gap-4">
          {addressFields.map(({ name, label }) => {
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
                  defaultValue={address?.[name] ?? ""}
                  required
                  aria-invalid={!!error}
                  aria-describedby={
                    error ? `delivery-${name}-error` : undefined
                  }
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

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-md"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              className="rounded-md"
              disabled={saveAddress.isPending}
            >
              Save address
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
