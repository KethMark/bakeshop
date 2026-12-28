"use client";

import { useState } from "react";
import { IconMapPin } from "@tabler/icons-react";

import { AddressForm } from "@/components/checkout/checkout-address-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useAddresses } from "@/lib/addresses";

// Shown when Sugar can't check out because there's no saved address yet.
// Opens the checkout page's address form over the chat, so the customer
// can add one (with its map pin) without leaving Sugar.
export function AddAddressCard({ onSaved }: { onSaved: () => void }) {
  const { data: addresses } = useAddresses();
  const [open, setOpen] = useState(false);

  // Done once they have an address
  if (!open && addresses && addresses.length > 0) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border p-3">
      <p className="text-sm">Add a delivery address to check out.</p>
      <Button type="button" size="sm" onClick={() => setOpen(true)}>
        <IconMapPin data-icon="inline-start" className="size-4" stroke={1.5} />
        Add address
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto scrollbar-none sm:max-w-xl [&::-webkit-scrollbar]:hidden">
          <AddressForm
            editing={null}
            needsName={false}
            isFirstAddress
            onBack={() => setOpen(false)}
            onSaved={() => {
              setOpen(false);
              onSaved();
            }}
            onDeleted={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
