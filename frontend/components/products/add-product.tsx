"use client";

import { useForm } from "@tanstack/react-form";
import { IconPlus } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  FieldDescription,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { IconArrowRight } from "@tabler/icons-react";
import React from "react";
import { Textarea } from "../ui/textarea";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import type { Allergen, Category, DietTag, Product } from "@/lib/products";
import { drawerToast } from "@/components/ui/toast";
import {
  categories,
  formSchema,
  overviewSchema,
  inventorySchema,
  descriptionSchema,
  type ProductFormCreate,
} from "@/lib/product-schema";
import { API_ORIGIN } from "@/lib/api-urls";
import { productApiIssues } from "@/lib/admin-products";
import { AllergensField, DietTagsField } from "./product-tags-fields";

type AddProductProps = {
  // Preselects the category, e.g. from an empty category tab
  category?: Category;
  // A custom button to open the dialog; defaults to "Add Product"
  trigger?: React.ReactElement;
};

export function AddProduct({ category, trigger }: AddProductProps = {}) {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = React.useState("overview");
  const queryClient = useQueryClient();
  const clearImage = () => {
    if (fileRef.current) fileRef.current.value = "";
  };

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
    },
    validators: {
      onSubmit: formSchema,
    },
    onSubmit: async ({ value, formApi }) => {
      if (mutation.isPending || !value.image) return;

      await drawerToast.promise(
        mutation.mutateAsync({ ...value, image: value.image }),
        {
          loading: "Saving product…",
          success: `${value.name} added successfully.`,
          error: (error: unknown) => {
            if (axios.isAxiosError<{ message?: string }>(error)) {
              return (
                error.response?.data?.message || "Could not save the product."
              );
            }

            return "Could not save the product.";
          },
        },
      );

      formApi.reset();
      clearImage();
      setActiveTab("overview");
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: ProductFormCreate): Promise<Product> => {
      const { data } = await axios.postForm<Product>(
        `${API_ORIGIN}/api/v1/products`,
        // The tag lists go as JSON text
        {
          ...values,
          allergens: JSON.stringify(values.allergens),
          dietTags: JSON.stringify(values.dietTags),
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

      if (fileRef.current) {
        fileRef.current.value = "";
      }

      setActiveTab("overview");

      await queryClient.invalidateQueries({
        queryKey: ["admin", "products"],
      });
    },

    onError: (error) => {
      const { issues, fields, message } = productApiIssues(error);
      const first = issues[0];

      if (first) {
        form.setErrorMap({ onSubmit: { fields } });

        if (first.field in overviewSchema.shape) {
          setActiveTab("overview");
        } else if (first.field in inventorySchema.shape) {
          setActiveTab("inventory");
        } else if (first.field === "description") {
          setActiveTab("description");
        } else if (first.field === "allergens") {
          setActiveTab("allergens");
        } else if (first.field === "dietTags") {
          setActiveTab("diet");
        }
      }

      drawerToast.add({
        type: "error",
        title: message ?? error.message,
      });
    },
  });

  return (
    <Dialog>
      <DialogTrigger
        render={
          trigger ?? (
            <Button className="rounded-md">
              <IconPlus />
              <span>Add Product</span>
            </Button>
          )
        }
      />
      {/* Fits short and narrow screens: the fields scroll while the title, tabs
          and buttons stay in view */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-4 p-4 sm:gap-6 sm:p-6 sm:max-w-md">
        <DialogHeader className="border-b p-2 pr-10">
          <DialogTitle>Create your new Product</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Add a new cake, cupcake, or treat to your catalog.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="min-h-0 w-full"
        >
          <form.Subscribe selector={(state) => state.values}>
            {(values) => {
              const isOverviewValid = overviewSchema.safeParse(values).success;
              const isInventoryValid =
                inventorySchema.safeParse(values).success;
              const isDescriptionValid =
                descriptionSchema.safeParse(values).success;

              return (
                <TabsList className="mb-4 flex justify-start rounded-md">
                  <TabsTrigger value="overview">Overview</TabsTrigger>

                  <TabsTrigger value="inventory" disabled={!isOverviewValid}>
                    Inventory
                  </TabsTrigger>

                  <TabsTrigger
                    value="description"
                    disabled={!isOverviewValid || !isInventoryValid}
                  >
                    Description
                  </TabsTrigger>

                  <TabsTrigger
                    value="allergens"
                    disabled={
                      !isOverviewValid ||
                      !isInventoryValid ||
                      !isDescriptionValid
                    }
                  >
                    Allergens
                  </TabsTrigger>

                  <TabsTrigger
                    value="diet"
                    disabled={
                      !isOverviewValid ||
                      !isInventoryValid ||
                      !isDescriptionValid
                    }
                  >
                    Diet
                  </TabsTrigger>
                </TabsList>
              );
            }}
          </form.Subscribe>
          <form
            id="add-product-form"
            className="-mx-1 min-h-0 overflow-y-auto px-1 pb-1"
            onSubmit={(e) => {
              e.preventDefault();
              form.handleSubmit();
            }}
          >
            <TabsContent value="overview" className="rounded-md">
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
                <form.Field name="image">
                  {(field) => {
                    const isInvalid =
                      field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field className="w-full gap-1">
                        <FieldLabel htmlFor={field.name} className="gap-1">
                          Upload File{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          id={field.name}
                          name={field.name}
                          type="file"
                          ref={fileRef}
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) =>
                            field.handleChange(e.target.files?.[0])
                          }
                          className="rounded-md text-muted-foreground file:border-input file:text-foreground p-0 pr-3 italic file:mr-3 file:h-full file:border-0 file:border-r file:border-solid file:bg-transparent file:px-3 file:text-sm file:font-medium file:not-italic"
                        />
                        {isInvalid ? (
                          <FieldError errors={field.state.meta.errors} />
                        ) : (
                          <p className="text-muted-foreground text-xs">
                            Choose a file to upload.
                          </p>
                        )}
                      </Field>
                    );
                  }}
                </form.Field>
              </FieldGroup>
            </TabsContent>

            <TabsContent value="inventory" className="rounded-md">
              <FieldGroup>
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-2 items-start gap-3">
                    <form.Field name="stock">
                      {(field) => {
                        const isInvalid =
                          field.state.meta.isTouched &&
                          !field.state.meta.isValid;
                        return (
                          <Field data-invalid={isInvalid} className="gap-1">
                            <FieldLabel htmlFor={field.name} className="gap-1">
                              Stock Quantity{" "}
                              <span className="text-destructive">*</span>
                            </FieldLabel>
                            <Input
                              id={field.name}
                              name={field.name}
                              placeholder="4"
                              value={field.state.value}
                              onBlur={field.handleBlur}
                              inputMode="numeric"
                              onChange={(e) =>
                                field.handleChange(e.target.value)
                              }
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
                    <form.Field name="parStock">
                      {(field) => {
                        const isInvalid =
                          field.state.meta.isTouched &&
                          !field.state.meta.isValid;
                        return (
                          <Field data-invalid={isInvalid} className="gap-1">
                            <FieldLabel htmlFor={field.name} className="gap-1">
                              Par level{" "}
                              <span className="text-destructive">*</span>
                            </FieldLabel>
                            <Input
                              id={field.name}
                              name={field.name}
                              placeholder="20"
                              value={field.state.value}
                              onBlur={field.handleBlur}
                              inputMode="numeric"
                              onChange={(e) =>
                                field.handleChange(e.target.value)
                              }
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
                  <FieldDescription className="text-xs">
                    Par level is this product&apos;s full stock. It shows as Low
                    at half and Critical at a quarter.
                  </FieldDescription>
                </div>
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
                          placeholder="8"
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
            </TabsContent>
            <TabsContent value="description" className="rounded-md">
              <FieldGroup>
                <form.Field name="description">
                  {(field) => {
                    const isInvalid =
                      field.state.meta.isTouched && !field.state.meta.isValid;

                    const characterCount = field.state.value.length;
                    const maxLength = 500;

                    return (
                      <Field data-invalid={isInvalid} className="gap-1">
                        <FieldLabel htmlFor={field.name} className="gap-1">
                          Description{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>

                        <Textarea
                          id={field.name}
                          name={field.name}
                          placeholder="Describe your product..."
                          value={field.state.value}
                          onBlur={field.handleBlur}
                          onChange={(e) => field.handleChange(e.target.value)}
                          maxLength={maxLength}
                          aria-invalid={isInvalid}
                          className="min-h-32 resize-none rounded-md text-sm sm:min-h-56"
                        />

                        <div className="flex items-center justify-between">
                          {isInvalid ? (
                            <FieldError errors={field.state.meta.errors} />
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Describe your product in detail.
                            </span>
                          )}

                          <span className="text-xs text-muted-foreground">
                            {characterCount}/{maxLength}
                          </span>
                        </div>
                      </Field>
                    );
                  }}
                </form.Field>
              </FieldGroup>
            </TabsContent>
            {/* Allergens and Diet are optional: left blank, Sugar says the
                info isn't available yet */}
            <TabsContent value="allergens" className="rounded-md">
              <form.Field name="allergens">
                {(field) => (
                  <AllergensField
                    value={field.state.value}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            </TabsContent>
            <TabsContent value="diet" className="rounded-md">
              <form.Field name="dietTags">
                {(field) => (
                  <DietTagsField
                    value={field.state.value}
                    onChange={field.handleChange}
                  />
                )}
              </form.Field>
            </TabsContent>
          </form>
        </Tabs>
        <form.Subscribe selector={(state) => state.values}>
          {(values) => {
            const isOverviewValid = overviewSchema.safeParse(values).success;
            const isInventoryValid = inventorySchema.safeParse(values).success;
            const isDescriptionValid =
              descriptionSchema.safeParse(values).success;

            const isFormValid =
              isOverviewValid && isInventoryValid && isDescriptionValid;

            return (
              <DialogFooter>
                <Field orientation="horizontal">
                  {activeTab !== "overview" && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setActiveTab(
                          activeTab === "diet"
                            ? "allergens"
                            : activeTab === "allergens"
                              ? "description"
                              : activeTab === "description"
                                ? "inventory"
                                : "overview",
                        );
                      }}
                      className="rounded-md"
                    >
                      Back
                    </Button>
                  )}

                  {activeTab === "overview" && (
                    <Button
                      type="button"
                      disabled={!isOverviewValid}
                      onClick={() => setActiveTab("inventory")}
                      className="rounded-md"
                    >
                      Next
                      <IconArrowRight stroke={1.5} />
                    </Button>
                  )}

                  {activeTab === "inventory" && (
                    <Button
                      type="button"
                      disabled={!isInventoryValid}
                      onClick={() => setActiveTab("description")}
                      className="rounded-md"
                    >
                      Next
                      <IconArrowRight stroke={1.5} />
                    </Button>
                  )}

                  {activeTab === "description" && (
                    <Button
                      type="button"
                      disabled={!isDescriptionValid}
                      onClick={() => setActiveTab("allergens")}
                      className="rounded-md"
                    >
                      Next
                      <IconArrowRight stroke={1.5} />
                    </Button>
                  )}

                  {activeTab === "allergens" && (
                    <Button
                      type="button"
                      onClick={() => setActiveTab("diet")}
                      className="rounded-md"
                    >
                      Next
                      <IconArrowRight stroke={1.5} />
                    </Button>
                  )}

                  {activeTab === "diet" && (
                    <Button
                      type="submit"
                      form="add-product-form"
                      disabled={!isFormValid || mutation.isPending}
                      aria-busy={mutation.isPending}
                      className="rounded-md text-sm"
                    >
                      {mutation.isPending ? "Submiting.." : "Submit"}
                    </Button>
                  )}
                </Field>
              </DialogFooter>
            );
          }}
        </form.Subscribe>
      </DialogContent>
    </Dialog>
  );
}
