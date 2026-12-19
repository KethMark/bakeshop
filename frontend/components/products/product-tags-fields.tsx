"use client";

import { IconCheck, IconSparkles } from "@tabler/icons-react";

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  allergens,
  dietTags,
  tagList,
  type Allergen,
  type DietTag,
} from "@/lib/products";

// The allergen and diet tag chips of the add and edit product forms,
// each with a line saying what Sugar will tell customers

// value is null until the shop checks the allergens, [] for "None of these"
export function AllergensField({
  value,
  onChange,
}: {
  value: Allergen[] | null;
  onChange: (value: Allergen[] | null) => void;
}) {
  return (
    <FieldSet className="gap-2">
      <FieldLegend variant="label" className="mb-0">
        Allergens
      </FieldLegend>
      <FieldDescription className="text-xs">
        Tap what this product contains. Tap &ldquo;None of these&rdquo; only
        after checking every ingredient.
      </FieldDescription>
      <div className="flex flex-wrap gap-2">
        {allergens.map((name) => (
          <TagCheckbox
            key={name}
            label={name}
            checked={value?.includes(name) ?? false}
            onCheckedChange={(checked) => {
              // In the list's order, whatever order they're ticked in
              const next = allergens.filter((item) =>
                item === name ? checked : value?.includes(item),
              );
              // Unticking the last one means "not checked yet" again
              onChange(next.length > 0 ? next : null);
            }}
          />
        ))}
        <TagCheckbox
          label="None of these"
          checked={value?.length === 0}
          onCheckedChange={(checked) => onChange(checked ? [] : null)}
        />
      </div>
      <SugarSays>
        {value === null
          ? "Allergen info for this product isn't available yet. Please check with the shop before ordering."
          : value.length === 0
            ? "The shop lists none of the common allergens for this product. It's made in a shared kitchen, so check with the shop if the allergy is serious."
            : `Contains ${tagList(value)}.`}
      </SugarSays>
    </FieldSet>
  );
}

export function DietTagsField({
  value,
  onChange,
}: {
  value: DietTag[];
  onChange: (value: DietTag[]) => void;
}) {
  return (
    <FieldSet className="gap-2">
      <FieldLegend variant="label" className="mb-0">
        Diet{" "}
        <span className="font-normal text-muted-foreground">· optional</span>
      </FieldLegend>
      <div className="flex flex-wrap gap-2">
        {dietTags.map((name) => (
          <TagCheckbox
            key={name}
            label={name}
            checked={value.includes(name)}
            onCheckedChange={(checked) =>
              onChange(
                dietTags.filter((item) =>
                  item === name ? checked : value.includes(item),
                ),
              )
            }
          />
        ))}
      </div>
      <SugarSays>
        {value.length > 0
          ? `Tagged ${tagList(value)} by the shop, so it can be suggested for those requests.`
          : "No diet tags, so it won't be suggested for diet requests."}
      </SugarSays>
    </FieldSet>
  );
}

// Whether customers get the "Message on the cake" box. Not set yet (null)
// follows the category: Cakes take one.
export function TakesMessageField({
  value,
  category,
  onChange,
}: {
  value: boolean | null;
  category: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <Field orientation="horizontal">
      <Checkbox
        id="takes-message"
        checked={value ?? category === "Cakes"}
        onCheckedChange={(checked) => onChange(checked === true)}
      />
      <FieldContent>
        <FieldLabel htmlFor="takes-message">Message on the cake</FieldLabel>
        <FieldDescription className="text-xs">
          Customers can type a greeting, like &ldquo;Happy birthday,
          Ana&rdquo;. It shows on the order.
        </FieldDescription>
      </FieldContent>
    </Field>
  );
}

// A chip that toggles on tap
function TagCheckbox({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <Button
      type="button"
      variant={checked ? "default" : "outline"}
      size="sm"
      aria-pressed={checked}
      onClick={() => onCheckedChange(!checked)}
      className="h-8 rounded-full px-3 text-[13px] font-normal"
    >
      {checked && <IconCheck data-icon="inline-start" stroke={2} />}
      {label}
    </Button>
  );
}

function SugarSays({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-1 flex gap-2 rounded-lg bg-brand-banner px-3 py-2.5 text-xs leading-snug text-brand-caramel">
      <IconSparkles className="size-3.5 shrink-0" stroke={1.5} />
      <span>
        <span className="font-medium">Sugar will say:</span> {children}
      </span>
    </p>
  );
}
