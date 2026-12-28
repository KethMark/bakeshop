"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconArrowUpRight,
  IconCircleCheck,
  IconTrendingDown,
  IconTrendingUp,
} from "@tabler/icons-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useProducts } from "@/hooks/use-products";
import { formatDay, useAdminOverview } from "@/lib/admin-overview";
import { peso } from "@/lib/products";
import { stockLevel } from "@/lib/stock-status";

// Four in a row as soon as they fit, with a little less padding at first
export const statGridClass =
  "grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @[60rem]/main:grid-cols-4 @[60rem]/main:*:data-[slot=card]:[--card-spacing:--spacing(4)] @5xl/main:*:data-[slot=card]:[--card-spacing:--spacing(5)] dark:*:data-[slot=card]:bg-card";

const badgeTones = {
  up: "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-400",
  down: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400",
  alert:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400",
};

// Percent change, rounded to 1 decimal; null when there's nothing to compare
export function percentChange(current: number, previous: number) {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export function SectionCards() {
  const overview = useAdminOverview();
  const products = useProducts({ fresh: true });

  if (overview.isPending || products.isPending) return <SectionCardsSkeleton />;

  if (overview.isError || products.isError) {
    return (
      <div className="px-4 lg:px-6">
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Couldn&apos;t load this month&apos;s numbers</AlertTitle>
          <AlertDescription>Refresh to try again.</AlertDescription>
        </Alert>
      </div>
    );
  }

  const { sales, orders, newCustomers, returningCustomers, comparedTo } =
    overview.data.stats;
  const byDate = `by ${formatDay(comparedTo)}`;

  // Same rules as the Inventory page's "Needs restock" tab
  const levels = products.data.map(stockLevel);
  const needsRestock = levels.filter((level) => level.needsRestock).length;
  const outOfStock = levels.filter(
    (level) => level.status === "Out of stock",
  ).length;
  const sellingFast = levels.filter((level) => level.sellingFast).length;
  const restockDetail =
    [
      outOfStock > 0 && `${outOfStock} out of stock`,
      sellingFast > 0 && `${sellingFast} selling fast`,
    ]
      .filter(Boolean)
      .join(" · ") ||
    (needsRestock > 0 ? "Running low" : "Everything is stocked");

  const customerChange = newCustomers.current - newCustomers.previous;

  return (
    <div className={statGridClass}>
      <StatCard
        label="Sales this month"
        value={peso.format(sales.current)}
        badge={
          <ChangeBadge change={percentChange(sales.current, sales.previous)} />
        }
        detail="From delivered orders"
        note={`vs ${peso.format(sales.previous)} ${byDate}`}
      />

      <StatCard
        label="Orders this month"
        value={orders.current}
        badge={
          <ChangeBadge
            change={percentChange(orders.current, orders.previous)}
          />
        }
        detail={`${orders.inProcess} active · ${orders.delivered} delivered`}
        note={`vs ${orders.previous} ${byDate}`}
      />

      <StatCard
        label="New customers"
        value={newCustomers.current}
        badge={<ChangeBadge change={customerChange} suffix="" />}
        detail="Signed up this month"
        note={plural(
          returningCustomers,
          "returning customer",
          "returning customers",
        )}
      />

      <StatCard
        label="Needs restock"
        value={needsRestock}
        badge={
          needsRestock > 0 ? (
            <Badge variant="outline" className={`shrink-0 ${badgeTones.alert}`}>
              <IconAlertTriangle data-icon="inline-start" />
              Alert
            </Badge>
          ) : (
            <Badge variant="outline" className={`shrink-0 ${badgeTones.up}`}>
              <IconCircleCheck data-icon="inline-start" />
              All good
            </Badge>
          )
        }
        detail={restockDetail}
        note={
          <Link
            href="/admin/inventory"
            className="inline-flex items-center gap-1 font-medium text-foreground"
          >
            Open Inventory
            <IconArrowUpRight className="size-4" />
          </Link>
        }
      />
    </div>
  );
}

type StatCardProps = {
  label: string;
  value: ReactNode;
  badge: ReactNode;
  // The main line under the number
  detail: string;
  // The muted line under it
  note: ReactNode;
};

export function StatCard({ label, value, badge, detail, note }: StatCardProps) {
  return (
    <Card className="@container/card">
      <CardHeader>
        <div className="flex items-center justify-between gap-1">
          <CardDescription className="whitespace-nowrap">
            {label}
          </CardDescription>
          {badge}
        </div>
        <CardTitle className="text-2xl font-semibold tabular-nums">
          {value}
        </CardTitle>
      </CardHeader>
      <CardFooter className="flex-col items-start gap-1.5 text-sm">
        <div className="font-medium">{detail}</div>
        <div className="text-muted-foreground">{note}</div>
      </CardFooter>
    </Card>
  );
}

type ChangeBadgeProps = {
  // null hides the badge (nothing to compare against)
  change: number | null;
  // "%" for a percent change, "" for a plain difference
  suffix?: string;
  // Green when it went down, e.g. cancelled orders
  lowerIsBetter?: boolean;
};

export function ChangeBadge({
  change,
  suffix = "%",
  lowerIsBetter = false,
}: ChangeBadgeProps) {
  if (change === null) return null;

  const up = change >= 0;
  const good = lowerIsBetter ? change <= 0 : up;
  // On a narrow card the sign is enough, and the label stays on one line
  const iconClass = "@max-[15rem]/card:hidden";

  return (
    <Badge
      variant="outline"
      className={`shrink-0 tabular-nums ${good ? badgeTones.up : badgeTones.down}`}
    >
      {up ? (
        <IconTrendingUp data-icon="inline-start" className={iconClass} />
      ) : (
        <IconTrendingDown data-icon="inline-start" className={iconClass} />
      )}
      {change > 0 ? "+" : ""}
      {change}
      {suffix}
    </Badge>
  );
}

export function SectionCardsSkeleton({
  label = "Loading this month's numbers",
}: {
  label?: string;
}) {
  return (
    <div className={statGridClass} aria-busy="true" aria-label={label}>
      {Array.from({ length: 4 }, (_, index) => (
        <Card key={index}>
          <CardHeader className="gap-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-32" />
          </CardHeader>
          <CardFooter className="flex-col items-start gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-32" />
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
