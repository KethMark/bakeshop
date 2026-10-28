import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { IconPackage } from "@tabler/icons-react";
import { RestockDialog } from "./restock-dialog";

// Mock data: this is the shape the backend should return.
const products = [
  { name: "Strawberry Dream", category: "Cakes", stock: 20 },
  { name: "Chocolate Ganache", category: "Cakes", stock: 20 },
  { name: "Vanilla Bean Cupcake", category: "Cupcakes", stock: 20 },
  { name: "Berry Celebration", category: "Cakes", stock: 2 },
  { name: "Lemon Meringue Tart", category: "Tarts", stock: 10 },
];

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

export function InventoryCards() {
  return (
    <div className="grid grid-cols-1 gap-4 px-4 sm:grid-cols-2 xl:grid-cols-2">
      {products.map((product) => {
        const status =
          product.stock <= REORDER_POINT / 2
            ? "Critical"
            : product.stock <= REORDER_POINT
              ? "Low stock"
              : "Good";
        const style = statusStyles[status];

        return (
          <Card key={product.name} className="rounded-2xl">
            <CardContent className="flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                  <IconPackage className="size-6" stroke={1.5} />
                <span className="font-serif text-2xl font-bold tabular-nums">
                  {product.stock}
                  <span className="ml-1 text-sm font-normal text-muted-foreground">
                    units
                  </span>
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">
                  {product.category}
                </span>
                <span className="font-semibold">{product.name}</span>
                <span
                  className={`flex items-center gap-2 text-xs ${style.text}`}
                >
                  <span className={`size-2 rounded-full ${style.dot}`} />
                  {status}
                </span>
              </div>

              <Progress
                value={Math.min((product.stock / MAX_STOCK) * 100, 100)}
                className={`h-2 ${style.bar}`}
              />

              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  Reorder point · {REORDER_POINT} units
                </span>
                <RestockDialog name={product.name} />
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
