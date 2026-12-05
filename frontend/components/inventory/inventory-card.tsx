"use client";

import React from "react";
import Link from "next/link";
import { IconCircleCheck, IconPackage } from "@tabler/icons-react";

import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { categories } from "@/lib/product-filters";
import { categoryWords, type Product } from "@/lib/products";
import { byUrgency, stockLevel, type StockLevel } from "@/lib/stock-status";
import { cn } from "@/lib/utils";
import { InventoryItem } from "./inventory-item";

type TrackedProduct = { product: Product; level: StockLevel };

const RESTOCK_TAB = "restock";

export function InventoryCards({ products }: { products: Product[] }) {
  const tracked: TrackedProduct[] = products.map((product) => ({
    product,
    level: stockLevel(product),
  }));

  const needsRestock = tracked
    .filter(({ level }) => level.needsRestock)
    .sort((a, b) => byUrgency(a.level, b.level));

  const [tab, setTab] = React.useState(() =>
    needsRestock.length > 0 ? RESTOCK_TAB : categories[0].value,
  );

  return (
    <Tabs value={tab} onValueChange={setTab} className="w-full">
      {/* Scrolls sideways on small screens instead of cutting off tabs */}
      <TabsList className="mb-4 max-w-full justify-start overflow-x-auto scrollbar-none">
        <TabsTrigger value={RESTOCK_TAB}>
          Needs restock
          {needsRestock.length > 0 && (
            <span className="rounded-full bg-red-600 px-1.5 text-[0.7rem] leading-4 font-medium text-white tabular-nums">
              {needsRestock.length}
            </span>
          )}
        </TabsTrigger>
        {categories.map((category) => (
          <TabsTrigger key={category.value} value={category.value}>
            {category.label}
          </TabsTrigger>
        ))}
      </TabsList>

      <TabsContent value={RESTOCK_TAB}>
        {needsRestock.length === 0 ? (
          <EmptyBanner
            icon={<IconCircleCheck stroke={1.5} />}
            title="Everything is stocked up"
            description="Nothing is low, out of stock, or selling fast right now."
          />
        ) : (
          <InventoryGrid items={needsRestock} />
        )}
      </TabsContent>

      {categories.map((category) => {
        const items = tracked.filter(
          ({ product }) => product.category === category.label,
        );

        return (
          <TabsContent key={category.value} value={category.value}>
            {items.length === 0 ? (
              <EmptyBanner
                icon={<IconPackage stroke={1.5} />}
                title={`No ${categoryWords[category.label].plural} to track yet`}
                description="Products you add show here so you can manage their stock."
                action={
                  <Link
                    href="/admin/products"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "rounded-full",
                    )}
                  >
                    Go to Products
                  </Link>
                }
              />
            ) : (
              <InventoryGrid items={items} />
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}

function InventoryGrid({ items }: { items: TrackedProduct[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:grid-cols-4">
      {items.map(({ product, level }) => (
        <InventoryItem key={product.id} product={product} level={level} />
      ))}
    </div>
  );
}