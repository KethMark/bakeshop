"use client";

import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import { IconPlus } from "@tabler/icons-react";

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
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import React from "react";

const categories = ["Cakes", "Cupcakes", "Tarts", "Seasonal"];

const formSchema = z.object({
  name: z.string().min(1, "Please enter a product name"),
  category: z.string().min(1, "Please select a category"),
  price: z
    .string()
    .min(1, "Please enter a price")
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid price, e.g. 48 or 48.00"),
  sold: z
    .string()
    .min(1, "Please enter the number sold")
    .regex(/^\d+$/, "Sold must be a whole number, 0 or more"),
  stock: z
    .string()
    .min(1, "Please enter the stock quantity")
    .regex(/^\d+$/, "Stock must be a whole number, 0 or more"),
  image: z.instanceof(File, { message: "Please upload an image" }),
});

export function AddProduct() {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const clearImage = () => {
    if (fileRef.current) fileRef.current.value = "";
  };
  const form = useForm({
    defaultValues: {
      name: "",
      category: "",
      price: "",
      sold: "",
      stock: "",
      image: undefined as File | undefined,
    },
    validators: {
      onSubmit: formSchema,
    },
    onSubmit: async ({ value }) => {
      const product = {
        ...value,
        price: Number(value.price),
        sold: Number(value.sold),
        stock: Number(value.stock),
      };
      console.log(product);
      form.reset();
      clearImage();
    },
  });

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button className="rounded-md">
            <IconPlus />
            <span>Add Product</span>
          </Button>
        }
      />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader className="border-b p-2">
          <DialogTitle>Create your new Product</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Add a new cake, cupcake, or treat to your catalog.
          </DialogDescription>
        </DialogHeader>

        <form
          id="add-product-form"
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
        >
          <FieldGroup>
            <form.Field name="name">
              {(field) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid} className="gap-1">
                    <FieldLabel htmlFor={field.name} className="gap-1">
                      Name <span className="text-destructive">*</span>
                    </FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      placeholder="Strawberry Dream"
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
                  <Field data-invalid={isInvalid} className="gap-1">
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
                        className="rounded-md"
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
                        {categories.map((category) => (
                          <SelectItem key={category} value={category}>
                            {category}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {isInvalid && (
                      <FieldError errors={field.state.meta.errors} />
                    )}
                  </Field>
                );
              }}
            </form.Field>

            <div className="grid grid-cols-2 gap-4">
              <form.Field name="price">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1">
                      <FieldLabel htmlFor={field.name} className="gap-1">
                        Price <span className="text-destructive">*</span>
                      </FieldLabel>
                      <Input
                        id={field.name}
                        name={field.name}
                        placeholder="48.00"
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

              <form.Field name="sold">
                {(field) => {
                  const isInvalid =
                    field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} className="gap-1">
                      <FieldLabel htmlFor={field.name} className="gap-1">
                        Sold <span className="text-destructive">*</span>
                      </FieldLabel>
                      <Input
                        id={field.name}
                        name={field.name}
                        value={field.state.value}
                        placeholder="0"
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

            <form.Field name="stock">
              {(field) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid} className="gap-1">
                    <FieldLabel htmlFor={field.name} className="gap-1">
                      Stock Quantity <span className="text-destructive">*</span>
                    </FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      placeholder="0"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      inputMode="numeric"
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

            <form.Field name="image">
              {(field) => {
                const isInvalid =
                  field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field className="w-full gap-1">
                    <FieldLabel htmlFor={field.name} className="gap-1">
                      Upload File <span className="text-destructive">*</span>
                    </FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      type="file"
                      ref={fileRef}
                      accept="image/*"
                      onChange={(e) => field.handleChange(e.target.files?.[0])}
                      className="rounded-md text-muted-foreground file:border-input file:text-foreground p-0 pr-3 italic file:mr-3 file:h-full file:border-0 file:border-r file:border-solid file:bg-transparent file:px-3 file:text-sm file:font-medium file:not-italic"
                    />
                    <p className="text-muted-foreground text-xs">
                      choose a file to upload.
                    </p>
                    {isInvalid && (
                      <FieldError errors={field.state.meta.errors} />
                    )}
                  </Field>
                );
              }}
            </form.Field>
          </FieldGroup>
        </form>
        <DialogFooter>
          <Field orientation="horizontal">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                form.reset();
                clearImage();
              }}
              className="rounded-md"
            >
              Reset
            </Button>
            <Button
              type="submit"
              form="add-product-form"
              className="text-sm rounded-md"
            >
              Submit
            </Button>
          </Field>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
