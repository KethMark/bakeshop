"use client";

import { useState, type ReactNode } from "react";
import { IconChevronDown } from "@tabler/icons-react";
import { z } from "zod";

import { promoSlide, PromoSlide } from "@/components/bakeshop/hero";
import { formatPrice } from "@/components/bakeshop/product-card";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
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
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { drawerToast } from "@/components/ui/toast";
import { productApiIssues } from "@/lib/admin-products";
import { categories, type Category, type Product } from "@/lib/products";
import {
  promoSchema,
  useSavePromo,
  withDiscount,
  type Promo,
} from "@/lib/promos";
import { matchEveryWord } from "@/lib/utils";

type Values = Omit<Promo, "id" | "productId" | "discount"> & {
  productId: number | null;
  discount: number | null;
};
type Errors = Partial<Record<keyof Values, string[]>>;

type PromoFormDialogProps = {
  products: Product[];
  // Editing this promo; null adds a new one
  id: number | null;
  // What the form starts with: the promo to edit, or to run again
  initial?: Promo;
  open: boolean;
  setOpen: (open: boolean) => void;
};

// New promo and Edit promo, with the banner slide shown as it's filled in.
// The parent remounts it on each open (via key), so it starts from the saved
// promo every time.
export function PromoFormDialog({
  products,
  id,
  initial,
  open,
  setOpen,
}: PromoFormDialogProps) {
  const savePromo = useSavePromo(id);
  const [errors, setErrors] = useState<Errors>({});
  const [values, setValues] = useState<Values>(() => ({
    category: initial?.category ?? null,
    productId: initial?.productId ?? null,
    discount: initial?.discount || null,
    headline: initial?.headline ?? "",
    highlight: initial?.highlight ?? "",
    label: initial?.label ?? "",
    text: initial?.text ?? "",
    buttonText: initial?.buttonText ?? "Order now",
    // Running a promo again starts today, with a new end date to pick
    startsOn:
      (id !== null && initial?.startsOn) ||
      new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" }),
    endsOn: (id !== null && initial?.endsOn) || null,
  }));

  const discount = values.discount ?? 0;
  const slide =
    values.productId !== null &&
    promoSlide(
      {
        ...values,
        id: 0,
        productId: values.productId,
        discount,
        label: values.label || "Small label",
        headline: values.headline || "Your headline",
        text: values.text || "Your short text",
      },
      products.map((product) => withDiscount(product, discount)),
    );

  // Changing a field clears its error
  function update(changes: Partial<Values>) {
    setValues((current) => ({ ...current, ...changes }));
    setErrors((current) => ({
      ...current,
      ...Object.fromEntries(Object.keys(changes).map((name) => [name, []])),
    }));
  }

  // The photo starts as the category's best seller
  function pickCategory(category: Category) {
    const [best] = products
      .filter((product) => product.category === category && product.stock > 0)
      .sort((a, b) => b.sold - a.sold);
    update({ category, productId: best?.id ?? null });
  }

  async function save() {
    const result = promoSchema.safeParse(values);
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    setErrors({});

    try {
      await drawerToast.promise(savePromo.mutateAsync(result.data), {
        loading: { title: "Saving promo..." },
        success: { title: "Promo saved." },
        error: (error: unknown) => ({
          title:
            productApiIssues(error).message ??
            "Could not save the promo. Please try again.",
        }),
      });
      setOpen(false);
    } catch (error) {
      setErrors(
        Object.fromEntries(
          productApiIssues(error).issues.map(({ field, message }) => [
            field,
            [message],
          ]),
        ),
      );
    }
  }

  // A label, its input and its error
  function field(
    name: keyof Values,
    label: string,
    input: (props: { id: string; "aria-invalid": boolean }) => ReactNode,
    hint?: string,
  ) {
    const error = errors[name]?.[0];
    return (
      <Field data-invalid={!!error} className="gap-1.5">
        <FieldLabel htmlFor={`promo-${name}`}>{label}</FieldLabel>
        {input({ id: `promo-${name}`, "aria-invalid": !!error })}
        {error ? (
          <FieldError>{error}</FieldError>
        ) : (
          hint && (
            <FieldDescription className="text-xs">{hint}</FieldDescription>
          )
        )}
      </Field>
    );
  }

  function textField(
    name: "headline" | "highlight" | "label" | "buttonText",
    label: string,
    maxLength: number,
    placeholder: string,
  ) {
    return field(name, label, (props) => (
      <Input
        {...props}
        value={values[name]}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => update({ [name]: event.target.value })}
        className="rounded-md"
      />
    ));
  }

  const product = products.find(({ id }) => id === values.productId);
  const discounted = product && withDiscount(product, discount);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!savePromo.isPending) setOpen(nextOpen);
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-5 rounded-2xl p-5 sm:max-w-lg sm:p-7 lg:max-w-5xl">
        <DialogHeader className="gap-1 pr-10">
          <DialogTitle className="text-xl">
            {id === null ? "New promo" : "Edit promo"}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Lowers the price and shows first in the home page banner.
          </DialogDescription>
        </DialogHeader>

        <form
          id="promo-form"
          noValidate
          className="-mx-1 grid min-h-0 grid-cols-1 content-start gap-6 overflow-y-auto px-1 pb-1 lg:grid-cols-[minmax(0,1fr)_35rem] lg:gap-8"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <p id="promo-kind" className="text-sm font-medium">
                What to promote
              </p>
              <Tabs
                value={values.category ? "category" : "product"}
                onValueChange={(kind) =>
                  kind === "category"
                    ? pickCategory("Seasonal")
                    : update({ category: null })
                }
              >
                <TabsList aria-labelledby="promo-kind" className="w-full">
                  <TabsTrigger value="product">Product</TabsTrigger>
                  <TabsTrigger value="category">Category</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {values.category &&
              field("category", "Category", (props) => (
                <Select
                  value={values.category}
                  onValueChange={(category) =>
                    category && pickCategory(category)
                  }
                >
                  <SelectTrigger {...props} className="w-full rounded-md">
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
              ))}

            {field(
              "productId",
              values.category ? "Photo" : "Product",
              (props) => (
                <ProductPicker
                  {...props}
                  products={products.filter(
                    ({ category }) =>
                      !values.category || category === values.category,
                  )}
                  value={values.productId}
                  onChange={(productId) => update({ productId })}
                />
              ),
              values.category
                ? "Starts with the category's best seller. Pick any treat in it."
                : undefined,
            )}

            {field(
              "discount",
              "Discount (% off)",
              (props) => (
                <Input
                  {...props}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={90}
                  value={values.discount ?? ""}
                  placeholder="e.g. 20"
                  onChange={(event) =>
                    update({
                      discount: event.target.value
                        ? Number(event.target.value)
                        : null,
                    })
                  }
                  className="rounded-md"
                />
              ),
              values.category
                ? `Every treat in ${values.category} gets this discount.`
                : discounted?.sale
                  ? `${formatPrice(discounted.sale.regularPrice)} becomes ${formatPrice(discounted.price)}.`
                  : undefined,
            )}

            {textField(
              "headline",
              "Headline",
              60,
              "e.g. Ring in 2027 with gold",
            )}
            <div className="grid grid-cols-2 items-start gap-3">
              {textField("highlight", "Words in red", 60, "e.g. with gold")}
              {textField("label", "Small label", 24, "e.g. New Year special")}
            </div>
            {field("text", "Short text", (props) => (
              <Textarea
                {...props}
                value={values.text}
                maxLength={120}
                placeholder="e.g. Chocolate cake with gold leaf, ready for your Media Noche table."
                onChange={(event) => update({ text: event.target.value })}
                className="min-h-16 resize-none rounded-md text-sm"
              />
            ))}
            {textField("buttonText", "Button text", 20, "e.g. Order yours")}
            <div className="grid grid-cols-2 items-start gap-3">
              {field("startsOn", "Starts", (props) => (
                <Input
                  {...props}
                  type="date"
                  value={values.startsOn}
                  onChange={(event) => update({ startsOn: event.target.value })}
                  className="rounded-md"
                />
              ))}
              {field("endsOn", "Ends (optional)", (props) => (
                <Input
                  {...props}
                  type="date"
                  min={values.startsOn}
                  value={values.endsOn ?? ""}
                  onChange={(event) =>
                    update({ endsOn: event.target.value || null })
                  }
                  className="rounded-md"
                />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Preview</p>
            {slide ? (
              // The real slide, made smaller. Its links don't work here.
              <div inert className="overflow-hidden rounded-xl border">
                <div className="[zoom:0.6] md:w-190 lg:w-233">
                  <PromoSlide slide={slide} heading="h2" active={false} />
                </div>
              </div>
            ) : (
              <p className="grid min-h-40 place-items-center rounded-xl bg-brand-banner p-4 text-center text-muted-foreground">
                {values.productId === null
                  ? "Pick a product to see the banner."
                  : "Sold out, so the banner skips this promo until it's restocked."}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {values.category
                ? `The price is the lowest in the category. The button opens the shop with only ${values.category}.`
                : "The photo and price come from the product. The button opens its page."}
            </p>
          </div>
        </form>

        <DialogFooter className="flex-row items-center justify-end border-t pt-4">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="rounded-md"
            disabled={savePromo.isPending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="promo-form"
            size="lg"
            className="rounded-md max-sm:flex-1"
            disabled={savePromo.isPending}
            aria-busy={savePromo.isPending}
          >
            {savePromo.isPending ? "Saving..." : "Save promo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// A searchable list of products
function ProductPicker({
  products,
  value,
  onChange,
  ...props
}: {
  id: string;
  "aria-invalid": boolean;
  products: Product[];
  value: number | null;
  onChange: (id: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = products.find(({ id }) => id === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        {...props}
        className="flex h-8 w-full min-w-0 items-center gap-2 rounded-md border border-transparent bg-input/50 px-3 text-left text-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive"
      >
        <span
          className={
            chosen
              ? "min-w-0 flex-1 truncate"
              : "min-w-0 flex-1 truncate text-muted-foreground"
          }
        >
          {chosen?.name ?? "Pick a product"}
        </span>
        <IconChevronDown
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--anchor-width) min-w-64 rounded-2xl p-2"
      >
        <Command filter={matchEveryWord} className="rounded-xl p-0">
          <CommandInput
            autoFocus
            placeholder="Search products"
            className="text-base sm:text-sm"
          />
          <CommandList className="mt-1 max-h-[min(16rem,40dvh)]">
            <CommandEmpty>No product found.</CommandEmpty>
            <CommandGroup>
              {products.map((product) => (
                <CommandItem
                  key={product.id}
                  value={String(product.id)}
                  keywords={[product.name]}
                  data-checked={product.id === value}
                  onSelect={() => {
                    onChange(product.id);
                    setOpen(false);
                  }}
                  className="cursor-pointer"
                >
                  {product.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
