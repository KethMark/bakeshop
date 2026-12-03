"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconSearch } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { useProducts } from "@/hooks/use-products";
import { peso, type Product } from "@/lib/products";
import { ProductImage } from "./product-image";

function matchEveryWord(
  _value: string,
  search: string,
  keywords: string[] = [],
) {
  const text = keywords.join(" ").toLowerCase();
  const words = search.toLowerCase().trim().split(/\s+/);

  return words.every((word) => text.includes(word)) ? 1 : 0;
}

function SearchResults({
  onSelect,
}: {
  onSelect: (product: Product) => void;
}) {
  const { data: products, isPending } = useProducts();

  const emptyMessage = isPending
    ? "Loading treats…"
    : products
      ? "No treats found."
      : "Could not load our treats.";

  const sorted = [...(products ?? [])].sort((a, b) => b.sold - a.sold);

  return (
    <Command label="Search products" filter={matchEveryWord}>
      <CommandInput
        placeholder="Search by name or category"
        className="text-base sm:text-sm"
      />
      <CommandList
        label="Products"
        className="mt-1 max-h-[min(24rem,50dvh)]"
      >
        <CommandEmpty>{emptyMessage}</CommandEmpty>
        {sorted.length > 0 && (
          <CommandGroup heading="Treats">
            {sorted.map((product) => (
              <CommandItem
                key={product.id}
                value={String(product.id)}
                keywords={[product.name, product.category]}
                onSelect={() => onSelect(product)}
                className="cursor-pointer gap-3 data-selected:bg-accent"
              >
                <span className="relative isolate size-12 shrink-0 overflow-hidden rounded-lg bg-muted">
                  <ProductImage
                    src={product.image}
                    alt=""
                    sizes="48px"
                    className="p-1"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {product.name}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {product.category}
                    {product.stock <= 0 && (
                      <span className="text-destructive"> · Sold out</span>
                    )}
                  </span>
                </span>
                <CommandShortcut className="shrink-0 text-sm font-medium tracking-normal text-foreground tabular-nums">
                  {peso.format(product.price)}
                </CommandShortcut>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  );
}

export function ProductSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="h-10 w-full justify-between rounded-full px-4 font-normal text-muted-foreground"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        Search treats
        <IconSearch className="size-4.5" stroke={1.5} />
      </Button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search products"
        description="Find a treat by name or category."
        className="top-4 sm:top-24 sm:max-w-lg"
      >
        <SearchResults
          onSelect={(product) => {
            setOpen(false);
            router.push(`/products/${product.id}`);
          }}
        />
      </CommandDialog>
    </>
  );
}
