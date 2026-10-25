import {
  IconAlertTriangle,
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

const stats = [
  {
    title: "Monthly sales",
    value: "$12,450.00",
    change: "+12.5%",
    icon: IconTrendingUp,
    footer: "Trending up this month",
    sub: "Compared to last month",
  },
  {
    title: "Orders",
    value: "342",
    change: "+8.2%",
    icon: IconTrendingUp,
    footer: "18 pending orders",
    sub: "6 ready for pickup",
  },
  {
    title: "New customers",
    value: "58",
    change: "+3.1%",
    icon: IconTrendingUp,
    footer: "Growing this month",
    sub: "21 returning customers",
  },
  {
    title: "Low stock",
    value: "5",
    change: "Alert",
    icon:   IconAlertTriangle,
    footer: "Butter, flour and 3 more",
    sub: "Restock soon",
  },
];

export function SectionCards() {
  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
      {stats.map((stat) => (
        <Card key={stat.title} className="@container/card">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardDescription>{stat.title}</CardDescription>
              <Badge variant="outline" className="shrink-0">
                <stat.icon />
                {stat.change}
              </Badge>
            </div>
            <CardTitle className="text-2xl font-semibold tabular-nums">
              {stat.value}
            </CardTitle>
          </CardHeader>
          <CardFooter className="flex-col items-start gap-1.5 text-sm">
            <div className="line-clamp-1 flex gap-2 font-medium">
              {stat.footer} <stat.icon className="size-4" />
            </div>
            <div className="text-muted-foreground">{stat.sub}</div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
