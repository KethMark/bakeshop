import type { ReactNode } from "react";
import Link from "next/link";
import {
  IconAlertCircle,
  IconArrowUpRight,
  IconReceipt,
} from "@tabler/icons-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

type DashboardTableCardProps = {
  title: ReactNode;
  description: ReactNode;
  // A link at the top right, e.g. "See Catalog"
  href?: string;
  linkLabel?: string;
  // Buttons at the top right instead of a link
  actions?: ReactNode;
  // A strip under the table
  footer?: ReactNode;
  children: ReactNode;
};

// The bordered card around the Overview's tables. Its width is a container
// (@container/table), so columns can hide when the card is narrow.
export function DashboardTableCard({
  title,
  description,
  href,
  linkLabel,
  actions,
  footer,
  children,
}: DashboardTableCardProps) {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border">
      <div className="flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-col">
          <h3 className="font-semibold">{title}</h3>
          <div className="text-xs text-muted-foreground">{description}</div>
        </div>

        {href && (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium"
          >
            {linkLabel}
            <IconArrowUpRight className="size-4" />
          </Link>
        )}
        {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
      </div>

      <div className="overflow-x-auto border-t">{children}</div>
      {footer && (
        <div className="border-t bg-muted/40 px-4 py-3 text-sm">{footer}</div>
      )}
    </div>
  );
}

type TableStateRowsProps = {
  columns: number;
  isPending: boolean;
  isError: boolean;
  // Shown in one row when not loading, e.g. "No orders yet"
  title: string;
};

// Placeholder rows while loading, or one message row
export function TableStateRows({
  columns,
  isPending,
  isError,
  title,
}: TableStateRowsProps) {
  if (!isPending) {
    return (
      <TableRow className="hover:bg-transparent">
        <TableCell colSpan={columns} className="whitespace-normal">
          {isError ? (
            <Alert variant="destructive">
              <IconAlertCircle aria-hidden="true" />
              <AlertTitle>{title}</AlertTitle>
              <AlertDescription>Refresh to try again.</AlertDescription>
            </Alert>
          ) : (
            <Empty className="p-6">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <IconReceipt aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{title}</EmptyTitle>
              </EmptyHeader>
            </Empty>
          )}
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
