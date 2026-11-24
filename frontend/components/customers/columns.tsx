"use client";

import { createColumnHelper } from "@tanstack/react-table";
import { IconDotsVertical } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { type DataTableFeatures } from "../data-table/data-table-features";
import { DragHandle } from "../data-table/data-table-drag-handle";
import { type Customer } from "./schema";

const columnHelper = createColumnHelper<DataTableFeatures, Customer>();

export const customerColumns = columnHelper.columns([
  columnHelper.display({
    id: "drag",
    header: () => null,
    cell: ({ row }) => <DragHandle id={row.original.id} />,
  }),

  columnHelper.accessor("name", {
    header: "Name",
    cell: ({ row }) => <div className="font-medium">{row.original.name}</div>,
    enableHiding: false,
  }),

  columnHelper.accessor("orders", {
    header: "Orders",
    cell: ({ row }) => <div>{row.original.orders}</div>,
  }),

  columnHelper.accessor("totalSpent", {
    header: "Total spent",
    cell: ({ row }) => <div>{row.original.totalSpent}</div>,
  }),

  columnHelper.accessor("createdAt", {
    header: "Created at",
    cell: ({ row }) => (
      <div>
        {new Date(row.original.createdAt).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        })}
      </div>
    ),
  }),

  columnHelper.accessor("address", {
    header: "Address",
    cell: ({ row }) => (
      <div className="max-w-80 truncate" title={row.original.address}>
        {row.original.address}
      </div>
    ),
  }),

  columnHelper.display({
    id: "actions",
    header: () => null,
    cell: ({ row }) => {
      const customer = row.original;

      return (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground data-popup-open:bg-muted"
              />
            }
          >
            <IconDotsVertical />
            <span className="sr-only">Open menu for {customer.name}</span>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => console.log("view", customer.id)}>
              View customer
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => console.log("edit", customer.id)}>
              Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => console.log("delete", customer.id)}
            >
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  }),
]);
