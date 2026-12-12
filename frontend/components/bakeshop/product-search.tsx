"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import {
  IconCake,
  IconMessageChatbot,
  IconSearch,
  IconSparkles,
} from "@tabler/icons-react";

import { askSugar } from "@/components/sugar/sugar-launcher";
import { ProductSearchSkeleton } from "@/components/skeletons/product-search-skeleton";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { useProducts } from "@/hooks/use-products";
import { aiSearchProducts } from "@/lib/get-products";
import { categoryLinks, priceRanges, shopLinks } from "@/lib/product-filters";
import { peso, type Product } from "@/lib/products";
import { cn, matchEveryWord } from "@/lib/utils";
import { ProductImage } from "./product-image";
import { ProductsLink } from "./products-link";

// Shortcuts to the shop filters that already live in the URL. Like the
// menu links, they scroll down to the products.
const quickLinks = [
  ...categoryLinks.slice(0, 3),
  shopLinks[0],
  { href: `/?price=${priceRanges[1].value}`, label: priceRanges[1].label },
];

function ProductRow({
  product,
  note,
  onSelect,
}: {
  product: Product;
  note?: string;
  onSelect: (product: Product) => void;
}) {
  return (
    <CommandItem
      value={`product-${product.id}${note ? "-pick" : ""}`}
      keywords={[product.name, product.category]}
      forceMount={note !== undefined}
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
        <span className="block truncate font-medium">{product.name}</span>
        <span className="block text-xs text-muted-foreground">
          {note || product.category}
          {product.stock <= 0 && (
            <span className="text-destructive"> · Sold out</span>
          )}
        </span>
      </span>
      <CommandShortcut className="shrink-0 text-sm font-medium tracking-normal text-foreground tabular-nums">
        {peso.format(product.price)}
      </CommandShortcut>
    </CommandItem>
  );
}

function SearchResults({ onNavigate }: { onNavigate: (href: string) => void }) {
  const { data: products, isPending } = useProducts();
  const [search, setSearch] = useState("");
  const aiSearch = useMutation({ mutationFn: aiSearchProducts });

  const query = search.trim();
  const sorted = [...(products ?? [])].sort((a, b) => b.sold - a.sold);
  const picks = (aiSearch.data?.picks ?? []).flatMap((pick) => {
    const product = products?.find(({ id }) => id === pick.productId);
    return product ? [{ product, reason: pick.reason }] : [];
  });
  const openProduct = (product: Product) =>
    onNavigate(`/products/${product.id}`);

  return (
    <Command label="Search products" filter={matchEveryWord}>
      <CommandInput
        value={search}
        onValueChange={(value) => {
          setSearch(value);
          aiSearch.reset();
        }}
        placeholder="Search treats or describe what you need"
        className="text-base sm:text-sm"
      />

      {!query && (
        <div className="flex flex-wrap gap-2 px-3 pt-3">
          {quickLinks.map(({ href, label }) => (
            <ProductsLink
              key={href}
              href={href}
              onNavigate={() => onNavigate("")}
              className={cn(
                buttonVariants({ variant: "secondary", size: "sm" }),
                "rounded-full font-normal",
              )}
            >
              {label}
            </ProductsLink>
          ))}
        </div>
      )}

      <CommandList
        label="Products"
        className="mt-1 max-h-[min(26rem,55dvh)]"
      >
        {query && (
          <CommandGroup heading="Ask AI" forceMount>
            <CommandItem
              value="ai-search"
              forceMount
              disabled={aiSearch.isPending}
              onSelect={() => aiSearch.mutate(query)}
              className="cursor-pointer gap-3 data-selected:bg-accent"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-brand-banner text-brand-caramel">
                <IconSparkles className="size-5" stroke={1.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Smart search</span>
                <span className="block truncate text-xs text-muted-foreground">
                  Find treats for “{query}”
                </span>
              </span>
              <Badge variant="secondary" className="rounded-full">
                AI
              </Badge>
            </CommandItem>
            <CommandItem
              value="ask-sugar"
              forceMount
              onSelect={() => {
                onNavigate("");
                askSugar(query);
              }}
              className="cursor-pointer gap-3 data-selected:bg-accent"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted">
                <IconMessageChatbot className="size-5" stroke={1.5} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Ask Sugar</span>
                <span className="block truncate text-xs text-muted-foreground">
                  Chat about it, add to cart or order
                </span>
              </span>
            </CommandItem>
          </CommandGroup>
        )}

        {aiSearch.isPending && (
          <CommandGroup heading="Sugar is picking treats…" forceMount>
            <ProductSearchSkeleton rows={3} label="Sugar is picking treats" />
          </CommandGroup>
        )}

        {aiSearch.data && (
          <CommandGroup
            heading={aiSearch.data.summary || "Sugar's picks"}
            forceMount
          >
            {picks.map(({ product, reason }) => (
              <ProductRow
                key={product.id}
                product={product}
                note={reason}
                onSelect={openProduct}
              />
            ))}
          </CommandGroup>
        )}

        {aiSearch.isError && (
          <p role="alert" className="px-3 py-2 text-sm text-muted-foreground">
            {aiSearch.error.message}
          </p>
        )}

        {isPending ? (
          <ProductSearchSkeleton />
        ) : (
          <>
            {!products && (
              <p role="alert" className="px-3 py-6 text-center text-sm">
                Could not load our treats.
              </p>
            )}
            {sorted.length > 0 && (
              <CommandGroup heading={query ? "Matching treats" : "Best sellers"}>
                {sorted.map((product) => (
                  <ProductRow
                    key={product.id}
                    product={product}
                    onSelect={openProduct}
                  />
                ))}
              </CommandGroup>
            )}
          </>
        )}

        <CommandGroup forceMount>
          <CommandItem
            value="custom-cake"
            forceMount
            onSelect={() => onNavigate("/custom-cake")}
            className="cursor-pointer gap-3 text-muted-foreground data-selected:bg-accent"
          >
            <IconCake className="size-5" stroke={1.5} />
            Can’t find it? Request a custom cake
          </CommandItem>
        </CommandGroup>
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
        description="Find a treat by name, or describe what you need."
        className="top-4 sm:top-24 sm:max-w-lg"
      >
        <SearchResults
          onNavigate={(href) => {
            setOpen(false);
            if (href) router.push(href);
          }}
        />
      </CommandDialog>
    </>
  );
}
