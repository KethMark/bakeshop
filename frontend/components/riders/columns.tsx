"use client";

import { useState } from "react";
import Link from "next/link";
import { createColumnHelper } from "@tanstack/react-table";
import {
  IconAlertTriangle,
  IconClock,
  IconDotsVertical,
  IconEye,
  IconId,
  IconMotorbike,
  IconShieldCheck,
  IconUserMinus,
} from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { riderHref } from "@/lib/admin-riders";
import { isStale, timeAgo, useNow } from "@/lib/delivery-map";
import { cn } from "@/lib/utils";

import { type DataTableFeatures } from "../data-table/data-table-features";
import { RemoveRiderDialog } from "./remove-rider";
import { RiderFormDialog } from "./rider-form-dialog";
import type { Rider, RiderStatus } from "./schema";

const statusBadges: Record<
  RiderStatus,
  { icon: typeof IconClock; className: string }
> = {
  Verified: {
    icon: IconShieldCheck,
    className:
      "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  },
  Pending: {
    icon: IconClock,
    className:
      "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  },
  "Needs details": {
    icon: IconId,
    className: "bg-muted text-muted-foreground",
  },
  "License expired": {
    icon: IconAlertTriangle,
    className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  },
};

// Only Verified riders can be given orders
export function RiderStatusBadge({ status }: { status: RiderStatus }) {
  const { icon: Icon, className } = statusBadges[status];

  return (
    <Badge className={className}>
      <Icon data-icon="inline-start" aria-hidden="true" />
      {status}
    </Badge>
  );
}

const columnHelper = createColumnHelper<DataTableFeatures, Rider>();

// What the rider is doing: delivering (live or last seen), or free
function RiderNow({ rider }: { rider: Rider }) {
  const now = useNow();
  const { deliveringTo, location } = rider;

  if (deliveringTo.length === 0) {
    return (
      <Badge variant="outline" className="text-muted-foreground">
        {rider.assigned ? "Has orders waiting" : "Free"}
      </Badge>
    );
  }

  const stale = !!location && isStale(location, now);

  return (
    <div className="grid justify-items-start gap-1">
      <Badge className="bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
        <IconMotorbike data-icon="inline-start" aria-hidden="true" />
        Delivering to {deliveringTo.join(", ")}
      </Badge>
      <p
        className={cn(
          "flex items-center gap-1.5 text-xs",
          !location
            ? "text-muted-foreground"
            : stale
              ? "font-medium text-destructive"
              : "text-green-700 dark:text-green-400",
        )}
      >
        {location && (
          <span
            aria-hidden="true"
            className={cn(
              "size-2 rounded-full",
              stale ? "bg-destructive" : "bg-green-500",
            )}
          />
        )}
        {!location
          ? "Location not shared yet"
          : stale
            ? `Signal lost · last seen ${timeAgo(location.updatedAt, now)}`
            : `Live, updated ${timeAgo(location.updatedAt, now)}`}
      </p>
    </div>
  );
}

function RiderActions({ rider }: { rider: Rider }) {
  const [removing, setRemoving] = useState(false);
  const [adding, setAdding] = useState(false);

  return (
    <>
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
          <span className="sr-only">Open menu for {rider.name}</span>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link href={riderHref(rider.id)} />}>
              <IconEye />
              View rider
            </DropdownMenuItem>
            {rider.status === "Needs details" && (
              <DropdownMenuItem onClick={() => setAdding(true)}>
                <IconId />
                Add details
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              variant="destructive"
              // Blocked on the server too, while an order is on its way
              disabled={rider.deliveringTo.length > 0}
              onClick={() => setRemoving(true)}
            >
              <IconUserMinus />
              Remove rider
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <RemoveRiderDialog rider={rider} open={removing} setOpen={setRemoving} />
      {adding && (
        <RiderFormDialog
          editing={null}
          email={rider.email}
          open={adding}
          setOpen={setAdding}
        />
      )}
    </>
  );
}

export const riderColumns = columnHelper.columns([
  columnHelper.accessor("name", {
    header: "Rider",
    cell: ({ row }) => (
      <div className="min-w-0">
        <Link
          href={riderHref(row.original.id)}
          className="font-medium hover:underline"
        >
          {row.original.name}
        </Link>
        <p className="truncate text-xs text-muted-foreground">
          {row.original.email}
        </p>
      </div>
    ),
    enableHiding: false,
  }),

  columnHelper.accessor("status", {
    header: "Status",
    cell: ({ row }) => <RiderStatusBadge status={row.original.status} />,
  }),

  columnHelper.display({
    id: "now",
    header: "Now",
    cell: ({ row }) => <RiderNow rider={row.original} />,
  }),

  columnHelper.accessor("assigned", {
    header: "Assigned",
    cell: ({ row }) => (
      <div className="tabular-nums">{row.original.assigned}</div>
    ),
  }),

  columnHelper.accessor("deliveredToday", {
    header: "Delivered today",
    cell: ({ row }) => (
      <div className="tabular-nums">{row.original.deliveredToday}</div>
    ),
  }),

  columnHelper.display({
    id: "actions",
    header: () => null,
    cell: ({ row }) => <RiderActions rider={row.original} />,
  }),
]);
