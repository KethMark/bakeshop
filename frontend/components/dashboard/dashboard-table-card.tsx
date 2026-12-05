import type { ReactNode } from "react";
import Link from "next/link";
import { IconArrowUpRight } from "@tabler/icons-react";

import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

type DashboardTableCardProps = {
  title: string;
  description: string;
  href: string;
  linkLabel: string;
  children: ReactNode;
};

// The bordered card around the Overview's tables. Its width is a container
// (@container/table), so columns can hide when the card is narrow.
export function DashboardTableCard({
  title,
  description,
  href,
  linkLabel,
  children,
}: DashboardTableCardProps) {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between gap-4 p-4">
        <div className="flex flex-col">
          <h3 className="font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>

        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium"
        >
          {linkLabel}
          <IconArrowUpRight className="size-4" />
        </Link>
      </div>

      <div className="overflow-x-auto border-t">{children}</div>
    </div>
  );
}

type TableStateRowsProps = {
  columns: number;
  isPending: boolean;
  // Shown in one row when not loading, e.g. an error or "No orders yet"
  message: string;
};

// Placeholder rows while loading, or one muted message row
export function TableStateRows({
  columns,
  isPending,
  message,
}: TableStateRowsProps) {
  if (!isPending) {
    return (
      <TableRow>
        <TableCell
          colSpan={columns}
          className="h-24 text-center text-sm text-muted-foreground"
        >
          {message}
        </TableCell>
      </TableRow>
    );
  }

  return Array.from({ length: 5 }, (_, row) => (
    <TableRow key={row} aria-hidden="true">
      {Array.from({ length: columns }, (_, column) => (
        <TableCell key={column} className="first:pl-4 last:pr-4">
          <Skeleton className="h-4 w-full max-w-24" />
        </TableCell>
      ))}
    </TableRow>
  ));
}
