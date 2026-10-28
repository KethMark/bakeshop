"use client";

import Image from "next/image";
import { IconDots, IconTrash } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ProductCards({
  products,
}: {
  products: {
    name: string;
    category: string;
    price: string;
    sold: number;
    image?: string;
  }[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((product) => (
        <Card key={product.name} className="gap-4 p-4">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-muted">
            {product.image && (
              <Image
                src={product.image}
                alt={product.name}
                fill
                className="object-cover"
              />
            )}
          </div>

          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-semibold">{product.name}</h3>
              <p className="text-xs text-muted-foreground">
                {product.category}
              </p>
            </div>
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
                  onClick={() => console.log("delete", product.name)} 
                >
                  <IconTrash stroke={1.5} />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="flex items-center justify-between border-t pt-4">
            <span className="font-serif text-xl font-semibold">
              {product.price}
            </span>
            <span className="text-xs text-muted-foreground">
              {product.sold} sold this week
            </span>
          </div>
        </Card>
      ))}
    </div>
  );
}