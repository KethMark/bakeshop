"use client";

import { useState } from "react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { peso } from "@/lib/products";
import { cn } from "@/lib/utils";
import { ProductDetailsDrawer } from "./products-details";
import { IconMaximize, IconShoppingBagPlus } from "@tabler/icons-react";
import type { ProductDetails } from "./products-details";
import type { CartItem } from "@/lib/cart";
import type { Product } from "@/lib/products";
import { Skeleton } from "@/components/ui/skeleton";

export const categories = [
  { value: "cakes", label: "Cakes" },
  { value: "cupcakes", label: "Cupcakes" },
  { value: "tarts", label: "Tarts" },
  { value: "seasonal", label: "Seasonal" },
];

type MainProps = {
  onAddToCart: (product: ProductDetails, source?: "card" | "drawer") => void;
  onBuyNow: (product: ProductDetails) => void;
  cartItems: CartItem[];
  products: Product[] | undefined;
};

function EmptyState({ message }: { message: string }) {
  return (
    <div className="col-span-full flex min-h-[calc(100dvh-10rem)] flex-col items-center justify-center gap-3 text-center">
      <Image
        src="/images/empty-pastry-box.png"
        alt=""
        width={200}
        loading="eager"
        height={100}
        className="h-auto w-56"
      />
      <p className="text-xs text-muted-foreground">{message}</p>
    </div>
  );
}

export function Product({
  onAddToCart,
  onBuyNow,
  cartItems,
  products,
}: MainProps) {
  const [previewOpen, setPreviewOpen] = useState(false);

  const [preview, setPreview] = useState<{
    image: string;
    name: string;
  } | null>(null);

  const [loadedImage, setLoadedImage] = useState<string | null>(null);

  const [detailsProduct, setDetailsProduct] = useState<Product | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  function openDetails(product: Product) {
    setDetailsProduct(product);
    setDetailsOpen(true);
  }

  function cannotAddToCart(product: Product) {
    const quantityInCart =
      cartItems.find((item) => item.product.id === product.id)?.quantity ?? 0;
    return quantityInCart >= product.stock;
  }

  function renderProductCard(product: Product) {
    const isSoldOut = product.stock <= 0;
    const cannotAdd = cannotAddToCart(product);

    return (
      <article
        key={product.id}
        className="group relative flex min-w-0 flex-col gap-3"
      >
        <div className="relative aspect-square overflow-hidden bg-muted">
          <Image
            src={product.image}
            alt={product.name}
            fill
            loading="eager"
            sizes="(min-width: 1024px) 224px, (min-width: 768px) 33vw, 50vw"
            className={cn(
              "object-cover transition-transform duration-300 group-hover:scale-[1.04]",
              isSoldOut && "opacity-60 grayscale",
            )}
          />

          <span
            className={cn(
              "pointer-events-none absolute top-2 left-2 z-10 rounded-full px-2 py-0.5 text-[10px] leading-4 font-medium",
              isSoldOut
                ? "bg-destructive text-white"
                : "bg-background/90 text-foreground",
            )}
          >
            {isSoldOut ? "Sold out" : "In stock"}
          </span>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute top-2 right-2 z-10 size-8 rounded-full bg-background/70 backdrop-blur-sm hover:bg-background/90"
            aria-label={`View full image of ${product.name}`}
            onClick={() => {
              setPreview({
                image: product.image,
                name: product.name,
              });
              setPreviewOpen(true);
            }}
          >
            <IconMaximize className="size-3.5" stroke={1.5} />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-2 bottom-2 z-10 size-8 rounded-full bg-background/70 backdrop-blur-sm hover:bg-background/90 disabled:opacity-40"
            aria-label={`Add ${product.name} to cart`}
            disabled={cannotAdd}
            onClick={() => onAddToCart(product, "card")}
          >
            <IconShoppingBagPlus className="size-4" stroke={1.5} />
          </Button>
        </div>

        <div className="pointer-events-none flex flex-col items-center gap-1 px-1 text-center">
          <h3 className="line-clamp-2 text-sm leading-snug font-medium">
            {product.name}
          </h3>

          <p className="text-base font-semibold tabular-nums">
            {peso.format(product.price)}
          </p>

          <p className="text-xs text-muted-foreground">{product.sold} sold</p>
        </div>

        {/* Covers the whole card; the icon buttons sit above it (z-10). */}
        <button
          type="button"
          className="absolute inset-0 cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={`View details of ${product.name}`}
          onClick={() => openDetails(product)}
        />
      </article>
    );
  }

  function renderProductGrid(items: Product[]) {
    return (
      <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4">
        {items.map(renderProductCard)}
      </div>
    );
  }

  return (
    <>
      <Tabs defaultValue="cakes" className="w-full px-1 py-2">
        <TabsList className="mb-4">
          {categories.map((category) => (
            <TabsTrigger key={category.value} value={category.value}>
              {category.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {products &&
          categories.map((category) => {
            const categoryProducts = products.filter(
              (product) => product.category === category.label,
            );

            return (
              <TabsContent key={category.value} value={category.value}>
                {categoryProducts.length === 0 ? (
                  <EmptyState message="No treats in this category yet." />
                ) : (
                  renderProductGrid(categoryProducts)
                )}
              </TabsContent>
            );
          })}
      </Tabs>

      <ProductDetailsDrawer
        product={detailsProduct}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        cannotAdd={detailsProduct ? cannotAddToCart(detailsProduct) : true}
        onAddToCart={(selectedProduct) =>
          onAddToCart(selectedProduct, "drawer")
        }
        onBuyNow={onBuyNow}
      />

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="w-fit max-w-[calc(100vw-2rem)] gap-3 overflow-hidden p-3 sm:max-w-[calc(100vw-2rem)]">
          <DialogTitle className="px-10 text-center">
            {preview?.name ?? "Image preview"}
          </DialogTitle>

          <DialogDescription className="sr-only">
            Full product image without cropping.
          </DialogDescription>

          {preview && (
            <div className="relative h-[60dvh] w-[calc(100vw-3.5rem)] max-w-3xl">
              {loadedImage !== preview.image && (
                <Skeleton className="absolute inset-0 rounded-lg" />
              )}

              <Image
                key={preview.image}
                src={preview.image}
                alt={preview.name}
                fill
                loading="eager"
                sizes="(min-width: 800px) 768px, 100vw"
                className="rounded-lg object-contain"
                onLoad={() => setLoadedImage(preview.image)}
                onError={() => setLoadedImage(preview.image)}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
