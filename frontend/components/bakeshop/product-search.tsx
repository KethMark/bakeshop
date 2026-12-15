"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import {
  IconCake,
  IconChevronRight,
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

// Ideas for smart search, shown before the customer types
const suggestions = [
  "Chocolate cake for 10 under ₱1,500",
  "Something ube for my mom",
  "Eggless treats for a party",
];

// A best seller as a picture card, for the grid before the customer types
function ProductTile({
  product,
  onSelect,
}: {
  product: Product;
  onSelect: (product: Product) => void;
}) {
  return (
    <CommandItem
      value={`product-${product.id}`}
      keywords={[product.name, product.category]}
      onSelect={() => onSelect(product)}
      className="cursor-pointer flex-col items-stretch gap-2 rounded-xl p-2 data-selected:bg-accent [&>svg:last-child]:hidden"
    >
      <span className="relative isolate aspect-square w-full overflow-hidden rounded-lg bg-muted">
        <ProductImage
          src={product.image}
          alt=""
          sizes="140px"
          className="p-1.5"
        />
      </span>
      <span className="min-w-0 px-0.5">
        <span className="block truncate text-sm font-medium">
          {product.name}
        </span>
        <span className="block text-xs text-muted-foreground tabular-nums">
          {peso.format(product.price)}
          {product.stock <= 0 && (
            <span className="text-destructive"> · Sold out</span>
          )}
        </span>
      </span>
    </CommandItem>
  );
}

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
    <Command
      label="Search products"
      filter={matchEveryWord}
      className="**:data-[slot=command-input-wrapper]:p-2 **:data-[slot=command-input-wrapper]:pb-1 **:data-[slot=input-group]:h-12! **:data-[slot=input-group]:rounded-2xl **:data-[slot=input-group]:bg-muted"
    >
      <CommandInput
        value={search}
        onValueChange={(value) => {
          setSearch(value);
          aiSearch.reset();
        }}
        placeholder="Search treats or ask anything"
        className="text-base sm:text-sm"
      />

      {!query && (
        <div className="flex flex-wrap gap-2 px-3 pt-2">
          {quickLinks.map(({ href, label }) => (
            <ProductsLink
              key={href}
              href={href}
              onNavigate={() => onNavigate("")}
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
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
        className="mt-1 max-h-[min(30rem,62dvh)]"
      >
        {!query && (
          <CommandGroup
            heading="Try asking"
            className="**:[[cmdk-group-items]]:flex **:[[cmdk-group-items]]:flex-wrap **:[[cmdk-group-items]]:gap-2 **:[[cmdk-group-items]]:px-1"
          >
            {suggestions.map((suggestion) => (
              <CommandItem
                key={suggestion}
                value={`suggest-${suggestion}`}
                onSelect={() => {
                  setSearch(suggestion);
                  aiSearch.mutate(suggestion);
                }}
                className="cursor-pointer gap-1.5 rounded-full bg-brand-banner px-3 py-1.5 text-brand-caramel data-selected:bg-brand-banner data-selected:ring-2 data-selected:ring-brand-caramel/20 [&>svg:last-child]:hidden"
              >
                <IconSparkles className="size-4" stroke={1.5} />
                {suggestion}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {query && (
          <CommandGroup heading="Ask AI" forceMount>
            <CommandItem
              value="ai-search"
              forceMount
              disabled={aiSearch.isPending}
              onSelect={() => aiSearch.mutate(query)}
              className="cursor-pointer gap-3 border border-brand-caramel/15 bg-linear-to-r from-brand-banner to-background data-selected:border-brand-caramel/30 data-selected:from-brand-banner data-selected:bg-linear-to-r"
            >
              <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-background text-brand-caramel shadow-xs">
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
            {sorted.length > 0 && !query && (
              <CommandGroup
                heading="Best sellers"
                className="**:[[cmdk-group-items]]:grid **:[[cmdk-group-items]]:grid-cols-3 **:[[cmdk-group-items]]:gap-1 sm:**:[[cmdk-group-items]]:grid-cols-4"
              >
                {sorted.slice(0, 8).map((product) => (
                  <ProductTile
                    key={product.id}
                    product={product}
                    onSelect={openProduct}
                  />
                ))}
              </CommandGroup>
            )}
            {sorted.length > 0 && query && (
              <CommandGroup heading="Matching treats">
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
            className="cursor-pointer gap-3 rounded-xl border p-3 data-selected:border-brand-caramel/30 data-selected:bg-accent [&>svg:last-child]:hidden"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-banner text-brand-caramel">
              <IconCake className="size-5" stroke={1.5} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">Can’t find it?</span>
              <span className="block text-xs text-muted-foreground">
                Request a custom cake made just for you
              </span>
            </span>
            <IconChevronRight
              className="size-4 shrink-0 text-muted-foreground"
              stroke={1.5}
            />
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
        variant="outline"
        className="h-11 w-full justify-start gap-2.5 rounded-full bg-background pr-1.5 pl-4 font-normal text-muted-foreground shadow-[0_6px_20px_-12px_rgb(59_29_22/0.35)] hover:border-brand-caramel/30 hover:bg-background"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <IconSearch
          className="size-4.5 shrink-0 text-foreground/70"
          stroke={1.75}
        />
        <span className="flex-1 truncate text-left">
          Search treats or ask Sugar
        </span>
        <span className="flex items-center gap-1 rounded-full bg-brand-banner px-2.5 py-1 text-xs font-medium text-brand-caramel">
          <IconSparkles className="size-3.5" stroke={1.75} />
          AI
        </span>
      </Button>

      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search products"
        description="Find a treat by name, or describe what you need."
        className="top-4 sm:top-24 sm:max-w-xl"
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
