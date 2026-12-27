"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { drawerToast } from "@/components/ui/toast";
import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { useDropOffRange, useSaveDropOffRange } from "@/lib/admin-riders";

// How close a rider has to be to the customer's pin to mark an order
// delivered. Stops a delivery being marked from somewhere else.
export function DropOffRange() {
  const { data: saved } = useDropOffRange();
  const save = useSaveDropOffRange();
  // What the admin typed; null shows the saved range
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? (saved === undefined ? "" : String(saved));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await drawerToast.promise(save.mutateAsync(Number(value)), {
        loading: { title: "Saving the drop-off range..." },
        success: {
          title: `Riders now have to be within ${value} m of the pin.`,
        },
        error: (error: unknown) => ({
          title: adminOrderErrorMessage(
            error,
            "Could not save the range. Please try again.",
          ),
        }),
      });
      setDraft(null);
    } catch {
      // The toast already shows what went wrong
    }
  }

  return (
    <form onSubmit={submit} className="rounded-lg border p-4">
      <Field
        orientation="horizontal"
        className="flex-wrap has-[>[data-slot=field-content]]:items-center"
      >
        <FieldContent className="min-w-0 flex-auto">
          <FieldLabel htmlFor="drop-off-range">Drop-off range</FieldLabel>
          <FieldDescription className="text-xs">
            Riders can mark an order delivered only this close to the
            customer&apos;s pin. From 25 to 1000 m.
          </FieldDescription>
        </FieldContent>
        <div className="flex items-center gap-2">
          <InputGroup className="w-28">
            <InputGroupInput
              id="drop-off-range"
              type="number"
              inputMode="numeric"
              min={25}
              max={1000}
              required
              value={value}
              disabled={saved === undefined}
              onChange={(event) => setDraft(event.target.value)}
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText>m</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
          <Button
            type="submit"
            variant="outline"
            disabled={draft === null || save.isPending}
          >
            Save
          </Button>
        </div>
      </Field>
    </form>
  );
}
