"use client";

import * as React from "react";
import {
  IconAlertCircle,
  IconCircleCheck,
  IconCircleDashed,
  IconSparkles,
  IconStar,
  IconStarFilled,
} from "@tabler/icons-react";

import {
  ChangeBadge,
  percentChange,
  SectionCardsSkeleton,
  StatCard,
  statGridClass,
} from "@/components/dashboard/section-cards";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay } from "@/lib/admin-overview";
import { peso } from "@/lib/products";
import { useWeeklyReport, type WeeklyReport } from "@/lib/weekly-report";
import { PlanCard } from "./plan-card";

const sugarBadge = "border-brand-caramel/30 bg-brand-banner text-brand-caramel";

// "Dec 1 – Dec 7, 2026"
function weekRange(week: string, weekEnd: string) {
  return `${formatDay(week)} – ${formatDay(weekEnd)}, ${weekEnd.slice(0, 4)}`;
}

// The weekly report page: last week's numbers and Sugar's report on them
export function WeeklyReportView() {
  // Left out, the API sends the last full week
  const [week, setWeek] = React.useState<string>();
  const { data: report, isPending, isError } = useWeeklyReport(week);

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 lg:px-6">
        <div>
          <p className="text-xs tracking-widest text-muted-foreground uppercase">
            Operations workspace
          </p>
          <h1 className="flex items-center gap-2 font-serif text-4xl">
            Weekly report
            <Badge variant="outline" className={`font-sans ${sugarBadge}`}>
              <IconSparkles data-icon="inline-start" /> Written by Sugar
            </Badge>
          </h1>
          <p className="text-xs text-muted-foreground">
            {report
              ? `${weekRange(report.week, report.weekEnd)} · ready every Monday`
              : "How last week went, and a plan for this week."}
          </p>
        </div>

        {report && report.weeks.length > 1 && (
          <Select
            value={report.week}
            onValueChange={(value) => value && setWeek(value)}
          >
            <SelectTrigger aria-label="Week" size="sm" className="w-40">
              <SelectValue>
                {(value: string) => `Week of ${formatDay(value)}`}
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              <SelectGroup>
                {report.weeks.map((option) => (
                  <SelectItem key={option} value={option}>
                    Week of {formatDay(option)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        )}
      </div>

      {isPending ? (
        <>
          <SectionCardsSkeleton label="Loading the weekly report" />
          <div className="px-4 lg:px-6">
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        </>
      ) : isError || !report ? (
        <div className="px-4 lg:px-6">
          <Alert variant="destructive">
            <IconAlertCircle aria-hidden="true" />
            <AlertTitle>Couldn&apos;t load the weekly report</AlertTitle>
            <AlertDescription>Refresh to try again.</AlertDescription>
          </Alert>
        </div>
      ) : (
        <ReportBody report={report} />
      )}
    </div>
  );
}

function ReportBody({ report }: { report: WeeklyReport }) {
  const { sales, orders, delivered, cancelled, busiestDay } = report.stats;
  const averageOrder = {
    current: delivered.current ? sales.current / delivered.current : 0,
    previous: delivered.previous ? sales.previous / delivered.previous : 0,
  };

  return (
    <>
      <div className={statGridClass}>
        <StatCard
          label="Sales"
          value={peso.format(sales.current)}
          badge={
            <ChangeBadge
              change={percentChange(sales.current, sales.previous)}
            />
          }
          detail="From delivered orders"
          note={`vs ${peso.format(sales.previous)} the week before`}
        />
        <StatCard
          label="Orders"
          value={orders.current}
          badge={
            <ChangeBadge
              change={percentChange(orders.current, orders.previous)}
            />
          }
          detail={
            busiestDay
              ? `${busiestDay.weekday} was the busiest (${busiestDay.orders})`
              : "No orders this week"
          }
          note={`vs ${orders.previous} the week before`}
        />
        <StatCard
          label="Average order"
          value={peso.format(averageOrder.current)}
          badge={
            <ChangeBadge
              change={percentChange(
                averageOrder.current,
                averageOrder.previous,
              )}
            />
          }
          detail="Per delivered order"
          note={`vs ${peso.format(averageOrder.previous)} the week before`}
        />
        <StatCard
          label="Cancelled"
          value={cancelled.current}
          badge={
            <ChangeBadge
              change={cancelled.current - cancelled.previous}
              suffix=""
              lowerIsBetter
            />
          }
          detail={`${delivered.current} delivered`}
          note={`vs ${cancelled.previous} the week before`}
        />
      </div>

      <div className="flex flex-col gap-4 px-4 md:gap-6 lg:px-6">
        <Card>
          <CardHeader>
            <CardTitle>The week in short</CardTitle>
          </CardHeader>
          <CardContent className="max-w-3xl leading-relaxed text-muted-foreground">
            {report.report?.summary ??
              (orders.current === 0
                ? "There were no orders this week, so Sugar has nothing to report."
                : "Sugar's report isn't available right now. The numbers above are up to date.")}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 md:gap-6 @3xl/main:grid-cols-2">
          <WhatSold products={report.products} />
          <WhatCustomersSaid report={report} />
        </div>

        {report.report && report.report.plan.length > 0 && (
          <PlanCard report={report} />
        )}

        {report.report && report.report.lastWeek.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>How the plan before went</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2.5 text-sm">
                {report.report.lastWeek.map((step, index) => (
                  <li key={index} className="flex gap-2">
                    {step.done ? (
                      <IconCircleCheck className="mt-0.5 size-4 shrink-0 text-green-600" />
                    ) : (
                      <IconCircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span>
                      <span className="font-medium">{step.text}</span>{" "}
                      <span className="text-muted-foreground">
                        {step.result ?? (step.done ? "Done." : "Not done.")}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {report.writtenAt && (
          <p className="text-xs text-muted-foreground">
            Written by Sugar on{" "}
            {new Date(report.writtenAt).toLocaleString("en-PH", {
              weekday: "short",
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              timeZone: "Asia/Manila",
            })}
          </p>
        )}
      </div>
    </>
  );
}

// Products that sold more or less than the week before, 3 of each
function WhatSold({ products }: { products: WeeklyReport["products"] }) {
  const changes = products.map((p) => ({
    ...p,
    change: percentChange(p.units, p.previousUnits),
  }));
  const up = changes
    .filter((p) => p.change === null || p.change > 0)
    .sort((a, b) => (b.change ?? Infinity) - (a.change ?? Infinity))
    .slice(0, 3);
  const down = changes
    .filter((p) => p.change !== null && p.change < 0)
    .sort((a, b) => (a.change ?? 0) - (b.change ?? 0))
    .slice(0, 3);

  const column = (title: string, rows: typeof changes, tone: string) => (
    <div className="flex flex-col gap-2">
      <p className={`text-xs font-medium ${tone}`}>{title}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing</p>
      ) : (
        rows.map((p) => (
          <div key={p.productId} className="flex justify-between gap-2 text-sm">
            <span>{p.name}</span>
            <span className={`tabular-nums ${tone}`}>
              {p.change === null
                ? "New"
                : `${p.change > 0 ? "+" : ""}${Math.round(p.change)}%`}
            </span>
          </div>
        ))
      )}
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>What sold</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-6">
        {column("Going up", up, "text-green-700 dark:text-green-400")}
        {column("Going down", down, "text-red-700 dark:text-red-400")}
      </CardContent>
    </Card>
  );
}

function WhatCustomersSaid({ report }: { report: WeeklyReport }) {
  const { count, average } = report.reviews;
  const themes = report.report?.reviewThemes ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>What customers said</CardTitle>
        {average !== null && (
          <CardAction className="flex items-center gap-1 text-sm">
            <IconStarFilled className="size-4 text-amber-500" />
            {average} from {count} {count === 1 ? "review" : "reviews"}
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-2.5 text-sm">
        {themes.length === 0 ? (
          <Empty className="p-6">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconStar aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>
                {count === 0 ? "No reviews this week" : "Nothing stood out"}
              </EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          themes.map((theme) => (
            <p key={theme.productId}>
              <span className="font-medium">{theme.name}:</span>{" "}
              <span className="text-muted-foreground">{theme.text}</span>
            </p>
          ))
        )}
      </CardContent>
    </Card>
  );
}
