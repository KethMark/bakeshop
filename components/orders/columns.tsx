"use client";

import {
  createColumnHelper,
} from "@tanstack/react-table";
import {
  useSortable,
} from "@dnd-kit/sortable";
import {
  IconCircleCheck,
  IconGripVertical,
  IconLoader,
} from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { DataTableColumnHeader } from "./data-table-header";
import { type DataTableFeatures } from "./data-table-features"
import { Order } from "./schema";

const columnHelper = createColumnHelper<
  DataTableFeatures,
  Order
>();

const status = [
  { label: "In process", value: "In process" },
  { label: "Done", value: "Done" },
];

const products = [
  { label: "Strawberry Dream", value: "Strawberry Dream" },
  { label: "Chocolate Ganache", value: "Chocolate Ganache" },
  { label: "Vanilla Bean Cupcake", value: "Vanilla Bean Cupcake" },
  { label: "Berry Celebration", value: "Berry Celebration" },
];

function DragHandle({ id }: { id: number }) {
  const { attributes, listeners } = useSortable({ id });

  return (
    <Button
      {...attributes}
      {...listeners}
      variant="ghost"
      size="icon"
      className="size-7 text-muted-foreground hover:bg-transparent"
    >
      <IconGripVertical className="size-3 text-muted-foreground" />
      <span className="sr-only">Drag to reorder</span>
    </Button>
  );
}

export const columns = columnHelper.columns([
  columnHelper.display({
    id: "drag",
    header: () => null,
    cell: ({ row }) => <DragHandle id={row.original.id} />,
  }),

  columnHelper.accessor("orderId", {
    header: "Order ID",
    cell: ({ row }) => <div>{row.original.orderId}</div>,
  }),

  columnHelper.accessor("name", {
    header: "Name",
    cell: ({ row }) => <div>{row.original.name}</div>,
    enableHiding: false,
  }),

  columnHelper.accessor("product", {
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Products"
        props={products}
      />
    ),
    cell: ({ row }) => <div>{row.original.product}</div>,
    filterFn: (row, id, value) => {
      if (!Array.isArray(value) || value.length === 0) {
        return true;
      }

      return value.includes(row.getValue(id));
    },
  }),

  columnHelper.accessor("amount", {
    header: "Amount",
    cell: ({ row }) => <div>{row.original.amount}</div>,
  }),

  columnHelper.accessor("status", {
    header: ({ column }) => (
      <DataTableColumnHeader
        column={column}
        title="Status"
        props={status}
      />
    ),

    cell: ({ row, table }) => {
      const currentStatus = row.original.status;

      if (currentStatus === "Done") {
        return (
          <Badge
            variant="outline"
            className="px-1.5 text-muted-foreground"
          >
            <IconCircleCheck className="fill-green-500 dark:fill-green-400" />
            Done
          </Badge>
        );
      }

      return (
        <Select
          items={status}
          value={currentStatus}
          onValueChange={(value) => {
            table.options.meta?.updateData(
              row.original.id,
              "status",
              value
            );
          }}
        >
          <SelectTrigger
            className="w-38 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate"
            size="sm"
            id={`${row.original.id}-status`}
          >
            <SelectValue>
              <span className="flex items-center gap-2">
                <IconLoader />
                {currentStatus}
              </span>
            </SelectValue>
          </SelectTrigger>

          <SelectContent align="end">
            <SelectGroup>
              <SelectItem value="In process">
                <IconLoader />
                In process
              </SelectItem>
              <SelectItem value="Done">
                <IconCircleCheck />
                Done
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      );
    },

    filterFn: (row, id, value) => {
      if (!Array.isArray(value) || value.length === 0) {
        return true;
      }

      return value.includes(row.getValue(id));
    },
  }),
]);