"use client";

import Image from "next/image";
import { IconDots, IconTrash } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { peso, Product } from "@/lib/products";
import { categories } from "../bakeshop/products";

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
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categoryProducts.map((product) => (
                  <Card
                    key={product.name}
                    className="min-w-0 overflow-hidden pt-0"
                  >
                    <div className="relative aspect-video bg-muted">
                      {product.image && (
                        <Image
                          src={product.image}
                          alt={product.name}
                          fill
                          loading="eager"
                          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                          className="object-cover"
                        />
                      )}
                    </div>

                    <CardHeader>
                      <CardAction>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label="More options"
                              >
                                <IconDots />
                              </Button>
                            }
                          />

                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() =>
                                console.log("delete", product.name)
                              }
                            >
                              <IconTrash stroke={1.5} />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </CardAction>

                      <CardTitle>{product.name}</CardTitle>

                      <p className="text-base font-semibold">
                        {peso.format(product.price)}
                      </p>

                      <CardDescription>{product.category}</CardDescription>

                      <p className="text-xs text-muted-foreground">
                        {product.sold} sold this week
                      </p>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
