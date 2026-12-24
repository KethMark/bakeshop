"use client";

import { createColumnHelper, type Row } from "@tanstack/react-table";

import { CakeMessage } from "@/components/bakeshop/cake-message";
import { Checkbox } from "@/components/ui/checkbox";
import { orderPaymentText } from "@/lib/admin-orders";
import { orderStatusOptions } from "@/lib/order-status";
import { peso } from "@/lib/products";

import { DataTableColumnHeader } from "../data-table/data-table-header";
import { type DataTableFeatures } from "../data-table/data-table-features";
import { multiSelectFilter } from "../data-table/data-table-filters";
import { OrderRiderCell } from "./order-rider-cell";
import { OrderStatusCell } from "./order-status-cell";
import type { Order } from "./schema";

const columnHelper = createColumnHelper<DataTableFeatures, Order>();

const placedAt = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function hasAnySelectedProduct(
  row: Row<DataTableFeatures, Order>,
  _columnId: string,
  filterValue: unknown,
) {
  if (!Array.isArray(filterValue) || filterValue.length === 0) return true;

  const selected: readonly unknown[] = filterValue;
  return row.original.items.some((item) => selected.includes(item.name));
}

// The products filter lists every product that appears in the orders
export function productFilterOptions(orders: Order[]) {
  const names = new Set(
    orders.flatMap((order) => order.items.map((i) => i.name)),
  );

  return [...names]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ label: name, value: name }));
}

export function createOrderColumns(
  products: { label: string; value: string }[],
) {
  return columnHelper.columns([
    // Tick orders to give them all to one rider
    columnHelper.display({
      id: "select",
      header: ({ table }) => (
        <Checkbox
          aria-label="Select all open orders on this page"
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={
            table.getIsSomePageRowsSelected() &&
            !table.getIsAllPageRowsSelected()
          }
          onCheckedChange={(checked) =>
            table.toggleAllPageRowsSelected(checked === true)
          }
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          aria-label={`Select ${row.original.orderId}`}
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onCheckedChange={(checked) => row.toggleSelected(checked === true)}
        />
      ),
      enableHiding: false,
    }),

    columnHelper.accessor("orderId", {
      header: "Order ID",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.orderId}</p>
          <p className="text-xs text-muted-foreground">
            {placedAt.format(new Date(row.original.createdAt))}
          </p>
        </div>
      ),
    }),

    columnHelper.accessor("customerName", {
      header: "Name",
      cell: ({ row }) => {
        const { customerName, recipientName, city } = row.original;
        const deliverTo = recipientName ?? customerName;

        return (
          <div>
            <p>{customerName}</p>
            {/* Who the rider delivers to, when it's someone else */}
            {(deliverTo !== customerName || city) && (
              <p className="text-xs text-muted-foreground">
                To {deliverTo}
                {city && `, ${city}`}
              </p>
            )}
          </div>
        );
      },
      enableHiding: false,
    }),

    columnHelper.accessor(
      (order) => order.items.map((item) => item.name).join(", "),
      {
        id: "product",
        header: ({ column }) => (
          <DataTableColumnHeader
            column={column}
            title="Products"
            props={products}
          />
        ),
        cell: ({ row }) => (
          <ul>
            {row.original.items.map((item) => (
              <li key={item.productId}>
                {item.name}{" "}
                <span className="text-muted-foreground">×{item.quantity}</span>
                <CakeMessage
                  message={item.message}
                  className="text-muted-foreground"
                />
              </li>
            ))}
          </ul>
        ),
        filterFn: hasAnySelectedProduct,
      },
    ),

    columnHelper.accessor("total", {
      header: "Amount",
      cell: ({ row }) => (
        <div>
          <p>{peso.format(row.original.total)}</p>
          <p className="text-xs text-muted-foreground">
            {orderPaymentText(row.original)}
          </p>
        </div>
      ),
    }),

    columnHelper.accessor("status", {
      header: ({ column }) => (
        <DataTableColumnHeader
          column={column}
          title="Status"
          props={orderStatusOptions}
        />
      ),
      cell: ({ row }) => <OrderStatusCell order={row.original} />,
      filterFn: multiSelectFilter,
    }),

    columnHelper.accessor((order) => order.rider?.name ?? "", {
      id: "rider",
      header: "Rider",
      cell: ({ row }) => <OrderRiderCell orders={[row.original]} />,
    }),
  ]);
}
