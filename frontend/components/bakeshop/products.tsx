"use client";

import { useState } from "react";
import Image from "next/image";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { peso } from "@/lib/products";
import { ProductDetailsDrawer } from "./products-details";
import { IconMaximize, IconShoppingBagPlus } from "@tabler/icons-react";
import type { ProductDetails } from "./products-details";
import { useProducts } from "@/hooks/use-products";

export const categories = [
  { value: "cakes", label: "Cakes" },
  { value: "cupcakes", label: "Cupcakes" },
  { value: "tarts", label: "Tarts" },
  { value: "seasonal", label: "Seasonal" },
];

type MainProps = {
  onAddToCart: (product: ProductDetails, source?: "card" | "drawer") => void;
  onBuyNow: (product: ProductDetails) => void;
};

export function Product({ onAddToCart, onBuyNow }: MainProps) {
  const { data: products } = useProducts();
  const [previewOpen, setPreviewOpen] = useState(false);

  const [preview, setPreview] = useState<{
    image: string;
    name: string;
  } | null>(null);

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

        {products && categories.map((category) => {
          const categoryProducts = products.filter(
            (product) => product.category === category.label,
          );

          return (
            <TabsContent key={category.value} value={category.value}>
              {categoryProducts.length === 0 ? (
                <div className="col-span-full flex min-h-[calc(100dvh-10rem)] flex-col items-center justify-center gap-3 text-center">
                  <Image
                    src="/images/empty-pastry-box.png"
                    alt=""
                    width={200}
                    loading="eager"
                    height={100}
                    className="h-auto w-56"
                  />
                  <p className="text-xs text-muted-foreground">
                    No treats in this category yet.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {categoryProducts.map((product) => {
                    const isSoldOut = product.stock <= 0;

                    return (
                      <Card
                        key={product.id}
                        className="min-w-0 overflow-hidden pt-0"
                      >
                        <div className="relative aspect-video bg-muted">
                          <Image
                            src={product.image}
                            alt={product.name}
                            fill
                            loading="eager"
                            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                            className="object-cover"
                          />

                          <Button
                            type="button"
                            variant="secondary"
                            size="icon-xs"
                            className="absolute right-3 bottom-3 rounded-full shadow-sm"
                            aria-label={`View full image of ${product.name}`}
                            onClick={() => {
                              setPreview({
                                image: product.image,
                                name: product.name,
                              });
                              setPreviewOpen(true);
                            }}
                          >
                            <IconMaximize className="size-4" stroke={1.5} />
                          </Button>
                        </div>

                        <CardHeader>
                          <CardAction>
                            <Badge
                              variant={isSoldOut ? "destructive" : "secondary"}
                            >
                              {isSoldOut ? "Sold out" : "In stock"}
                            </Badge>
                          </CardAction>

                          <CardTitle>{product.name}</CardTitle>

                          <p className="text-base font-semibold">
                            {peso.format(product.price)}
                          </p>

                          <CardDescription className="line-clamp-2 text-xs">
                            {product.description}
                          </CardDescription>

                          <p className="text-xs text-muted-foreground">
                            {product.sold} sold
                          </p>
                        </CardHeader>

                        <CardFooter className="mt-auto w-full px-4">
                          <div className="flex w-full min-w-0 items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="size-11 shrink-0 rounded-full"
                              aria-label={`Add ${product.name} to cart`}
                              disabled={isSoldOut}
                              onClick={() => onAddToCart(product, "card")}
                            >
                              <IconShoppingBagPlus
                                className="size-5"
                                stroke={1.5}
                              />
                            </Button>

                            <div className="min-w-0 flex-1">
                              <ProductDetailsDrawer
                                product={product}
                                onAddToCart={(selectedProduct) =>
                                  onAddToCart(selectedProduct, "drawer")
                                }
                                onBuyNow={onBuyNow}
                              />
                            </div>
                          </div>
                        </CardFooter>
                      </Card>
                    );
                  })}
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="w-fit max-w-[calc(100vw-2rem)] gap-3 overflow-hidden p-3 sm:max-w-[calc(100vw-2rem)]">
          <DialogTitle className="px-10 text-center">
            {preview?.name ?? "Image preview"}
          </DialogTitle>

          <DialogDescription className="sr-only">
            Full product image without cropping.
          </DialogDescription>

          {preview && (
            <Image
              src={preview.image}
              alt={preview.name}
              width={1600}
              height={1200}
              loading="eager"
              sizes="(min-width: 1024px) 80vw, 100vw"
              className="mx-auto block h-auto max-h-[75dvh] w-auto max-w-[calc(100vw-3.5rem)] rounded-lg object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
