"use client";

import React from "react";
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  IconArrowLeft,
  IconArrowRight,
  IconPlus,
  IconUpload,
  IconX,
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
import type { Allergen, Category, DietTag, Product } from "@/lib/products";
import {
  categories,
  descriptionSchema,
  formSchema,
  inventorySchema,
  overviewSchema,
  type ProductFormCreate,
} from "@/lib/product-schema";
import { API_ORIGIN } from "@/lib/api-urls";
import { productApiIssues } from "@/lib/admin-products";
import { cn } from "@/lib/utils";
import {
  AllergensField,
  DietTagsField,
  TakesMessageField,
} from "./product-tags-fields";

type FieldName = keyof ProductFormCreate;

// The form's three steps. Next checks only the current step's fields.
const steps = [
  {
    title: "Basics",
    schema: overviewSchema,
    fields: ["name", "category", "image"],
  },
  {
    title: "Pricing & stock",
    schema: inventorySchema,
    fields: ["price", "stock", "parStock", "sold"],
  },
  {
    title: "Details",
    schema: descriptionSchema,
    fields: ["description", "allergens", "dietTags", "takesMessage"],
  },
] as const satisfies {
  title: string;
  schema: { safeParse: (value: unknown) => { success: boolean } };
  fields: readonly FieldName[];
}[];

const acceptedImageTypes = ["image/jpeg", "image/png", "image/webp"];

function stepOf(field: string) {
  const index = steps.findIndex((step) =>
    (step.fields as readonly string[]).includes(field),
  );
  return index === -1 ? 0 : index;
}

type AddProductProps = {
  // Preselects the category, e.g. from an empty category tab
  category?: Category;
  // A custom button to open the dialog; defaults to "Add Product"
  trigger?: React.ReactElement;
};

export function AddProduct({ category, trigger }: AddProductProps = {}) {
  const [step, setStep] = React.useState(0);
  const queryClient = useQueryClient();

  const form = useForm({
    defaultValues: {
      name: "",
      category: category ?? "",
      price: "",
      sold: "",
      parStock: "",
      stock: "",
      image: undefined as File | undefined,
      description: "",
      allergens: null as Allergen[] | null,
      dietTags: [] as DietTag[],
      takesMessage: null as boolean | null,
    },
    validators: {
      // Errors only show on fields that were touched, so checking on every
      // change doesn't flag fields the shop hasn't reached yet
      onChange: formSchema,
      onSubmit: formSchema,
    },
    onSubmitInvalid: ({ value }) => {
      // Go back to the first step with a problem
      const index = steps.findIndex(
        (item) => !item.schema.safeParse(value).success,
      );
      if (index !== -1) setStep(index);
    },
    onSubmit: async ({ value, formApi }) => {
      if (mutation.isPending || !value.image) return;

      try {
        await drawerToast.promise(
          mutation.mutateAsync({ ...value, image: value.image }),
          {
            loading: "Saving product…",
            success: `${value.name} added successfully.`,
            // The one error toast; onError below only marks the fields
            error: (error: unknown) =>
              productApiIssues(error).message ?? "Could not save the product.",
          },
        );
      } catch {
        // The error toast and field errors already show; keep what was typed
        return;
      }

      formApi.reset();
      setStep(0);
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: ProductFormCreate): Promise<Product> => {
      const { data } = await axios.postForm<Product>(
        `${API_ORIGIN}/api/v1/products`,
        // The tag lists go as JSON text. takesMessage is left out until the
        // shop sets it, so it follows the category.
        {
          ...values,
          allergens: JSON.stringify(values.allergens),
          dietTags: JSON.stringify(values.dietTags),
          takesMessage:
            values.takesMessage === null
              ? undefined
              : String(values.takesMessage),
        },
        {
          withCredentials: true,
        },
      );
      return data;
    },

    retry: false,

    onSuccess: async () => {
      form.reset();
      setStep(0);

      await queryClient.invalidateQueries({
        queryKey: ["admin", "products"],
      });
    },

    onError: (error) => {
      const { issues, fields } = productApiIssues(error);
      const first = issues[0];

      if (first) {
        form.setErrorMap({ onSubmit: { fields } });
        setStep(stepOf(first.field));
      }
    },
  });

  async function goNext() {
    const current = steps[step];

    // Show this step's errors, if any, instead of a disabled button
    for (const name of current.fields) {
      form.setFieldMeta(name, (meta) => ({ ...meta, isTouched: true }));
    }
    await form.validate("change");

    if (current.schema.safeParse(form.state.values).success) {
      setStep(step + 1);
    }
  }

  const isLastStep = step === steps.length - 1;

  return (
    <Dialog>
      <DialogTrigger
        render={
          trigger ?? (
            <Button className="rounded-md">
              <IconPlus data-icon="inline-start" />
              <span>Add Product</span>
            </Button>
          )
        }
      />
      {/* Fits short and narrow screens: the fields scroll while the title,
          progress and buttons stay in view */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-5 rounded-2xl p-5 sm:max-w-lg sm:p-7">
        <DialogHeader className="gap-1 pr-10">
          <DialogTitle className="text-xl">New product</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Add a cake, cupcake, or treat to your catalog.
          </DialogDescription>
        </DialogHeader>

        <div>
          <div className="mb-2 flex items-center justify-between text-[13px]">
            <span className="font-semibold text-primary">
              {steps[step].title}
            </span>
            <span className="text-muted-foreground">
              Step {step + 1} of {steps.length}
            </span>
          </div>
          <div
            className="grid grid-cols-3 gap-1.5"
            role="progressbar"
            aria-label="Form progress"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={step + 1}
          >
            {steps.map((item, index) => (
              <span
                key={item.title}
                className={cn(
                  "h-1.5 rounded-full transition-colors",
                  index <= step ? "bg-primary" : "bg-accent",
                )}
              />
            ))}
          </div>
        </div>

        <form
          id="add-product-form"
          className="-mx-1 min-h-0 overflow-y-auto px-1 pb-1"
          onSubmit={(e) => {
            e.preventDefault();
            // Enter in a field moves on a step until the last one
            if (isLastStep) form.handleSubmit();
            else void goNext();
          }}
        >
          {step === 0 && (
            <FieldGroup className="gap-5">
              <form.Field name="name">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1.5">
                      <FieldLabel htmlFor={field.name} className="gap-1">
                        Name <span className="text-destructive">*</span>
                      </FieldLabel>
                      <Input
                        id={field.name}
                        name={field.name}
                        placeholder="e.g. Strawberry Dream"
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(e) => field.handleChange(e.target.value)}
                        aria-invalid={isInvalid}
                        className="rounded-md text-sm"
                      />
                      {isInvalid && (
                        <FieldError errors={field.state.meta.errors} />
                      )}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="category">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1.5">
                      <FieldLabel htmlFor={field.name} className="gap-1">
                        Category <span className="text-destructive">*</span>
                      </FieldLabel>
                      <Select
                        name={field.name}
                        value={field.state.value}
                        onValueChange={(value) => {
                          if (value !== null) {
                            field.handleChange(value);
                          }
                        }}
                      >
                        <SelectTrigger
                          id={field.name}
                          className="w-full rounded-md"
                          aria-invalid={isInvalid}
                        >
                          <SelectValue placeholder="Select a category" />
                        </SelectTrigger>
                        <SelectContent
                          alignItemWithTrigger={false}
                          side="bottom"
                          sideOffset={4}
                          className="w-(--anchor-width)"
                        >
                          <SelectGroup>
                            {categories.map((category) => (
                              <SelectItem key={category} value={category}>
                                {category}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      {isInvalid && (
                        <FieldError errors={field.state.meta.errors} />
                      )}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="image">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1.5">
                      <FieldLabel htmlFor={field.name} className="gap-1">
                        Photo <span className="text-destructive">*</span>
                      </FieldLabel>
                      <PhotoDropZone
                        id={field.name}
                        file={field.state.value}
                        invalid={isInvalid}
                        onChange={(file) => {
                          field.handleChange(file);
                          field.handleBlur();
                        }}
                      />
                      {isInvalid && (
                        <FieldError errors={field.state.meta.errors} />
                      )}
                    </Field>
                  );
                }}
              </form.Field>
            </FieldGroup>
          )}

          {step === 1 && (
            <FieldGroup className="gap-5">
              <form.Field name="price">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1.5">
                      <FieldLabel htmlFor={field.name} className="gap-1">
                        Price <span className="text-destructive">*</span>
                      </FieldLabel>
                      <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
                          ₱
                        </span>
                        <Input
                          id={field.name}
                          name={field.name}
                          value={field.state.value}
                          placeholder="e.g. 480"
                          onBlur={field.handleBlur}
                          inputMode="decimal"
                          onChange={(e) => field.handleChange(e.target.value)}
                          className="rounded-md pl-7"
                          aria-invalid={isInvalid}
                        />
                      </div>
                      {isInvalid && (
                        <FieldError errors={field.state.meta.errors} />
                      )}
                    </Field>
                  );
                }}
              </form.Field>

              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 items-start gap-3">
                  <form.Field name="stock">
                    {(field) => {
                      const isInvalid =
                        field.state.meta.isTouched && !field.state.meta.isValid;
                      return (
                        <Field data-invalid={isInvalid} className="gap-1.5">
                          <FieldLabel htmlFor={field.name} className="gap-1">
                            In stock <span className="text-destructive">*</span>
                          </FieldLabel>
                          <Input
                            id={field.name}
                            name={field.name}
                            value={field.state.value}
                            placeholder="e.g. 4"
                            onBlur={field.handleBlur}
                            inputMode="numeric"
                            onChange={(e) => field.handleChange(e.target.value)}
                            className="rounded-md"
                            aria-invalid={isInvalid}
                          />
                          {isInvalid && (
                            <FieldError errors={field.state.meta.errors} />
                          )}
                        </Field>
                      );
                    }}
                  </form.Field>
                  <form.Field name="parStock">
                    {(field) => {
                      const isInvalid =
                        field.state.meta.isTouched && !field.state.meta.isValid;
                      return (
                        <Field data-invalid={isInvalid} className="gap-1.5">
                          <FieldLabel htmlFor={field.name} className="gap-1">
                            Par stock{" "}
                            <span className="text-destructive">*</span>
                          </FieldLabel>
                          <Input
                            id={field.name}
                            name={field.name}
                            value={field.state.value}
                            placeholder="e.g. 20"
                            onBlur={field.handleBlur}
                            inputMode="numeric"
                            onChange={(e) => field.handleChange(e.target.value)}
                            className="rounded-md"
                            aria-invalid={isInvalid}
                          />
                          {isInvalid && (
                            <FieldError errors={field.state.meta.errors} />
                          )}
                        </Field>
                      );
                    }}
                  </form.Field>
                </div>
                <FieldDescription className="text-xs">
                  Par stock is a full shelf. Stock shows as Low at half and
                  Critical at a quarter.
                </FieldDescription>
              </div>

              <form.Field name="sold">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1.5">
                      <FieldLabel htmlFor={field.name} className="gap-1">
                        Sold so far <span className="text-destructive">*</span>
                      </FieldLabel>
                      <Input
                        id={field.name}
                        name={field.name}
                        value={field.state.value}
                        placeholder="e.g. 0"
                        onBlur={field.handleBlur}
                        inputMode="numeric"
                        onChange={(e) => field.handleChange(e.target.value)}
                        className="rounded-md"
                        aria-invalid={isInvalid}
                      />
                      {isInvalid && (
                        <FieldError errors={field.state.meta.errors} />
                      )}
                    </Field>
                  );
                }}
              </form.Field>
            </FieldGroup>
          )}

          {step === 2 && (
            <FieldGroup className="gap-6">
              <form.Field name="description">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  const maxLength = 500;

                  return (
                    <Field data-invalid={isInvalid} className="gap-1.5">
                      <FieldLabel htmlFor={field.name} className="gap-1">
                        Description <span className="text-destructive">*</span>
                      </FieldLabel>
                      <Textarea
                        id={field.name}
                        name={field.name}
                        placeholder="e.g. Light vanilla sponge with fresh strawberries and whipped cream."
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(e) => field.handleChange(e.target.value)}
                        maxLength={maxLength}
                        aria-invalid={isInvalid}
                        className="min-h-28 resize-none rounded-md text-sm"
                      />
                      <div className="flex items-start justify-between gap-3">
                        {isInvalid ? (
                          <FieldError errors={field.state.meta.errors} />
                        ) : (
                          <span />
                        )}
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {field.state.value.length} / {maxLength}
                        </span>
                      </div>
                    </Field>
                  );
                }}
              </form.Field>

              {/* Allergens and Diet are optional: left blank, Sugar says the
                  info isn't available yet */}
              <form.Field name="allergens">
                {(field) => (
                  <AllergensField
                    value={field.state.value}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>

              <form.Field name="dietTags">
                {(field) => (
                  <DietTagsField
                    value={field.state.value}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>

              <form.Subscribe selector={(state) => state.values.category}>
                {(category) => (
                  <form.Field name="takesMessage">
                    {(field) => (
                      <TakesMessageField
                        value={field.state.value}
                        category={category}
                        onChange={field.handleChange}
                      />
                    )}
                  </form.Field>
                )}
              </form.Subscribe>
            </FieldGroup>
          )}
        </form>

        <DialogFooter className="flex-row items-center border-t pt-4 sm:justify-between">
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setStep(step - 1)}
              className="rounded-md"
            >
              <IconArrowLeft data-icon="inline-start" stroke={1.5} />
              Back
            </Button>
          )}

          {isLastStep ? (
            // Keys keep React from turning the clicked Next button into the
            // submit button mid-click
            <Button
              key="submit"
              type="submit"
              form="add-product-form"
              size="lg"
              disabled={mutation.isPending}
              aria-busy={mutation.isPending}
              className="ml-auto flex-1 rounded-md sm:flex-none"
            >
              {mutation.isPending ? "Creating…" : "Create product"}
            </Button>
          ) : (
            <Button
              key="next"
              type="button"
              size="lg"
              onClick={goNext}
              className="ml-auto flex-1 rounded-md sm:flex-none"
            >
              Next: {steps[step + 1].title}
              <IconArrowRight data-icon="inline-end" stroke={1.5} />
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// A large box to drag a photo onto or click to pick one, with a preview once
// a photo is chosen
function PhotoDropZone({
  id,
  file,
  invalid,
  onChange,
}: {
  id: string;
  file: File | undefined;
  invalid: boolean;
  onChange: (file: File | undefined) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const previewUrl = React.useMemo(
    () => (file ? URL.createObjectURL(file) : undefined),
    [file],
  );

  React.useEffect(() => {
    if (!previewUrl) {
      // Removed: let the same file be picked again
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function pick(files: FileList | null | undefined) {
    const next = files?.[0];
    if (!next) return;
    if (!acceptedImageTypes.includes(next.type)) {
      drawerToast.add({
        type: "error",
        title: "Use a JPG, PNG or WebP photo.",
      });
      return;
    }
    onChange(next);
  }

  if (file && previewUrl) {
    return (
      <div className="flex items-center gap-3 rounded-xl border bg-muted p-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
        <img
          src={previewUrl}
          alt="Chosen photo"
          className="size-16 shrink-0 rounded-lg object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{file.name}</p>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-xs font-medium text-brand-caramel underline underline-offset-2"
          >
            Change photo
          </button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onChange(undefined)}
          aria-label="Remove photo"
          className="rounded-full"
        >
          <IconX />
        </Button>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={acceptedImageTypes.join(",")}
          className="sr-only"
          onChange={(e) => pick(e.target.files)}
        />
      </div>
    );
  }

  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        pick(e.dataTransfer.files);
      }}
      className={cn(
        "flex min-h-36 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-ring bg-muted px-4 py-5 text-center transition-colors hover:bg-accent focus-within:ring-2 focus-within:ring-ring/50",
        isDragging && "bg-accent",
        invalid && "border-destructive",
      )}
    >
      <span className="mb-1 grid size-11 place-items-center rounded-full border border-accent bg-background">
        <IconUpload className="size-5 text-brand-caramel" stroke={1.75} />
      </span>
      <span className="text-sm font-semibold text-primary">
        Drag a photo here or{" "}
        <span className="text-brand-caramel underline underline-offset-2">
          click to upload
        </span>
      </span>
      <span className="text-xs text-muted-foreground">
        JPG, PNG or WebP · square photos look best
      </span>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={acceptedImageTypes.join(",")}
        className="sr-only"
        aria-invalid={invalid}
        onChange={(e) => pick(e.target.files)}
      />
    </label>
  );
}
