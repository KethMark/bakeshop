"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useIsMobile } from "@/hooks/use-mobile";

export const description = "An interactive area chart";

const chartData = [
  { date: "2026-04-01", sales: 6660, orders: 150 },
  { date: "2026-04-02", sales: 2910, orders: 180 },
  { date: "2026-04-03", sales: 5010, orders: 120 },
  { date: "2026-04-04", sales: 7260, orders: 260 },
  { date: "2026-04-05", sales: 11190, orders: 290 },
  { date: "2026-04-06", sales: 9030, orders: 340 },
  { date: "2026-04-07", sales: 7350, orders: 180 },
  { date: "2026-04-08", sales: 12270, orders: 320 },
  { date: "2026-04-09", sales: 1770, orders: 110 },
  { date: "2026-04-10", sales: 7830, orders: 190 },
  { date: "2026-04-11", sales: 9810, orders: 350 },
  { date: "2026-04-12", sales: 8760, orders: 210 },
  { date: "2026-04-13", sales: 10260, orders: 380 },
  { date: "2026-04-14", sales: 4110, orders: 220 },
  { date: "2026-04-15", sales: 3600, orders: 170 },
  { date: "2026-04-16", sales: 4140, orders: 190 },
  { date: "2026-04-17", sales: 13380, orders: 360 },
  { date: "2026-04-18", sales: 10920, orders: 410 },
  { date: "2026-04-19", sales: 7290, orders: 180 },
  { date: "2026-04-20", sales: 2670, orders: 150 },
  { date: "2026-04-21", sales: 4110, orders: 200 },
  { date: "2026-04-22", sales: 6720, orders: 170 },
  { date: "2026-04-23", sales: 4140, orders: 230 },
  { date: "2026-04-24", sales: 11610, orders: 290 },
  { date: "2026-04-25", sales: 6450, orders: 250 },
  { date: "2026-04-26", sales: 2250, orders: 130 },
  { date: "2026-04-27", sales: 11490, orders: 420 },
  { date: "2026-04-28", sales: 3660, orders: 180 },
  { date: "2026-04-29", sales: 9450, orders: 240 },
  { date: "2026-04-30", sales: 13620, orders: 380 },
  { date: "2026-05-01", sales: 4950, orders: 220 },
  { date: "2026-05-02", sales: 8790, orders: 310 },
  { date: "2026-05-03", sales: 7410, orders: 190 },
  { date: "2026-05-04", sales: 11550, orders: 420 },
  { date: "2026-05-05", sales: 14430, orders: 390 },
  { date: "2026-05-06", sales: 14940, orders: 520 },
  { date: "2026-05-07", sales: 11640, orders: 300 },
  { date: "2026-05-08", sales: 4470, orders: 210 },
  { date: "2026-05-09", sales: 6810, orders: 180 },
  { date: "2026-05-10", sales: 8790, orders: 330 },
  { date: "2026-05-11", sales: 10050, orders: 270 },
  { date: "2026-05-12", sales: 5910, orders: 240 },
  { date: "2026-05-13", sales: 5910, orders: 160 },
  { date: "2026-05-14", sales: 13440, orders: 490 },
  { date: "2026-05-15", sales: 14190, orders: 380 },
  { date: "2026-05-16", sales: 10140, orders: 400 },
  { date: "2026-05-17", sales: 14970, orders: 420 },
  { date: "2026-05-18", sales: 9450, orders: 350 },
  { date: "2026-05-19", sales: 7050, orders: 180 },
  { date: "2026-05-20", sales: 5310, orders: 230 },
  { date: "2026-05-21", sales: 2460, orders: 140 },
  { date: "2026-05-22", sales: 2430, orders: 120 },
  { date: "2026-05-23", sales: 7560, orders: 290 },
  { date: "2026-05-24", sales: 8820, orders: 220 },
  { date: "2026-05-25", sales: 6030, orders: 250 },
  { date: "2026-05-26", sales: 6390, orders: 170 },
  { date: "2026-05-27", sales: 12600, orders: 460 },
  { date: "2026-05-28", sales: 6990, orders: 190 },
  { date: "2026-05-29", sales: 2340, orders: 130 },
  { date: "2026-05-30", sales: 10200, orders: 280 },
  { date: "2026-05-31", sales: 5340, orders: 230 },
  { date: "2026-06-01", sales: 5340, orders: 200 },
  { date: "2026-06-02", sales: 14100, orders: 410 },
  { date: "2026-06-03", sales: 3090, orders: 160 },
  { date: "2026-06-04", sales: 13170, orders: 380 },
  { date: "2026-06-05", sales: 2640, orders: 140 },
  { date: "2026-06-06", sales: 8820, orders: 250 },
  { date: "2026-06-07", sales: 9690, orders: 370 },
  { date: "2026-06-08", sales: 11550, orders: 320 },
  
  { date: "2026-06-09", sales: 13140, orders: 480 },
  { date: "2026-06-10", sales: 4650, orders: 200 },
  { date: "2026-06-11", sales: 2760, orders: 150 },
  { date: "2026-06-12", sales: 14760, orders: 420 },
  { date: "2026-06-13", sales: 2430, orders: 130 },
  { date: "2026-06-14", sales: 12780, orders: 380 },
  { date: "2026-06-15", sales: 9210, orders: 350 },
  { date: "2026-06-16", sales: 11130, orders: 310 },
  { date: "2026-06-17", sales: 14250, orders: 520 },
  { date: "2026-06-18", sales: 3210, orders: 170 },
  { date: "2026-06-19", sales: 10230, orders: 290 },
  { date: "2026-06-20", sales: 12240, orders: 450 },
  { date: "2026-06-21", sales: 5070, orders: 210 },
  { date: "2026-06-22", sales: 9510, orders: 270 },
  { date: "2026-06-23", sales: 14400, orders: 530 },
  { date: "2026-06-24", sales: 3960, orders: 180 },
  { date: "2026-06-25", sales: 4230, orders: 190 },
  { date: "2026-06-26", sales: 13020, orders: 380 },
  { date: "2026-06-27", sales: 13440, orders: 490 },
  { date: "2026-06-28", sales: 4470, orders: 200 },
  { date: "2026-06-29", sales: 3090, orders: 160 },
  { date: "2026-06-30", sales: 13380, orders: 400 }
];

const chartConfig = {
  visitors: {
    label: "Visitors",
  },
  sales: {
    label: "Sales",
    color: "var(--chart-1)",
  },
  orders: {
    label: "Orders",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

export function ChartAreaInteractive() {
  const isMobile = useIsMobile();
  const [timeRange, setTimeRange] = React.useState("90d");
  React.useEffect(() => {
    if (isMobile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTimeRange("7d");
    }
  }, [isMobile]);
  const filteredData = chartData.filter((item) => {
    const date = new Date(item.date);
    const referenceDate = new Date("2026-06-30");
    let daysToSubtract = 90;
    if (timeRange === "30d") {
      daysToSubtract = 30;
    } else if (timeRange === "7d") {
      daysToSubtract = 7;
    }
    const startDate = new Date(referenceDate);
    startDate.setDate(startDate.getDate() - daysToSubtract);
    return date >= startDate;
  });
  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>Sales Overview</CardTitle>
        <CardDescription>
          <span className="hidden @[540px]/card:block">
            Track your sales and orders over time with this interactive area chart.
          </span>
          <span className="@[540px]/card:hidden">Last 3 months</span>
        </CardDescription>
        <CardAction>
          <ToggleGroup
            value={[timeRange]}
            onValueChange={(groupValue) => {
              const value = groupValue[0];
              if (value) setTimeRange(value);
            }}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:px-4! @[767px]/card:flex"
          >
            <ToggleGroupItem value="90d">Last 3 months</ToggleGroupItem>
            <ToggleGroupItem value="30d">Last 30 days</ToggleGroupItem>
            <ToggleGroupItem value="7d">Last 7 days</ToggleGroupItem>
          </ToggleGroup>
          <Select
            value={timeRange}
            onValueChange={(value) => {
              if (value !== null) setTimeRange(value);
            }}
          >
            <SelectTrigger
              className="flex w-40 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
              size="sm"
              aria-label="Select a value"
            >
              <SelectValue placeholder="Last 3 months" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectItem value="90d" className="rounded-lg">
                Last 3 months
              </SelectItem>
              <SelectItem value="30d" className="rounded-lg">
                Last 30 days
              </SelectItem>
              <SelectItem value="7d" className="rounded-lg">
                Last 7 days
              </SelectItem>
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        <ChartContainer
          config={chartConfig}
          className="aspect-auto h-62.5 w-full"
        >
          <AreaChart data={filteredData}>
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
              tickFormatter={(value) => {
                const date = new Date(value);
                return date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                });
              }}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(value) => {
                    return new Date(value).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    });
                  }}
                  indicator="dot"
                />
              }
            />
            <Area
              dataKey="orders"
              type="natural"
              fill="url(#fillOrders)"
              stroke="var(--color-orders)"
             
            />
            <Area
              dataKey="sales"
              type="natural"
              fill="url(#fillSales)"
              stroke="var(--color-sales)"
             
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
