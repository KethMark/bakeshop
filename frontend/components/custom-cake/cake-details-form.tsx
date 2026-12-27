"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "@tanstack/react-form";
import { IconPlus, IconSparkles, IconX } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { drawerToast } from "@/components/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  cakeErrorMessage,
  cakeFormSchema,
  estimate,
  priceRange,
  toLocalInput,
  useSendCakeRequest,
  type CakeOptions,
  type CakeRequest,
} from "@/lib/custom-cakes";
import { formatDay } from "@/lib/admin-overview";
import { cn } from "@/lib/utils";

const pickedClass =
  "aria-pressed:bg-primary aria-pressed:text-primary-foreground rounded-full";

type CakeDetailsFormProps = {
  options: CakeOptions;
  // Filled in by Sugar from a photo; null to fill it in from scratch
  draft: CakeRequest | null;
  signedIn: boolean;
};

export function CakeDetailsForm({
  options,
  draft,
  signedIn,
}: CakeDetailsFormProps) {
  const router = useRouter();
  const send = useSendCakeRequest();
  const [newDecoration, setNewDecoration] = useState<string | null>(null);

  const form = useForm({
    defaultValues: {
      size: draft?.size ?? "",
      flavor: draft?.flavor ?? "",
      frosting: draft?.frosting ?? options.frostings[0]!.id,
      decorations: draft?.decorations ?? [],
      message: draft?.message ?? "",
      needBy: toLocalInput(draft?.needBy ?? null),
      notes: draft?.notes ?? "",
    },
    validators: { onSubmit: cakeFormSchema },
    onSubmit: async ({ value }) => {
      try {
        const sent = await send.mutateAsync({
          ...value,
          code: draft?.code ?? null,
        });
        drawerToast.add({
          title: "Request sent. The shop will reply with the price.",
          type: "success",
        });
        router.push(`/orders#${encodeURIComponent(sent.code)}`);
      } catch (error) {
        drawerToast.add({
          title: cakeErrorMessage(
            error,
            "Could not send your request. Try again.",
          ),
          type: "warning",
        });
      }
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Cake details
          {!draft && (
            <Badge
              variant="outline"
              className="border-brand-caramel/30 bg-brand-banner text-brand-caramel"
            >
              <IconSparkles data-icon="inline-start" /> Sugar fills this in
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          {draft
            ? "Filled in by Sugar. Change anything that's not right."
            : "Add a photo first, or fill it in yourself if you already know what you want."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <FieldGroup>
            <form.Field name="size">
              {(field) => {
                const invalid =
                  field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={invalid}>
                    <FieldLabel>Size</FieldLabel>
                    <ToggleGroup
                      variant="outline"
                      className="flex-wrap"
                      value={field.state.value ? [field.state.value] : []}
                      onValueChange={(value) =>
                        field.handleChange(value[0] ?? "")
                      }
                    >
                      {options.sizes.map((size) => (
                        <ToggleGroupItem
                          key={size.id}
                          value={size.id}
                          aria-invalid={invalid}
                          className={pickedClass}
                        >
                          {size.label} ({size.serves})
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                    {invalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>

            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="flavor">
                {(field) => {
                  const invalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={invalid}>
                      <FieldLabel htmlFor="flavor">Flavor</FieldLabel>
                      <Select
                        value={field.state.value || null}
                        onValueChange={(value) =>
                          field.handleChange(value ?? "")
                        }
                      >
                        <SelectTrigger
                          id="flavor"
                          aria-invalid={invalid}
                          className="w-full"
                        >
                          <SelectValue placeholder="Choose a flavor" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {options.flavors.map((flavor) => (
                              <SelectItem key={flavor} value={flavor}>
                                {flavor}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      {invalid ? (
                        <FieldError errors={field.state.meta.errors} />
                      ) : (
                        draft &&
                        !field.state.value && (
                          <FieldDescription>
                            Sugar can&apos;t tell the flavor from a photo, so
                            pick one.
                          </FieldDescription>
                        )
                      )}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="frosting">
                {(field) => (
                  <Field>
                    <FieldLabel>Frosting</FieldLabel>
                    <ToggleGroup
                      variant="outline"
                      className="flex-wrap"
                      value={[field.state.value]}
                      onValueChange={(value) =>
                        value[0] && field.handleChange(value[0])
                      }
                    >
                      {options.frostings.map((frosting) => (
                        <ToggleGroupItem
                          key={frosting.id}
                          value={frosting.id}
                          className={pickedClass}
                        >
                          {frosting.id}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </Field>
                )}
              </form.Field>
            </div>

            <form.Field name="decorations">
              {(field) => {
                const add = () => {
                  const name = newDecoration?.trim().slice(0, 40);
                  if (name && !field.state.value.includes(name)) {
                    field.handleChange([...field.state.value, name]);
                  }
                  setNewDecoration(null);
                };
                return (
                  <Field>
                    <FieldLabel>Decorations</FieldLabel>
                    <div className="flex flex-wrap items-center gap-2">
                      {field.state.value.map((name) => (
                        <Badge
                          key={name}
                          variant="outline"
                          className="h-7 gap-1 border-brand-caramel/30 bg-brand-banner pr-1 text-sm text-brand-caramel"
                        >
                          {name}
                          <button
                            type="button"
                            aria-label={`Remove ${name}`}
                            className="rounded-full p-0.5 hover:bg-brand-caramel/10"
                            onClick={() =>
                              field.handleChange(
                                field.state.value.filter((d) => d !== name),
                              )
                            }
                          >
                            <IconX className="size-3.5" />
                          </button>
                        </Badge>
                      ))}
                      {newDecoration !== null ? (
                        <Input
                          autoFocus
                          aria-label="New decoration"
                          placeholder="Like a gold drip"
                          maxLength={40}
                          className="h-7 w-44"
                          value={newDecoration}
                          onChange={(event) =>
                            setNewDecoration(event.target.value)
                          }
                          onBlur={add}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              add();
                            }
                            if (event.key === "Escape") setNewDecoration(null);
                          }}
                        />
                      ) : (
                        field.state.value.length < options.maxDecorations && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="rounded-full"
                            onClick={() => setNewDecoration("")}
                          >
                            <IconPlus data-icon="inline-start" /> Add
                          </Button>
                        )
                      )}
                    </div>
                    {field.state.value.length === 0 && (
                      <FieldDescription>
                        Like a drip, flowers, a topper or a printed photo.
                      </FieldDescription>
                    )}
                  </Field>
                );
              }}
            </form.Field>

            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="message">
                {(field) => {
                  const invalid = !field.state.meta.isValid;
                  return (
                    <Field data-invalid={invalid}>
                      <FieldLabel htmlFor="message">
                        Message on the cake
                      </FieldLabel>
                      <Input
                        id="message"
                        aria-invalid={invalid}
                        placeholder="Happy birthday, Ana"
                        maxLength={40}
                        value={field.state.value}
                        onChange={(event) =>
                          field.handleChange(event.target.value)
                        }
                      />
                      {invalid ? (
                        <FieldError errors={field.state.meta.errors} />
                      ) : (
                        <FieldDescription>
                          Leave it empty for no message.
                        </FieldDescription>
                      )}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="needBy">
                {(field) => {
                  const invalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={invalid}>
                      <FieldLabel htmlFor="needBy">Need it by</FieldLabel>
                      <Input
                        id="needBy"
                        aria-invalid={invalid}
                        type="datetime-local"
                        min={`${options.earliestDay}T00:00`}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(event) =>
                          field.handleChange(event.target.value)
                        }
                      />
                      {invalid ? (
                        <FieldError errors={field.state.meta.errors} />
                      ) : (
                        <FieldDescription>
                          Custom cakes need at least {options.leadDays} days.
                          The earliest is {formatDay(options.earliestDay)}.
                        </FieldDescription>
                      )}
                    </Field>
                  );
                }}
              </form.Field>
            </div>

            <form.Field name="notes">
              {(field) => (
                <Field data-invalid={!field.state.meta.isValid}>
                  <FieldLabel htmlFor="notes">Anything else?</FieldLabel>
                  <Textarea
                    id="notes"
                    aria-invalid={!field.state.meta.isValid}
                    placeholder="Less sweet, no nuts, a color to match the party..."
                    maxLength={300}
                    value={field.state.value}
                    onChange={(event) => field.handleChange(event.target.value)}
                  />
                  <FieldError errors={field.state.meta.errors} />
                </Field>
              )}
            </form.Field>

            <form.Subscribe
              selector={(state) => ({
                size: state.values.size,
                frosting: state.values.frosting,
                decorations: state.values.decorations,
                submitting: state.isSubmitting,
              })}
            >
              {({ size, frosting, decorations, submitting }) => {
                const range = size
                  ? estimate(options, { size, frosting, decorations })
                  : null;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-muted/40 p-4">
                    <div>
                      <p className="text-sm text-muted-foreground">
                        Estimated price
                      </p>
                      <p className="text-2xl font-semibold tabular-nums">
                        {range ? priceRange(range) : "—"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {range
                          ? "The shop confirms the final price before you pay."
                          : "Shows once you pick a size. The shop confirms the final price before you pay."}
                      </p>
                    </div>
                    {signedIn ? (
                      <Button type="submit" disabled={!size || submitting}>
                        {submitting ? "Sending..." : "Send request"}
                      </Button>
                    ) : (
                      <Link
                        href="/login"
                        className={cn(buttonVariants(), "rounded-full")}
                      >
                        Sign in to send
                      </Link>
                    )}
                  </div>
                );
              }}
            </form.Subscribe>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
