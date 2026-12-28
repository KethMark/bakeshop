"use client";

import React from "react";
import { useForm } from "@tanstack/react-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { drawerToast } from "@/components/ui/toast";
import { productApiIssues, useUpdateProduct } from "@/lib/admin-products";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categories, editProductFormSchema } from "@/lib/product-schema";
import type { Product } from "@/lib/products";
import { ProductImage } from "../bakeshop/product-image";
import {
  AllergensField,
  DietTagsField,
  TakesMessageField,
} from "./product-tags-fields";

type EditProductDialogProps = {
  product: Product;
  open: boolean;
  setOpen: (open: boolean) => void;
};

const maxDescription = 500;

// The parent remounts this dialog each time it opens (via key), so the form
// starts from the product's saved values every time.
export function EditProductDialog({
  product,
  open,
  setOpen,
}: EditProductDialogProps) {
  const [preview, setPreview] = React.useState<string | null>(null);

  // Shows the newly chosen photo; frees its URL when it changes or closes
  React.useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const mutation = useUpdateProduct(product.id);

  const form = useForm({
    defaultValues: {
      name: product.name,
      category: product.category as string,
      // The regular price, not what a promo lowers it to
      price: (product.sale?.regularPrice ?? product.price).toFixed(2),
      description: product.description,
      allergens: product.allergens,
      dietTags: product.dietTags,
      takesMessage: product.takesMessage as boolean | null,
      image: undefined as File | undefined,
    },
    validators: {
      onSubmit: editProductFormSchema,
    },
    onSubmit: async ({ value }) => {
      if (mutation.isPending) return;

      try {
        await drawerToast.promise(mutation.mutateAsync(value), {
          loading: "Saving changes…",
          success: `${value.name.trim()} updated.`,
          error: (error: unknown) =>
            productApiIssues(error).message ?? "Could not save the changes.",
        });
      } catch (error) {
        // The toast shows the first problem; mark every field the API named
        const { issues, fields } = productApiIssues(error);
        if (issues.length > 0) form.setErrorMap({ onSubmit: { fields } });
        return;
      }

      setOpen(false);
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!mutation.isPending) setOpen(nextOpen);
      }}
    >
      {/* Phones: full screen, with the title and buttons fixed while the
          fields scroll. Tablets: a centered card. Laptops: wider, two columns */}
      <DialogContent className="h-dvh max-h-dvh max-w-none grid-rows-[auto_minmax(0,1fr)_auto] gap-0 rounded-none p-0 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:max-w-md sm:rounded-[min(var(--radius-4xl),24px)] lg:max-w-3xl">
        <DialogHeader className="border-b px-4 py-3 pr-14 sm:px-6 sm:py-4">
          <DialogTitle>Edit {product.name}</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Changes show in the shop right away. Past orders keep their price.
          </DialogDescription>
        </DialogHeader>

        <form
          id={`edit-product-${product.id}`}
          className="min-h-0 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-3"
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
        >
          <FieldGroup className="gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
            <FieldGroup>
              <form.Field name="image">
                {(field) => {
                  const isInvalid = !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1">
                      <FieldLabel htmlFor={`${field.name}-${product.id}`}>
                        Photo
                      </FieldLabel>
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-muted lg:size-20">
                          {preview ? (
                            // A local blob URL, so next/image can't load it
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={preview}
                              alt="New photo"
                              className="size-full object-contain p-1.5 mix-blend-multiply"
                            />
                          ) : (
                            product.image && (
                              <ProductImage
                                src={product.image}
                                alt={product.name}
                                sizes="64px"
                                loading="eager"
                                className="p-1.5"
                              />
                            )
                          )}
                        </div>
                        <Input
                          id={`${field.name}-${product.id}`}
                          name={field.name}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            field.handleChange(file);
                            setPreview(file ? URL.createObjectURL(file) : null);
                          }}
                          aria-invalid={isInvalid}
                          className="rounded-md text-muted-foreground file:border-input file:text-foreground p-0 pr-3 italic file:mr-3 file:h-full file:border-0 file:border-r file:border-solid file:bg-transparent file:px-3 file:text-sm file:font-medium file:not-italic"
                        />
                      </div>
                      {isInvalid ? (
                        <FieldError errors={field.state.meta.errors} />
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Leave empty to keep the current photo. JPEG, PNG or
                          WebP, up to 5 MB.
                        </p>
                      )}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="name">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1">
                      <FieldLabel htmlFor={`${field.name}-${product.id}`}>
                        Name
                      </FieldLabel>
                      <Input
                        id={`${field.name}-${product.id}`}
                        name={field.name}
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

              <div className="grid grid-cols-2 gap-3">
                <form.Field name="category">
                  {(field) => {
                    const isInvalid =
                      field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid} className="gap-1">
                        <FieldLabel htmlFor={`${field.name}-${product.id}`}>
                          Category
                        </FieldLabel>
                        <Select
                          name={field.name}
                          value={field.state.value}
                          onValueChange={(value) => {
                            if (value !== null) field.handleChange(value);
                          }}
                        >
                          <SelectTrigger
                            id={`${field.name}-${product.id}`}
                            className="rounded-md"
                            aria-invalid={isInvalid}
                          >
                            <SelectValue />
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

                <form.Field name="price">
                  {(field) => {
                    const isInvalid =
                      field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid} className="gap-1">
                        <FieldLabel htmlFor={`${field.name}-${product.id}`}>
                          Price (₱)
                        </FieldLabel>
                        <Input
                          id={`${field.name}-${product.id}`}
                          name={field.name}
                          inputMode="decimal"
                          value={field.state.value}
                          onBlur={field.handleBlur}
                          onChange={(e) => field.handleChange(e.target.value)}
                          aria-invalid={isInvalid}
                          className="rounded-md"
                        />
                        {isInvalid && (
                          <FieldError errors={field.state.meta.errors} />
                        )}
                      </Field>
                    );
                  }}
                </form.Field>
              </div>

              <form.Field name="description">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1">
                      <FieldLabel htmlFor={`${field.name}-${product.id}`}>
                        Description
                      </FieldLabel>
                      <Textarea
                        id={`${field.name}-${product.id}`}
                        name={field.name}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(e) => field.handleChange(e.target.value)}
                        maxLength={maxDescription}
                        aria-invalid={isInvalid}
                        className="min-h-32 resize-none rounded-md text-sm"
                      />
                      <div className="flex items-center justify-between gap-2">
                        {isInvalid ? (
                          <FieldError errors={field.state.meta.errors} />
                        ) : (
                          <span />
                        )}
                        <span className="text-xs text-muted-foreground">
                          {field.state.value.length}/{maxDescription}
                        </span>
                      </div>
                    </Field>
                  );
                }}
              </form.Field>
            </FieldGroup>

            <FieldGroup className="gap-5">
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
          </FieldGroup>
        </form>

        <DialogFooter className="flex-row border-t px-4 py-3 sm:px-6 sm:py-4">
          <Button
            type="button"
            variant="outline"
            className="flex-1 rounded-md sm:flex-none"
            disabled={mutation.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <form.Subscribe selector={(state) => state.isDirty}>
            {(isDirty) => (
              <Button
                type="submit"
                form={`edit-product-${product.id}`}
                disabled={!isDirty || mutation.isPending}
                aria-busy={mutation.isPending}
                className="flex-1 rounded-md sm:flex-none"
              >
                {mutation.isPending ? "Saving…" : "Save changes"}
              </Button>
            )}
          </form.Subscribe>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
