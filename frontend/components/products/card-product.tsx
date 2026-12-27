"use client";

import { IconPlus } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Category, Product } from "@/lib/products";
import { Price, RegularPrice } from "../bakeshop/product-card";
import { ProductImage } from "../bakeshop/product-image";
import { categories } from "../bakeshop/products";
import { AddProduct } from "./add-product";
import { ProductOptions } from "./product-options";
import { EmptyBanner } from "../bakeshop/empty-banner";
import { Paged } from "../customers/paged-list";

const emptyWords: Record<Category, { plural: string; one: string }> = {
  Cakes: { plural: "cakes", one: "a cake" },
  Cupcakes: { plural: "cupcakes", one: "a cupcake" },
  Tarts: { plural: "tarts", one: "a tart" },
  Seasonal: { plural: "seasonal treats", one: "a seasonal treat" },
};

export function ProductCards({ products }: { products: Product[] }) {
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
              <EmptyBanner
                title={`No ${emptyWords[category.label].plural} yet`}
                description="Products you add here show in the shop right away."
                action={
                  // Opens the Add product dialog with this category chosen
                  <AddProduct
                    category={category.label}
                    trigger={
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                      >
                        <IconPlus data-icon="inline-start" />
                        Add {emptyWords[category.label].one}
                      </Button>
                    }
                  />
                }
              />
            ) : (
              // 12 a page fills the 2, 3 and 4 column grids evenly
              <Paged
                items={categoryProducts}
                label={emptyWords[category.label].plural}
                pageSize={12}
              >
                {(pageProducts) => (
                  <div className="mb-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
                    {pageProducts.map((product) => (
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
                        <div className="flex flex-wrap items-baseline gap-x-1.5">
                          <Price value={product.price} />
                          <RegularPrice sale={product.sale} />
                        </div>

                        <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <p>{product.category}</p>
                          <p>{product.soldThisWeek} sold this week</p>
                        </div>

                        <div className="absolute top-3 right-3">
                          <ProductOptions product={product} />
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </Paged>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
