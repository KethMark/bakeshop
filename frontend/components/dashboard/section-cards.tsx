import {
  IconAlertTriangle,
  IconTrendingDown,
  IconTrendingUp,
} from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// Mock data: replace each with its own database query later.
// `change` is the percent vs last month, already rounded to 1 decimal.

const sales = {
  value: 12450, 
  change: 12.5,
};

const orders = {
  value: 342, 
  change: 8.2,
  pending: 18, 
  readyForPickup: 6, 
};

const customers = {
  value: 58, 
  change: 3.1,
  returning: 21, 
};

const lowStock = {
  count: 5, 
};

export function SectionCards() {
  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-4 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
     
      <Card className="@container/card">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardDescription>Monthly sales</CardDescription>
            <Badge
              variant="outline"
              className={`shrink-0 ${
                sales.change >= 0
                  ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-400"
                  : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400"
              }`}
            >
              {sales.change >= 0 ? <IconTrendingUp /> : <IconTrendingDown />}
              {sales.change > 0 ? "+" : ""}
              {sales.change}%
            </Badge>
          </div>
          <CardTitle className="text-2xl font-semibold tabular-nums">
            {sales.value.toLocaleString("en-PH", {
              style: "currency",
              currency: "PHP",
            })}
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {sales.change >= 0
              ? "Trending up this month"
              : "Trending down this month"}{" "}
            {sales.change >= 0 ? (
              <IconTrendingUp className="size-4" />
            ) : (
              <IconTrendingDown className="size-4" />
            )}
          </div>
          <div className="text-muted-foreground">Compared to last month</div>
        </CardFooter>
      </Card>

  
      <Card className="@container/card">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardDescription>Orders</CardDescription>
            <Badge
              variant="outline"
              className={`shrink-0 ${
                orders.change >= 0
                  ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-400"
                  : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400"
              }`}
            >
              {orders.change >= 0 ? <IconTrendingUp /> : <IconTrendingDown />}
              {orders.change > 0 ? "+" : ""}
              {orders.change}%
            </Badge>
          </div>
          <CardTitle className="text-2xl font-semibold tabular-nums">
            {orders.value}
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {orders.pending} pending orders{" "}
            {orders.change >= 0 ? (
              <IconTrendingUp className="size-4" />
            ) : (
              <IconTrendingDown className="size-4" />
            )}
          </div>
          <div className="text-muted-foreground">
            {orders.readyForPickup} ready for pickup
          </div>
        </CardFooter>
      </Card>


      <Card className="@container/card">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardDescription>New customers</CardDescription>
            <Badge
              variant="outline"
              className={`shrink-0 ${
                customers.change >= 0
                  ? "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-400"
                  : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-400"
              }`}
            >
              {customers.change >= 0 ? (
                <IconTrendingUp />
              ) : (
                <IconTrendingDown />
              )}
              {customers.change > 0 ? "+" : ""}
              {customers.change}%
            </Badge>
          </div>
          <CardTitle className="text-2xl font-semibold tabular-nums">
            {customers.value}
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {customers.change >= 0
              ? "Growing this month"
              : "Declining this month"}{" "}
            {customers.change >= 0 ? (
              <IconTrendingUp className="size-4" />
            ) : (
              <IconTrendingDown className="size-4" />
            )}
          </div>
          <div className="text-muted-foreground">
            {customers.returning} returning customers
          </div>
        </CardFooter>
      </Card>

  
      <Card className="@container/card">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardDescription>Low stock</CardDescription>
            <Badge
              variant="outline"
              className="shrink-0 border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400"
            >
              <IconAlertTriangle />
              Alert
            </Badge>
          </div>
          <CardTitle className="text-2xl font-semibold tabular-nums">
            {lowStock.count}
          </CardTitle>
        </CardHeader>
        <CardFooter className="flex-col items-start gap-1.5 text-sm">
          <div className="line-clamp-1 flex gap-2 font-medium">
            {lowStock.count === 1
              ? "1 item is running low"
              : "Items are running low"}{" "}
            <IconAlertTriangle className="size-4" />
          </div>
          <div className="text-muted-foreground">Restock soon</div>
        </CardFooter>
      </Card>
    </div>
  );
}
