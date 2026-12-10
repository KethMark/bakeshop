"use client";

import { useState, type FormEvent } from "react";
import { IconPlus } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { adminOrderErrorMessage } from "@/lib/admin-orders";
import { useAddRider } from "@/lib/admin-riders";

// Makes an account that already signed in with Google a rider
export function AddRider() {
  const [email, setEmail] = useState("");
  const addRider = useAddRider();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      const rider = await toast.promise(addRider.mutateAsync(email), {
        loading: { title: "Adding rider..." },
        success: ({ name }) => ({
          title: `${name} is now a rider.`,
          description: "Their next sign-in opens the rider pages.",
        }),
        error: (error: unknown) => ({
          title: adminOrderErrorMessage(
            error,
            "Could not add the rider. Please try again.",
          ),
        }),
      });
      if (rider) setEmail("");
    } catch {
      // The toast already shows what went wrong
    }
  }

  return (
    <Card>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <Field>
            <FieldLabel htmlFor="rider-email">Add a rider</FieldLabel>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                id="rider-email"
                type="email"
                required
                autoComplete="off"
                placeholder="e.g. mara.santos@gmail.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Button type="submit" disabled={addRider.isPending}>
                <IconPlus aria-hidden="true" />
                Add rider
              </Button>
            </div>
            <FieldDescription>
              They need to have signed in to Whiskly once with Google. Their
              next sign-in opens the rider pages.
            </FieldDescription>
          </Field>
        </form>
      </CardContent>
    </Card>
  );
}
