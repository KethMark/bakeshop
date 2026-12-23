"use client";

import Link from "next/link";
import {
  IconArrowBackUp,
  IconArrowUpRight,
  IconCheck,
} from "@tabler/icons-react";

import { ParLevelDialog } from "@/components/inventory/restock-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { drawerToast } from "@/components/ui/toast";
import { inventoryErrorMessage } from "@/lib/inventory";
import { cn } from "@/lib/utils";
import {
  usePlanStepDone,
  type PlanStep,
  type PlanStepAction,
  type WeeklyReport,
} from "@/lib/weekly-report";

const pages: Partial<Record<PlanStepAction, { href: string; label: string }>> =
  {
    openRiders: { href: "/admin/riders", label: "Open Riders" },
    openProducts: { href: "/admin/products", label: "Open Products" },
    openInventory: { href: "/admin/inventory", label: "Open Inventory" },
    openOrders: { href: "/admin/orders", label: "Open Orders" },
  };

const doneBadge =
  "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-400";

// Sugar's plan for the week after the report, with a way to do each step
export function PlanCard({ report }: { report: WeeklyReport }) {
  const plan = report.report?.plan ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {report.latest ? "Plan for this week" : "Plan for the week after"}
        </CardTitle>
        <CardDescription>
          Par level steps tick off once the par level is set. Mark the others
          done when you&apos;ve done them.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ItemGroup className="gap-0 divide-y">
          {plan.map((step, index) => (
            <Item key={index} role="listitem" className="rounded-none px-0">
              <ItemMedia className="size-7 rounded-full bg-muted text-xs font-medium tabular-nums">
                {step.done ? <IconCheck className="size-4" /> : index + 1}
              </ItemMedia>
              <ItemContent>
                <ItemTitle
                  className={
                    step.done ? "text-muted-foreground line-through" : ""
                  }
                >
                  {step.text}
                </ItemTitle>
                <ItemDescription>{step.why}</ItemDescription>
              </ItemContent>
              <ItemActions>
                <StepActions report={report} step={step} index={index} />
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </CardContent>
    </Card>
  );
}

function StepActions({
  report,
  step,
  index,
}: {
  report: WeeklyReport;
  step: PlanStep;
  index: number;
}) {
  const markDone = usePlanStepDone(report.week);

  if (step.action === "setParStock") {
    const product = report.products.find((p) => p.productId === step.productId);
    if (!product || step.parStock === null) return null;

    return step.done ? (
      <Badge variant="outline" className={doneBadge}>
        <IconCheck /> Par level set
      </Badge>
    ) : (
      <ParLevelDialog
        product={{ ...product, id: product.productId }}
        suggested={step.parStock}
        reason={step.why}
        trigger={<Button size="sm">Set par level</Button>}
      />
    );
  }

  const page = pages[step.action];

  return (
    <>
      {page && !step.done && (
        <Link
          href={page.href}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          {page.label}
          <IconArrowUpRight />
        </Link>
      )}
      <Button
        variant={step.done ? "ghost" : "outline"}
        size="sm"
        disabled={markDone.isPending}
        onClick={() =>
          markDone
            .mutateAsync({ step: index, done: !step.done })
            .catch((error: unknown) =>
              drawerToast.add({
                title: inventoryErrorMessage(
                  error,
                  "Couldn't save that. Try again.",
                ),
                type: "error",
              }),
            )
        }
      >
        {step.done ? <IconArrowBackUp /> : <IconCheck />}
        {step.done ? "Undo" : "Mark done"}
      </Button>
    </>
  );
}
