"use client";

import Link from "next/link";
import { createColumnHelper, type Row } from "@tanstack/react-table";
import { IconDotsVertical, IconEye, IconTrash } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate } from "@/lib/admin-customers";
import { peso } from "@/lib/products";

import { type DataTableFeatures } from "../data-table/data-table-features";
import { type Customer } from "./schema";

const columnHelper = createColumnHelper<DataTableFeatures, Customer>();

// tab opens one of the customer page's tabs, e.g. "concerns"
export function customerHref(id: string, tab?: string) {
  return `/admin/customers/${encodeURIComponent(id)}${tab ? `?tab=${tab}` : ""}`;
}

// The table's search box filters the Name column; it matches the name or email
function matchesNameOrEmail(
  row: Row<DataTableFeatures, Customer>,
  _columnId: string,
  filterValue: unknown,
) {
  const query = String(filterValue ?? "")
    .trim()
    .toLowerCase();
  if (!query) return true;

  const { name, email } = row.original;
  return (
    name.toLowerCase().includes(query) || email.toLowerCase().includes(query)
  );
}

export const customerColumns = columnHelper.columns([
  columnHelper.accessor("name", {
    header: "Name",
    cell: ({ row }) => (
      <div className="min-w-0">
        <Link
          href={customerHref(row.original.id)}
          className="font-medium hover:underline"
        >
          {row.original.name}
        </Link>
        {row.original.blocked && (
          <Badge variant="destructive" className="ml-2">
            Blocked
          </Badge>
        )}
        <p className="truncate text-xs text-muted-foreground">
          {row.original.email}
        </p>
      </div>
    ),
    filterFn: matchesNameOrEmail,
    enableHiding: false,
  }),

  columnHelper.accessor("orders", {
    header: "Orders",
    cell: ({ row }) => (
      <div className="tabular-nums">{row.original.orders}</div>
    ),
  }),

  columnHelper.accessor("totalSpent", {
    header: "Total spent",
    cell: ({ row }) => (
      <div className="tabular-nums">{peso.format(row.original.totalSpent)}</div>
    ),
  }),

  columnHelper.accessor("joinedAt", {
    header: "Joined",
    cell: ({ row }) => <div>{formatDate(row.original.joinedAt)}</div>,
  }),

  columnHelper.accessor("lastOrderAt", {
    header: "Last order",
    cell: ({ row }) => (
      <div className={row.original.lastOrderAt ? "" : "text-muted-foreground"}>
        {formatDate(row.original.lastOrderAt)}
      </div>
    ),
  }),

  columnHelper.accessor("address", {
    header: "Address",
    cell: ({ row }) =>
      row.original.address ? (
        <div className="max-w-80 truncate" title={row.original.address}>
          {row.original.address}
        </div>
      ) : (
        <div className="text-muted-foreground">No address yet</div>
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

          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuGroup>
              <DropdownMenuItem
                render={<Link href={customerHref(customer.id)} />}
              >
                <IconEye />
                View customer
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    },
  }),
]);
