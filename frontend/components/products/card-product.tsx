"use client";

import Image from "next/image";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Product } from "@/lib/products";
import { Price } from "../bakeshop/product-card";
import { ProductImage } from "../bakeshop/product-image";
import { categories } from "../bakeshop/products";
import { DeleteProduct } from "./delete-product";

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
              <div className="flex min-h-[calc(80dvh-10rem)] flex-col items-center justify-center gap-3 text-center">
                <Image
                  src="/images/empty-pastry-box.png"
                  alt=""
                  width={200}
                  height={100}
                  loading="eager"
                  className="h-auto w-56"
                />
                <p className="text-xs text-muted-foreground">
                  No treats in this category yet.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
                {categoryProducts.map((product) => (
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
                    <Price value={product.price} />

                    <div className="mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <p>{product.category}</p>
                      <p>{product.sold} sold this week</p>
                    </div>

                    <div className="absolute top-3 right-3">
                      <DeleteProduct id={product.id} name={product.name} />
                    </div>
                  </article>
                ))}
              </div>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
