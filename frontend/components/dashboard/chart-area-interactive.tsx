"use client";

import { IconAlertCircle, IconChartAreaLine } from "@tabler/icons-react";
import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatDay, useAdminOverview } from "@/lib/admin-overview";

const ranges = [
  { value: "90d", label: "Last 3 months", days: 90 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "7d", label: "Last 7 days", days: 7 },
];

type Metric = "sales" | "orders";

const metricDescriptions: Record<Metric, string> = {
  sales: "Sales from delivered orders per day, in Philippine time.",
  orders: "Orders placed per day, in Philippine time.",
};

const chartConfig = {
  sales: {
    label: "Sales (₱)",
    color: "var(--chart-1)",
  },
  orders: {
    label: "Orders",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

export function ChartAreaInteractive() {
  const { data, isPending, isError } = useAdminOverview();
  const isMobile = useIsMobile();
  const [timeRange, setTimeRange] = React.useState("90d");
  const [metric, setMetric] = React.useState<Metric>("sales");

  React.useEffect(() => {
    if (isMobile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimeRange("7d");
    }
  }, [isMobile]);

  const days = ranges.find((range) => range.value === timeRange)?.days ?? 90;
  // The API sends the last 90 days, oldest first
  const chartData = data?.daily.slice(-days) ?? [];
  const hasOrders = chartData.some((day) => day.orders > 0);

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle className="col-start-1">Sales Overview</CardTitle>
        <CardDescription className="col-start-1">
          {metricDescriptions[metric]}
        </CardDescription>
        {/* Below the title on narrow cards, top right on wider ones */}
        <CardAction className="col-span-2 col-start-1 row-span-1 row-start-3 mt-2 flex flex-wrap gap-2 justify-self-start @[540px]/card:col-span-1 @[540px]/card:col-start-2 @[540px]/card:row-span-2 @[540px]/card:row-start-1 @[540px]/card:mt-0 @[540px]/card:justify-end @[540px]/card:justify-self-end">
          <ToggleGroup
            value={[metric]}
            onValueChange={(groupValue) => {
              const value = groupValue[0];
              if (value === "sales" || value === "orders") setMetric(value);
            }}
            variant="outline"
            aria-label="Chart data"
            className="*:data-[slot=toggle-group-item]:px-3!"
          >
            <ToggleGroupItem value="sales">Sales</ToggleGroupItem>
            <ToggleGroupItem value="orders">Orders</ToggleGroupItem>
          </ToggleGroup>

          <ToggleGroup
            value={[timeRange]}
            onValueChange={(groupValue) => {
              const value = groupValue[0];
              if (value) setTimeRange(value);
            }}
            variant="outline"
            aria-label="Date range"
            className="hidden *:data-[slot=toggle-group-item]:px-4! @[767px]/card:flex"
          >
            {ranges.map((range) => (
              <ToggleGroupItem key={range.value} value={range.value}>
                {range.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Select
            value={timeRange}
            onValueChange={(value) => {
              if (value !== null) setTimeRange(value);
            }}
            items={ranges}
          >
            <SelectTrigger
              className="flex w-36 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
              size="sm"
              aria-label="Date range"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectGroup>
                {ranges.map((range) => (
                  <SelectItem
                    key={range.value}
                    value={range.value}
                    className="rounded-lg"
                  >
                    {range.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {isPending ? (
          <Skeleton className="h-62.5 w-full rounded-xl" />
        ) : isError ? (
          <Alert variant="destructive">
            <IconAlertCircle aria-hidden="true" />
            <AlertTitle>Couldn&apos;t load the chart</AlertTitle>
            <AlertDescription>Refresh to try again.</AlertDescription>
          </Alert>
        ) : !hasOrders ? (
          <Empty className="h-62.5 border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconChartAreaLine aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>No orders in this period yet</EmptyTitle>
            </EmptyHeader>
          </Empty>
        ) : (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-62.5 w-full"
          >
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="fillSales" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--color-sales)"
                    stopOpacity={1.0}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-sales)"
                    stopOpacity={0.1}
                  />
                </linearGradient>
                <linearGradient id="fillOrders" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--color-orders)"
                    stopOpacity={0.8}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--color-orders)"
                    stopOpacity={0.1}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="date"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={32}
                tickFormatter={formatDay}
              />
              {/* Each series gets its own hidden scale, so pesos and order
                  counts never squash each other */}
              <YAxis yAxisId="sales" hide />
              <YAxis yAxisId="orders" hide />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(value) => formatDay(String(value))}
                    indicator="dot"
                  />
                }
              />
              {/* The other series stays invisible, so the tooltip still
                  shows both numbers for the day */}
              <Area
                yAxisId="orders"
                dataKey="orders"
                type="monotone"
                fill="url(#fillOrders)"
                stroke="var(--color-orders)"
                fillOpacity={metric === "orders" ? 1 : 0}
                strokeOpacity={metric === "orders" ? 1 : 0}
                activeDot={metric === "orders"}
              />
              <Area
                yAxisId="sales"
                dataKey="sales"
                type="monotone"
                fill="url(#fillSales)"
                stroke="var(--color-sales)"
                fillOpacity={metric === "sales" ? 1 : 0}
                strokeOpacity={metric === "sales" ? 1 : 0}
                activeDot={metric === "sales"}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
