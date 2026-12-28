"use client";

import React from "react";
import { IconDots, IconPencil, IconTrash } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Product } from "@/lib/products";
import { DeleteProductDialog } from "./delete-product";
import { EditProductDialog } from "./edit-product";

// The "…" menu on an admin product card: Edit and Delete
export function ProductOptions({ product }: { product: Product }) {
  const [editOpen, setEditOpen] = React.useState(false);
  // A new key each time Edit opens, so the form starts from saved values
  const [editKey, setEditKey] = React.useState(0);
  const [deleteOpen, setDeleteOpen] = React.useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-full bg-background shadow-sm hover:bg-background"
              aria-label={`Options for ${product.name}`}
            >
              <IconDots />
            </Button>
          }
        />
        <DropdownMenuContent align="end">
          <DropdownMenuGroup>
            <DropdownMenuItem
              onClick={() => {
                setEditKey((key) => key + 1);
                setEditOpen(true);
              }}
            >
              <IconPencil stroke={1.5} />
              Edit
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <IconTrash stroke={1.5} />
              Delete
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditProductDialog
        key={editKey}
        product={product}
        open={editOpen}
        setOpen={setEditOpen}
      />
      <DeleteProductDialog
        id={product.id}
        name={product.name}
        open={deleteOpen}
        setOpen={setDeleteOpen}
      />
    </>
  );
}
