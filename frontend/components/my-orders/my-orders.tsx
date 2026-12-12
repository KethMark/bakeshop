"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { IconLock, IconReceipt } from "@tabler/icons-react";

import { ReviewForm } from "@/components/bakeshop/review-dialog";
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
import { Skeleton } from "@/components/ui/skeleton";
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
            <BreadcrumbPage className="font-semibold">My Orders</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <h1 className="mb-4 text-2xl font-bold">My Orders</h1>

      {isSessionPending ||
      (session && (orders.isPending || cakeRequests.isPending)) ? (
        <div className="space-y-4">
          <Skeleton className="h-8 w-72 rounded-full" />
          <Skeleton className="h-48 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : !session ? (
        <EmptyCard
          icon={<IconLock className="size-7" stroke={1.5} />}
          title="Sign in to see your orders"
          body="Track deliveries and rate what you received."
          action={{ href: "/login", label: "Sign in" }}
        />
      ) : orders.isError ? (
        <p
          role="alert"
          className="rounded-xl border p-5 text-sm text-destructive"
        >
          Could not load your orders. Refresh the page to try again.
        </p>
      ) : all.length === 0 && requests.length === 0 ? (
        <EmptyCard
          icon={<IconReceipt className="size-7" stroke={1.5} />}
          title="No orders yet"
          body="Your orders and their status will show here."
          action={{ href: "/", label: "Start shopping" }}
        />
      ) : (
        <>
          <div
            role="group"
            aria-label="Filter orders"
            className="mb-4 flex gap-2 overflow-x-auto pb-1"
          >
            {filters.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors",
                  filter === value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted",
                )}
              >
                {label}
              </button>
            ))}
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
              <p className="rounded-xl border p-5 text-sm text-muted-foreground">
                {filter === "active"
                  ? "Nothing in progress right now."
                  : filter === "cancelled"
                    ? "No cancelled orders."
                    : "No delivered orders yet."}
              </p>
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

type EmptyCardProps = {
  icon: ReactNode;
  title: string;
  body: string;
  action: { href: string; label: string };
};

function EmptyCard({ icon, title, body, action }: EmptyCardProps) {
  return (
    <section className="flex flex-col items-center gap-2 rounded-xl border px-6 py-12 text-center">
      <span className="text-muted-foreground">{icon}</span>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="text-sm text-muted-foreground">{body}</p>
      <Link
        href={action.href}
        className={cn(buttonVariants(), "mt-2 rounded-full px-5")}
      >
        {action.label}
      </Link>
    </section>
  );
}
