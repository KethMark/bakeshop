"use client";

import { Progress } from "@/components/ui/progress";
import { RestockDialog } from "./restock-dialog";
import { Product } from "@/lib/products";
import Image from "next/image";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProductImage } from "../bakeshop/product-image";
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
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
                {categoryProducts.map((product) => {
                  const status =
                    product.stock <= REORDER_POINT / 2
                      ? "Critical"
                      : product.stock <= REORDER_POINT
                        ? "Low stock"
                        : "Good";

                  const style = statusStyles[status];

                  return (
                    <article
                      key={product.id}
                      className="group relative flex min-w-0 flex-col"
                    >
                      <div className="relative isolate aspect-square overflow-hidden rounded-lg bg-muted">
                        {product.image && (
                          <ProductImage
                            src={product.image}
                            alt={product.name}
                            loading="eager"
                            sizes="(min-width: 1536px) 400px, (min-width: 1024px) 300px, 50vw"
                            className="p-[12%] transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-1.5 motion-safe:group-hover:scale-105"
                          />
                        )}
                      </div>

                      <h3
                        title={product.name}
                        className="mt-3 line-clamp-2 text-sm font-semibold wrap-anywhere sm:text-base xl:line-clamp-1"
                      >
                        {product.name}
                      </h3>
                      <p className="text-lg tabular-nums">
                        {product.stock}{" "}
                        <span className="text-sm">
                          {product.stock === 1 ? "unit" : "units"}
                        </span>
                      </p>

                      <div className="mt-auto flex flex-col gap-3 pt-2 text-xs">
                        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                          <span className="text-muted-foreground">
                            {product.category}
                          </span>
                          <span
                            className={`flex items-center gap-2 ${style.text}`}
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
                          className={`h-2 ${style.bar}`}
                        />

                        <span className="text-muted-foreground">
                          Reorder point · {REORDER_POINT} units
                        </span>
                      </div>

                      <div className="absolute top-3 right-3">
                        <RestockDialog name={product.name} id={product.id} />
                      </div>
                    </article>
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
