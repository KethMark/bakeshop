"use client";

import { IconPlus } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export function RestockDialog({ name }: { name: string }) {

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Restock ${name}`}
            className="rounded-md"
          >
            <IconPlus stroke={1.5} />
          </Button>
        }
      />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Restock {name}</DialogTitle>
          <DialogDescription>
            Enter how many units you&apos;re adding to your current stock.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const quantity = Number(new FormData(e.currentTarget).get("quantity"));
            console.log({ name, quantity });
          }}
        >
          <Field orientation="horizontal">
            <Input
              name="quantity"
              min={1}
              required
              placeholder="Quantity"
              className="rounded-md"
            />
            <Button type="submit" className="rounded-md">
              Add stock
            </Button>
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}