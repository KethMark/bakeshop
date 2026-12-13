"use client";

import { IconSparkles } from "@tabler/icons-react";

import { Checkbox } from "@/components/ui/checkbox";
import {
  FieldDescription,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  allergens as allergenNames,
  dietTags as dietTagNames,
  tagList,
  type Allergen,
  type DietTag,
} from "@/lib/products";

type ProductTagsFieldsProps = {
  // null until the shop checks them; [] for "None of these"
  allergens: Allergen[] | null;
  dietTags: DietTag[];
  onAllergensChange: (allergens: Allergen[] | null) => void;
  onDietTagsChange: (dietTags: DietTag[]) => void;
};

// The allergen and diet tag checkboxes of the add and edit product forms,
// each with a line saying what Sugar will tell customers
export function ProductTagsFields({
  allergens,
  dietTags,
  onAllergensChange,
  onDietTagsChange,
}: ProductTagsFieldsProps) {
  const allergenSays =
    allergens === null
      ? "Allergen info for this product isn't available yet. Please check with the shop before ordering."
      : allergens.length === 0
        ? "The shop lists none of the common allergens for this product. It's made in a shared kitchen, so check with the shop if the allergy is serious."
        : `Contains ${tagList(allergens)}.`;
  const dietSays =
    dietTags.length > 0
      ? `Tagged ${tagList(dietTags)} by the shop, so it can be suggested for those requests.`
      : "No diet tags, so it won't be suggested for diet requests.";

  return (
    <>
      <FieldSet className="gap-2">
        <FieldLegend variant="label" className="mb-1">
          Allergens
        </FieldLegend>
        <FieldDescription className="text-xs">
          Tick what this product contains. Tick &ldquo;None of these&rdquo;
          only after checking every ingredient.
        </FieldDescription>
        <div className="grid grid-cols-2 gap-2">
          {allergenNames.map((name) => (
            <TagCheckbox
              key={name}
              label={name}
              checked={allergens?.includes(name) ?? false}
              onCheckedChange={(checked) => {
                // In the list's order, whatever order they're ticked in
                const next = allergenNames.filter((item) =>
                  item === name ? checked : allergens?.includes(item),
                );
                // Unticking the last one means "not checked yet" again
                onAllergensChange(next.length > 0 ? next : null);
              }}
            />
          ))}
          <TagCheckbox
            label="None of these"
            checked={allergens?.length === 0}
            onCheckedChange={(checked) => onAllergensChange(checked ? [] : null)}
          />
        </div>
        <SugarSays>{allergenSays}</SugarSays>
      </FieldSet>

      <FieldSet className="gap-2">
        <FieldLegend variant="label" className="mb-1">
          Diet tags
        </FieldLegend>
        <div className="grid grid-cols-2 gap-2">
          {dietTagNames.map((name) => (
            <TagCheckbox
              key={name}
              label={name}
              checked={dietTags.includes(name)}
              onCheckedChange={(checked) =>
                onDietTagsChange(
                  dietTagNames.filter((item) =>
                    item === name ? checked : dietTags.includes(item),
                  ),
                )
              }
            />
          ))}
        </div>
        <SugarSays>{dietSays}</SugarSays>
      </FieldSet>
    </>
  );
}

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
    <label className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-sm hover:bg-muted">
      <Checkbox
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(next === true)}
      />
      {label}
    </label>
  );
}

function SugarSays({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex gap-2 rounded-xl bg-brand-banner p-3 text-xs text-brand-caramel">
      <IconSparkles className="size-4 shrink-0" stroke={1.5} />
      <span>
        <span className="font-medium">Sugar will say:</span> {children}
      </span>
    </p>
  );
}
