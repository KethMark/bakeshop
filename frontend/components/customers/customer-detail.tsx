"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useSearchParams } from "next/navigation";
import {
  IconArrowBackUp,
  IconArrowLeft,
  IconBan,
  IconMapPin,
  IconMessageCircle,
  IconReceipt,
  IconShoppingBag,
  IconStar,
  IconTrash,
} from "@tabler/icons-react";

import { ReviewPhotos } from "@/components/bakeshop/review-photos";
import { Stars } from "@/components/bakeshop/star-rating";
import { OrderStatusCell } from "@/components/orders/order-status-cell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { drawerToast } from "@/components/ui/toast";
import { formatDate, useAdminCustomer } from "@/lib/admin-customers";
import { orderPaymentText } from "@/lib/admin-orders";
import { useSetConcernStatus, type AdminConcern } from "@/lib/concerns";
import { cakeErrorMessage } from "@/lib/custom-cakes";
import { peso } from "@/lib/products";

import { BlockButton, RemoveReviewDialog } from "./customer-actions";
import { Paged } from "./paged-list";
import type { CustomerDetail } from "./schema";

const placedAt = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: customer, isPending, isError } = useAdminCustomer(
    decodeURIComponent(id),
  );

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <Link
        href="/admin/customers"
        className="flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <IconArrowLeft className="size-3.5" aria-hidden="true" />
        Customers
      </Link>

      {isPending ? (
        <>
          <Skeleton className="h-16 w-80" />
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </>
      ) : isError ? (
        <p role="alert" className="rounded-lg border p-5 text-sm text-destructive">
          Could not load this customer. They may not exist, or you may need to
          sign in again.
        </p>
      ) : (
        <CustomerDetailView customer={customer} />
      )}
    </div>
  );
}

const customerTabs = [
  "orders",
  "concerns",
  "reviews",
  "addresses",
  "cart",
] as const;
type CustomerTab = (typeof customerTabs)[number];

function CustomerDetailView({ customer }: { customer: CustomerDetail }) {
  const { stats } = customer;
  // ?tab=concerns opens that tab, e.g. from the Concerns page
  const asked = useSearchParams().get("tab");
  const [tab, setTab] = useState<CustomerTab>(
    customerTabs.find((name) => name === asked) ?? "orders",
  );
  // The review (or one of its photos) the admin is about to remove
  const [removing, setRemoving] = useState<{
    review: CustomerDetail["reviews"][number];
    index?: number;
  } | null>(null);

  return (
    <>
      <header className="flex flex-wrap items-center gap-4">
        <Avatar className="size-12">
          <AvatarFallback>{initials(customer.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h1 className="font-serif text-3xl wrap-anywhere">
            {customer.name}{" "}
            {customer.block && (
              <Badge variant="destructive" className="align-middle font-sans">
                Blocked
              </Badge>
            )}
          </h1>
          <p className="text-xs text-muted-foreground">
            {customer.email} · Joined {formatDate(customer.joinedAt)}
          </p>
        </div>
        <BlockButton customer={customer} />
      </header>

      {customer.block && (
        <p
          role="status"
          className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
        >
          <IconBan
            className="mt-0.5 size-5 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <span>
            <span className="font-semibold">
              Blocked on {formatDate(customer.block.blockedAt)}
            </span>{" "}
            · {customer.block.reason}
            {customer.block.note && (
              <span className="block text-xs text-muted-foreground wrap-anywhere">
                Note: {customer.block.note}
              </span>
            )}
          </span>
        </p>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Orders" value={stats.orders} />
        <Stat
          label="Total spent"
          value={peso.format(stats.totalSpent)}
          hint="Delivered orders"
        />
        <Stat label="Average order" value={peso.format(stats.averageOrder)} />
        <Stat label="Last order" value={formatDate(stats.lastOrderAt)} />
        <Stat label="Reviews" value={stats.reviews} />
      </dl>

      <Tabs value={tab} onValueChange={(next) => setTab(next as CustomerTab)}>
        <div className="overflow-x-auto border-b">
          <TabsList variant="line">
            <TabsTrigger value="orders" className="px-3">
              <IconReceipt aria-hidden="true" />
              Orders
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {customer.orders.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="concerns" className="px-3">
              <IconMessageCircle aria-hidden="true" />
              Concerns
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {customer.concerns.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="reviews" className="px-3">
              <IconStar aria-hidden="true" />
              Reviews
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {customer.reviews.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="addresses" className="px-3">
              <IconMapPin aria-hidden="true" />
              Addresses
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {customer.addresses.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="cart" className="px-3">
              <IconShoppingBag aria-hidden="true" />
              Cart
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                {customer.cart.length}
              </span>
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="orders" className="pt-2">
          <Section title="Orders" count={customer.orders.length}>
            {customer.orders.length === 0 ? (
              <Empty icon={<IconReceipt />}>No orders yet.</Empty>
            ) : (
              <Paged items={customer.orders} label="orders">
                {(orders) => (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="text-left text-xs text-muted-foreground">
                        <tr className="border-b">
                          <th className="px-4 py-2 font-medium">Order</th>
                          <th className="px-4 py-2 font-medium">Items</th>
                          <th className="px-4 py-2 text-right font-medium">Total</th>
                          <th className="px-4 py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {orders.map((order) => (
                          <tr key={order.id} className="align-middle">
                            <td className="px-4 py-3 whitespace-nowrap">
                              <p className="font-medium">{order.orderId}</p>
                              <p className="text-xs text-muted-foreground">
                                {placedAt.format(new Date(order.createdAt))}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {order.items
                                .map(
                                  (item) =>
                                    `${item.name} ×${item.quantity}` +
                                    (item.message ? ` “${item.message}”` : ""),
                                )
                                .join(", ")}
                            </td>
                            <td className="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                              {peso.format(order.total)}
                              <p className="text-xs font-normal text-muted-foreground">
                                {orderPaymentText(order)}
                              </p>
                            </td>
                            <td className="w-1 px-4 py-3">
                              {/* The same control as the Orders page */}
                              <OrderStatusCell order={order} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Paged>
            )}
          </Section>
        </TabsContent>
        <TabsContent value="concerns" className="pt-2">
          <Section title="Resolved concerns" count={customer.concerns.length}>
            {customer.concerns.length === 0 ? (
              <Empty icon={<IconMessageCircle />}>No resolved concerns.</Empty>
            ) : (
              <Paged items={customer.concerns} label="concerns">
          {(concerns) => (
            <ul className="divide-y">
              {concerns.map((concern) => (
                <ResolvedConcern key={concern.id} concern={concern} />
              ))}
            </ul>
          )}
              </Paged>
            )}
          </Section>
        </TabsContent>
        <TabsContent value="reviews" className="pt-2">
          <Section title="Reviews" count={customer.reviews.length}>
              {customer.reviews.length === 0 ? (
                <Empty icon={<IconStar />}>No reviews yet.</Empty>
              ) : (
                <Paged items={customer.reviews} label="reviews">
                  {(reviews) => (
                    <ul className="divide-y">
                      {reviews.map((review) => (
                        <li
                          key={review.id}
                          id={`review-${review.id}`}
                          className="scroll-mt-20 px-4 py-3 target:bg-brand-banner"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Link
                              href={`/products/${review.productId}`}
                              className="truncate text-sm font-medium hover:underline"
                            >
                              {review.productName}
                            </Link>
                            <span
                              role="img"
                              aria-label={`${review.rating} out of 5 stars`}
                              className="shrink-0"
                            >
                              <Stars value={review.rating} />
                            </span>
                          </div>
                          {review.comment && (
                            <p className="mt-1 text-xs wrap-anywhere text-foreground/80">
                              &ldquo;{review.comment}&rdquo;
                            </p>
                          )}
                          <ReviewPhotos
                            photos={review.photos}
                            name={customer.name}
                            onRemove={(index) => setRemoving({ review, index })}
                            caption={
                              <>
                                <span className="font-semibold">
                                  {review.productName}
                                </span>
                                {review.comment && (
                                  <p className="mx-auto mt-1 max-w-md text-foreground/80 wrap-anywhere">
                                    {review.comment}
                                  </p>
                                )}
                              </>
                            }
                          />
                          <div className="mt-0.5 flex items-center justify-between gap-2">
                            <p className="text-xs text-muted-foreground">
                              {formatDate(review.createdAt)}
                            </p>
                            <Button
                              variant="ghost"
                              size="xs"
                              className="text-destructive"
                              onClick={() => setRemoving({ review })}
                            >
                              <IconTrash aria-hidden="true" />
                              Remove review
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Paged>
              )}
            </Section>
        </TabsContent>
        <TabsContent value="addresses" className="pt-2">
          <Section title="Saved addresses" count={customer.addresses.length}>
              {customer.addresses.length === 0 ? (
                <Empty icon={<IconMapPin />}>No saved addresses.</Empty>
              ) : (
                <Paged items={customer.addresses} label="addresses">
                  {(addresses) => (
                    <ul className="divide-y">
                      {addresses.map((address) => (
                        <li key={address.id} className="px-4 py-3">
                          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
                            {address.recipientName ?? "No recipient name"}
                            {address.isDefault && (
                              <Badge variant="secondary">Default</Badge>
                            )}
                            {address.label && (
                              <Badge variant="outline">{address.label}</Badge>
                            )}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground wrap-anywhere">
                            {address.street}, {address.barangay}, {address.city},{" "}
                            {address.province}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {address.phone}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </Paged>
              )}
            </Section>
        </TabsContent>
        <TabsContent value="cart" className="pt-2">
          <Section title="In cart now" count={customer.cart.length}>
              {customer.cart.length === 0 ? (
                <Empty icon={<IconShoppingBag />}>Their cart is empty.</Empty>
              ) : (
                <>
                  <Paged items={customer.cart} label="cart items">
                    {(cart) => (
                      <ul className="divide-y">
                        {cart.map((item) => (
                          <li
                            key={item.productId}
                            className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                          >
                            <span className="min-w-0 truncate">
                              {item.name}{" "}
                              <span className="text-muted-foreground">
                                ×{item.quantity}
                              </span>
                            </span>
                            <span className="shrink-0 tabular-nums">
                              {peso.format(item.price * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Paged>
                  <p className="border-t px-4 py-2 text-xs text-muted-foreground">
                    Added but not ordered yet, at today&apos;s prices.
                  </p>
                </>
              )}
            </Section>
        </TabsContent>
      </Tabs>

      <RemoveReviewDialog
        customer={customer}
        target={removing}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

// One resolved concern, view only. Reopening moves it back to the Concerns
// page's In progress tab.
function ResolvedConcern({ concern }: { concern: AdminConcern }) {
  const setStatus = useSetConcernStatus();

  function reopen() {
    void drawerToast
      .promise(
        setStatus.mutateAsync({ id: concern.id, status: "In progress" }),
        {
          loading: { title: "Saving..." },
          success: { title: `Reopened ${concern.code}.` },
          error: (error: unknown) => ({
            title: cakeErrorMessage(error, "Could not save. Please try again."),
          }),
        },
      )
      .catch(() => {
        // The toast already shows what went wrong
      });
  }

  return (
    <li id={`concern-${concern.id}`} className="scroll-mt-20 px-4 py-3 target:bg-brand-banner">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-medium wrap-anywhere">
          {concern.code} · {concern.topic}
        </p>
        {concern.resolvedAt && (
          <p className="shrink-0 text-xs text-muted-foreground">
            Resolved {formatDate(concern.resolvedAt)}
          </p>
        )}
      </div>
      {concern.order && (
        <p className="text-xs text-muted-foreground">Order {concern.order}</p>
      )}
      <div className="mt-1.5 flex items-start gap-3">
        {concern.photo && (
          <a
            href={concern.photo}
            target="_blank"
            rel="noreferrer"
            className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-muted"
          >
            <Image
              src={concern.photo}
              unoptimized
              alt={`Photo from ${concern.customer.name}`}
              fill
              sizes="48px"
              className="object-cover"
            />
          </a>
        )}
        <p className="min-w-0 flex-1 text-xs whitespace-pre-line wrap-anywhere text-foreground/80">
          &ldquo;{concern.message}&rdquo;
        </p>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {concern.source === "sugar" ? "Sugar chat" : "Contact form"}
        </p>
        <Button
          variant="ghost"
          size="xs"
          disabled={setStatus.isPending}
          onClick={reopen}
        >
          <IconArrowBackUp aria-hidden="true" />
          Reopen
        </Button>
      </div>
    </li>
  );
}

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="rounded-lg bg-muted/60 p-4">
      <dt className="text-xs text-muted-foreground">
        {label}
        {hint && <span className="sr-only"> ({hint})</span>}
      </dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
      {hint && (
        <p aria-hidden="true" className="text-[11px] text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

// One card per section: a header with the title and count, then the rows
export function Section({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border bg-background">
      <h2 className="flex items-center gap-2 border-b px-4 py-3 text-sm font-semibold">
        {title}
        {count !== undefined && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
            {count}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}

export function Empty({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground [&_svg]:size-4">
      <span aria-hidden="true">{icon}</span>
      {children}
    </p>
  );
}