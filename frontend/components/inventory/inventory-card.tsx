"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { RestockDialog } from "./restock-dialog";
import { Product } from "@/lib/products";
import Image from "next/image";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categories } from "../bakeshop/products";

const MAX_STOCK = 20;
const REORDER_POINT = 10;

const statusStyles = {
  Good: {
    dot: "bg-emerald-600",
    text: "text-emerald-700",
    bar: "**:data-[slot=progress-indicator]:bg-emerald-600",
  },
  "Low stock": {
    dot: "bg-amber-500",
    text: "text-amber-600",
    bar: "**:data-[slot=progress-indicator]:bg-amber-500",
  },
  Critical: {
    dot: "bg-red-500",
    text: "text-red-600",
    bar: "**:data-[slot=progress-indicator]:bg-red-500",
  },
};

export function InventoryCards({ products }: { products: Product[] }) {
  return (
    <Tabs defaultValue="cakes" className="w-full">
      <TabsList className="mb-4">
        {categories.map((category) => (
          <TabsTrigger key={category.value} value={category.value}>
            {category.label}
          </TabsTrigger>
        ))}
      </TabsList>

      {categories.map((category) => {
        const categoryProducts = products.filter(
          (product) => product.category === category.label,
        );

        return (
          <TabsContent key={category.value} value={category.value}>
            {categoryProducts.length === 0 ? (
              <div className="flex min-h-[calc(80dvh-10rem)] flex-col items-center justify-center gap-3 text-center">
                <Image
                  src="/images/empty-inventory.png"
                  alt=""
                  width={200}
                  height={100}
                  loading="eager"
                  className="h-auto w-56"
                />

                <p className="text-xs text-muted-foreground">
                  No inventory items in this category yet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {categoryProducts.map((product) => {
                  const status =
                    product.stock <= REORDER_POINT / 2
                      ? "Critical"
                      : product.stock <= REORDER_POINT
                        ? "Low stock"
                        : "Good";

                  const style = statusStyles[status];

                  return (
                    <Card
                      key={product.id}
                      className="min-w-0 overflow-hidden rounded-2xl pt-0"
                    >
                      <div className="relative aspect-video bg-muted">
                        {product.image && (
                          <Image
                            src={product.image}
                            alt={product.name}
                            fill
                            loading="eager"
                            sizes="(min-width: 1280px) 33vw, (min-width: 640px) 50vw, 100vw"
                            className="object-cover"
                          />
                        )}
                      </div>

                      <CardContent className="flex flex-1 flex-col gap-4">
                        <div className="flex min-w-0 flex-col gap-1">
                          <span className="text-xs text-muted-foreground">
                            {product.category}
                          </span>

                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                            <span className="min-w-0 font-semibold wrap-anywhere">
                              {product.name}
                            </span>

                            <span className="whitespace-nowrap text-sm text-muted-foreground">
                              <span className="font-serif font-bold text-foreground tabular-nums">
                                {product.stock}
                              </span>{" "}
                              {product.stock === 1 ? "unit" : "units"}
                            </span>
                          </div>

                          <span
                            className={`flex items-center gap-2 text-xs ${style.text}`}
                          >
                            <span
                              className={`size-2 rounded-full ${style.dot}`}
                            />
                            {status}
                          </span>
                        </div>

                        <Progress
                          value={Math.min(
                            (product.stock / MAX_STOCK) * 100,
                            100,
                          )}
                          className={`mt-auto h-2 ${style.bar}`}
                        />

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-muted-foreground">
                            Reorder point · {REORDER_POINT} units
                          </span>

                          <RestockDialog name={product.name} id={product.id}/>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
