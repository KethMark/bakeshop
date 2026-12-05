import { IconFlame } from "@tabler/icons-react";

import { ProductImage } from "@/components/bakeshop/product-image";
import { Progress } from "@/components/ui/progress";
import type { Product } from "@/lib/products";
import {
  daysLeftLabel,
  type StockLevel,
  type StockStatus,
} from "@/lib/stock-status";
import { cn } from "@/lib/utils";
import { RestockDialog } from "./restock-dialog";

const statusStyles: Record<
  StockStatus,
  { dot: string; text: string; bar: string }
> = {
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
  "Out of stock": {
    dot: "bg-red-700",
    text: "text-red-700",
    bar: "**:data-[slot=progress-indicator]:bg-red-700",
  },
};

type InventoryItemProps = {
  product: Product;
  level: StockLevel;
};

export function InventoryItem({ product, level }: InventoryItemProps) {
  const style = statusStyles[level.status];

  return (
    <article className="group relative flex min-w-0 flex-col">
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

      {level.sellingFast && (
        <span className="absolute top-3 left-3 flex items-center gap-1 rounded-full bg-background px-2 py-1 text-xs font-medium text-orange-600 shadow-sm">
          <IconFlame className="size-3.5" stroke={1.75} />
          Selling fast
        </span>
      )}

      <div className="absolute top-3 right-3">
        <RestockDialog product={product} />
      </div>

      <h3
        title={product.name}
        className="mt-3 line-clamp-2 text-sm font-semibold wrap-anywhere sm:text-base xl:line-clamp-1"
      >
        {product.name}
      </h3>
      <p className="text-lg tabular-nums">
        {product.stock}{" "}
        <span className="text-sm">{product.stock === 1 ? "unit" : "units"}</span>{" "}
        <span className="text-sm text-muted-foreground">
          of {product.parStock}
        </span>
      </p>

      <div className="mt-auto flex flex-col gap-3 pt-2 text-xs">
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
          <span className="text-muted-foreground">{product.category}</span>
          <span className={cn("flex items-center gap-2", style.text)}>
            <span className={cn("size-2 rounded-full", style.dot)} />
            {level.status}
          </span>
        </div>

        <Progress
          value={level.percent}
          aria-label={`${product.name} stock`}
          className={cn("h-2", style.bar)}
        />

        <span className="text-muted-foreground">
          {product.soldThisWeek > 0
            ? `${product.soldThisWeek} sold this week`
            : "No orders this week"}
          {level.daysLeft !== null && ` · ${daysLeftLabel(level.daysLeft)}`}
        </span>
      </div>
    </article>
  );
}