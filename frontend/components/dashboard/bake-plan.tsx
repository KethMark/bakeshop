"use client";

import {
  IconAlertTriangle,
  IconMessageCircle,
  IconSparkles,
} from "@tabler/icons-react";

import { ParLevelDialog } from "@/components/inventory/restock-dialog";
import { askSugar } from "@/components/sugar/sugar-launcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useBakePlan, type BakePlan as Plan } from "@/lib/bake-plan";
import { AddBakeDialog } from "./add-bake-dialog";
import { DashboardTableCard, TableStateRows } from "./dashboard-table-card";

const sugarBadge = "border-brand-caramel/30 bg-brand-banner text-brand-caramel";
const mayRunOutBadge =
  "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-400";

// "Sat Dec 12" from "2026-12-12". Read as UTC so the day can't shift.
function planDay(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

// "6:12 AM" in Philippine time
function writtenTime(writtenAt: string) {
  return new Date(writtenAt).toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
}

// Today's bake plan on the Overview: how many of each product to bake, worked
// out from past orders, with Sugar's notes on why
export function BakePlan() {
  const { data: plan, isPending, isError } = useBakePlan();

  return (
    <div className="px-4 lg:px-6">
      <DashboardTableCard
        title={
          <span className="flex items-center gap-2">
            {plan ? `Bake plan for today, ${planDay(plan.day)}` : "Bake plan"}
            <Badge variant="outline" className={sugarBadge}>
              <IconSparkles /> Sugar
            </Badge>
          </span>
        }
        description={
          isPending ? (
            <Skeleton className="mt-1 h-4 w-72" />
          ) : (
            (plan?.notes?.summary ??
            "How many of each product to bake, from what usually sells today.")
          )
        }
        actions={
          plan &&
          plan.items.length > 0 && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => askSugar("Why this bake plan for today?")}
              >
                <IconMessageCircle /> Ask Sugar why
              </Button>
              <AddBakeDialog items={plan.items} />
            </>
          )
        }
        footer={plan && plan.items.length > 0 && <PlanFooter plan={plan} />}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Product</TableHead>
              <TableHead className="text-right">Expected to sell</TableHead>
              <TableHead className="text-right">In stock</TableHead>
              <TableHead className="text-right">Bake</TableHead>
              <TableHead className="hidden pr-4 @3xl/main:table-cell">
                Why
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!plan || plan.items.length === 0 ? (
              <TableStateRows
                columns={5}
                isPending={isPending}
                message={
                  isError
                    ? "Couldn't load the bake plan. Refresh to try again."
                    : "Nothing to plan yet. The plan starts once there are a few weeks of orders."
                }
              />
            ) : (
              plan.items.map((item) => {
                const note = plan.notes?.items.find(
                  (n) => n.productId === item.productId,
                );

                return (
                  <TableRow key={item.productId}>
                    <TableCell className="pl-4 font-medium">
                      <div className="flex items-center gap-2">
                        {item.name}
                        {note?.flag === "mayRunOut" && (
                          <Badge variant="outline" className={mayRunOutBadge}>
                            <IconAlertTriangle /> May sell out
                          </Badge>
                        )}
                        {note?.flag === "slow" && (
                          <Badge
                            variant="outline"
                            className="text-muted-foreground"
                          >
                            Slow
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.expected}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.stock}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {item.bake > 0 ? (
                        item.bake
                      ) : (
                        <span className="font-normal text-muted-foreground">
                          None
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="hidden max-w-80 pr-4 whitespace-normal text-muted-foreground @3xl/main:table-cell">
                      {note?.why}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </DashboardTableCard>
    </div>
  );
}

function PlanFooter({ plan }: { plan: Plan }) {
  const tip = plan.notes?.tip;
  const product = tip && plan.items.find((i) => i.productId === tip.productId);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      {tip && product ? (
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">Tip from Sugar:</span>{" "}
          set {product.name}&apos;s par level from {product.parStock} to{" "}
          {tip.parStock}.{" "}
          <ParLevelDialog
            product={{ ...product, id: product.productId }}
            suggested={tip.parStock}
            reason={tip.reason}
            trigger={
              <Button variant="link" size="sm" className="h-auto px-0">
                Change it
              </Button>
            }
          />
        </p>
      ) : (
        <p className="text-muted-foreground">
          Expected is the average sold on {plan.weekday}s over the last 8 weeks.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {plan.writtenAt
          ? `Sugar's notes from ${writtenTime(plan.writtenAt)}`
          : "Sugar's notes aren't available right now."}
      </p>
    </div>
  );
}
