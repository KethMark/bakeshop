"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { IconAlertCircle, IconLock, IconReceipt } from "@tabler/icons-react";

import { ReviewForm } from "@/components/bakeshop/review-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useSession } from "@/lib/auth";
import { useMyCakeRequests } from "@/lib/custom-cakes";
import {
  isActive,
  isCancelled,
  isDelivered,
  productsToRate,
  useMyOrders,
  type MyOrderItem,
} from "@/lib/my-orders";
import { shortName } from "@/lib/reviews";
import { cn } from "@/lib/utils";

import { CakeRequestCard } from "./cake-request-card";
import { OrderCard } from "./order-card";

type Filter = "all" | "active" | "delivered" | "cancelled";

export function MyOrders() {
  const { data: session, isPending: isSessionPending } = useSession();
  const orders = useMyOrders(!!session);
  const cakeRequests = useMyCakeRequests(!!session);
  const [filter, setFilter] = useState<Filter>("all");
  // The item whose review dialog is open
  const [reviewing, setReviewing] = useState<MyOrderItem | null>(null);
  // An order opened from a link like /orders#ORD-…, e.g. from Sugar
  const [linked, setLinked] = useState<string | null>(null);
  const loaded = !!orders.data && !!cakeRequests.data;

  useEffect(() => {
    // The linked order shows whatever the filter was
    const readHash = () => {
      const code = decodeURIComponent(window.location.hash.slice(1)) || null;
      setLinked(code);
      if (code) setFilter("all");
    };
    readHash();
    window.addEventListener("hashchange", readHash);
    return () => window.removeEventListener("hashchange", readHash);
  }, []);

  // Once the orders are on the page, scroll to the linked one
  useEffect(() => {
    if (!linked || !loaded) return;
    requestAnimationFrame(() =>
      document
        .getElementById(linked)
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }, [linked, loaded]);

  const all = orders.data ?? [];
  const requests = cakeRequests.data ?? [];
  // Open requests show with orders in progress, and turned-down ones with
  // cancelled orders. An accepted one shows as its order.
  const openRequests = requests.filter(
    (request) => request.status === "New" || request.status === "Price sent",
  );
  const closedRequests = requests.filter(
    (request) =>
      request.status === "Declined" || request.status === "Cancelled",
  );
  const shownRequests =
    filter === "all" || filter === "active"
      ? openRequests
      : filter === "cancelled"
        ? closedRequests
        : [];
  const active = all.filter(isActive);
  const delivered = all.filter(isDelivered);
  const cancelled = all.filter(isCancelled);
  const toRate = productsToRate(all);
  const shown = {
    all,
    active,
    delivered,
    cancelled,
  }[filter];

  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: `All (${all.length + openRequests.length})` },
    {
      value: "active",
      label: `In progress (${active.length + openRequests.length})`,
    },
    {
      value: "delivered",
      label: `Delivered (${delivered.length})${toRate > 0 ? ` · ${toRate} to rate` : ""}`,
    },
    // Only once there is something to show
    ...(cancelled.length + closedRequests.length > 0 || filter === "cancelled"
      ? [
          {
            value: "cancelled" as const,
            label: `Cancelled (${cancelled.length + closedRequests.length})`,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator>/</BreadcrumbSeparator>
          <BreadcrumbItem>
            <BreadcrumbPage className="font-semibold">My orders</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <h1 className="mb-4 text-2xl font-bold">My orders</h1>

      {isSessionPending ||
      (session && (orders.isPending || cakeRequests.isPending)) ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-72 rounded-full" />
          <Skeleton className="h-48 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : !session ? (
        <EmptyCard
          icon={<IconLock aria-hidden="true" />}
          title="Sign in to see your orders"
          body="Track deliveries and rate what you received."
          action={{ href: "/login", label: "Sign in" }}
        />
      ) : orders.isError ? (
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load your orders</AlertTitle>
          <AlertDescription>Refresh the page to try again.</AlertDescription>
        </Alert>
      ) : all.length === 0 && cakeRequests.isLoadingError ? (
        cakeRequestsError
      ) : all.length === 0 && requests.length === 0 ? (
        <EmptyCard
          icon={<IconReceipt aria-hidden="true" />}
          title="No orders yet"
          body="Your orders and their status will show here."
          action={{ href: "/", label: "Start shopping" }}
        />
      ) : (
        <>
          {cakeRequests.isLoadingError && (
            <div className="mb-4">{cakeRequestsError}</div>
          )}

          <div className="-mx-1 -mt-1 mb-3 overflow-x-auto p-1">
            <ToggleGroup
              aria-label="Filter orders"
              variant="outline"
              size="sm"
              value={[filter]}
              // Tapping the picked filter again keeps it on
              onValueChange={([value]) => value && setFilter(value as Filter)}
            >
              {filters.map(({ value, label }) => (
                <ToggleGroupItem
                  key={value}
                  value={value}
                  className="rounded-full text-xs aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                >
                  {label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          {shownRequests.length > 0 && (
            <div className="mb-4 space-y-4">
              {shownRequests.map((request) => (
                <CakeRequestCard key={request.code} request={request} />
              ))}
            </div>
          )}

          {shown.length === 0 ? (
            shownRequests.length > 0 ? null : (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <IconReceipt aria-hidden="true" />
                  </EmptyMedia>
                  <EmptyTitle>
                    {filter === "active"
                      ? "Nothing in progress right now"
                      : filter === "cancelled"
                        ? "No cancelled orders"
                        : "No delivered orders yet"}
                  </EmptyTitle>
                </EmptyHeader>
              </Empty>
            )
          ) : (
            <div className="space-y-4">
              {shown.map((order) => (
                <OrderCard key={order.id} order={order} onRate={setReviewing} />
              ))}
            </div>
          )}
        </>
      )}

      {/* The same review dialog as the product page */}
      <Dialog
        open={reviewing !== null}
        onOpenChange={(open) => {
          if (!open) setReviewing(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          {reviewing && session && (
            <ReviewForm
              key={reviewing.productId}
              productId={reviewing.productId}
              productName={reviewing.name}
              displayName={shortName(session.user.name)}
              existing={reviewing.myReview}
              onDone={() => setReviewing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const cakeRequestsError = (
  <Alert variant="destructive">
    <IconAlertCircle aria-hidden="true" />
    <AlertTitle>Could not load your custom cake requests</AlertTitle>
    <AlertDescription>Refresh the page to try again.</AlertDescription>
  </Alert>
);

type EmptyCardProps = {
  icon: ReactNode;
  title: string;
  body: string;
  action: { href: string; label: string };
};

function EmptyCard({ icon, title, body, action }: EmptyCardProps) {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>
          <h2>{title}</h2>
        </EmptyTitle>
        <EmptyDescription>{body}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Link
          href={action.href}
          className={cn(buttonVariants(), "rounded-full px-5")}
        >
          {action.label}
        </Link>
      </EmptyContent>
    </Empty>
  );
}
