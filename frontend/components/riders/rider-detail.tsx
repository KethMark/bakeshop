"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconEdit,
  IconId,
  IconPackage,
} from "@tabler/icons-react";

import {
  initials,
  Section,
  SectionEmpty,
  Stat,
} from "@/components/customers/customer-detail";
import {
  clockTime,
  DeliveredCard,
  dropOff,
} from "@/components/rider/delivered-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useAdminRider,
  useAdminRiderDay,
  useAdminRiderTrail,
} from "@/lib/admin-riders";
import { formatDate } from "@/lib/admin-customers";
import { peso } from "@/lib/products";
import { shopToday } from "@/lib/rider";
import { cn } from "@/lib/utils";

import { RiderStatusBadge } from "./columns";
import { RiderFormDialog } from "./rider-form-dialog";
import type { RiderDetails } from "./schema";

// The map loads only on this page
const RiderTrailMap = dynamic(
  () => import("./rider-trail-map").then(({ RiderTrailMap }) => RiderTrailMap),
  {
    ssr: false,
    loading: () => <Skeleton className="size-full rounded-none" />,
  },
);

// Date-only values are kept at midnight UTC
const day = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function RiderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const riderId = decodeURIComponent(id);
  const { data: rider, isPending, isError } = useAdminRider(riderId);

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <Link
        href="/admin/riders"
        className="flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
      >
        <IconArrowLeft className="size-3.5" aria-hidden="true" />
        Riders
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        {isPending ? (
          <Skeleton className="h-96 rounded-xl" />
        ) : isError ? (
          <Alert variant="destructive">
            <IconAlertCircle aria-hidden="true" />
            <AlertTitle>Could not load this rider</AlertTitle>
            <AlertDescription>
              They may have been removed, or you may need to sign in again.
            </AlertDescription>
          </Alert>
        ) : (
          <RiderProfile rider={rider} />
        )}
        <RiderDeliveries riderId={riderId} />
      </div>
    </div>
  );
}

function RiderProfile({ rider }: { rider: RiderDetails }) {
  const [editing, setEditing] = useState(false);
  const { profile } = rider;

  return (
    <section className="grid gap-4 rounded-xl border p-4 sm:p-5">
      <header className="flex items-center gap-3">
        <Avatar className="size-12">
          <AvatarFallback>{initials(rider.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h1 className="text-lg font-semibold wrap-anywhere">
            {profile?.fullName ?? rider.name}
          </h1>
          <p className="truncate text-xs text-muted-foreground">
            {rider.email}
          </p>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-2">
        <RiderStatusBadge status={rider.status} />
        {profile?.verifiedAt && (
          <span className="text-xs text-muted-foreground">
            Verified {formatDate(profile.verifiedAt)}
          </span>
        )}
      </div>

      {profile ? (
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-1">
          <Detail label="Mobile">{profile.mobile}</Detail>
          <Detail label="Home">
            {profile.street}, {profile.barangay}, {profile.city}
          </Detail>
          <Detail label="Motorbike plate">{profile.plateNumber}</Detail>
          <Detail label="Birthday">
            {day.format(new Date(profile.birthday))}
          </Detail>
          <Detail label="Driver's license">
            {profile.licenseNumber} · expires{" "}
            {day.format(new Date(profile.licenseExpiresAt))}
            {(rider.status === "License expired" ||
              profile.licenseExpiresSoon) && (
              <span
                className={cn(
                  "block text-xs",
                  rider.status === "License expired"
                    ? "text-destructive"
                    : "text-amber-700 dark:text-amber-400",
                )}
              >
                {rider.status === "License expired"
                  ? "Expired. Update it to give them orders again."
                  : "Expires within 30 days."}
              </span>
            )}
          </Detail>
          {profile.secondIdType && (
            <Detail label={profile.secondIdType}>
              {profile.secondIdNumber}
            </Detail>
          )}
          <Detail label="Emergency contact">
            {profile.emergencyName} ({profile.emergencyRelationship}) ·{" "}
            {profile.emergencyPhone}
            <span
              className={cn(
                "block text-xs",
                profile.emergencyConfirmedAt
                  ? "text-green-700 dark:text-green-400"
                  : "text-amber-700 dark:text-amber-400",
              )}
            >
              {profile.emergencyConfirmedAt
                ? "Confirmed by phone"
                : "Not called yet"}
            </span>
          </Detail>
          <Detail label="ID photos">
            <span className="mt-1 flex gap-2">
              {Object.entries(profile.photos).map(
                ([name, url]) =>
                  url && (
                    <a
                      key={name}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="block h-14 w-20 overflow-hidden rounded-md border bg-muted"
                    >
                      {/* A short-lived signed link, so next/image can't load it */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`ID photo: ${name}`}
                        className="size-full object-cover"
                      />
                    </a>
                  ),
              )}
            </span>
          </Detail>
        </dl>
      ) : (
        <p className="text-sm text-muted-foreground">
          Added before riders needed a valid ID. Add their details to give them
          orders.
        </p>
      )}

      <Button variant="outline" onClick={() => setEditing(true)}>
        {profile ? (
          <IconEdit data-icon="inline-start" aria-hidden="true" />
        ) : (
          <IconId data-icon="inline-start" aria-hidden="true" />
        )}
        {profile
          ? rider.status === "Verified"
            ? "Edit details"
            : "Edit and verify"
          : "Add details"}
      </Button>

      {editing && (
        <RiderFormDialog editing={rider} open={editing} setOpen={setEditing} />
      )}
    </section>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}

// The day's delivered orders: a table on wider screens, cards on phones
function RiderDeliveries({ riderId }: { riderId: string }) {
  const [date, setDate] = useState(shopToday);
  const { data, isPending, isError } = useAdminRiderDay(riderId, date);
  const { data: trail = [] } = useAdminRiderTrail(riderId, date);

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Deliveries</h2>
        <Input
          type="date"
          aria-label="Day"
          value={date}
          max={shopToday()}
          onChange={(event) => {
            if (event.target.value) setDate(event.target.value);
          }}
          className="w-auto rounded-md"
        />
      </div>

      {isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : isError ? (
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load this day</AlertTitle>
          <AlertDescription>Refresh the page to try again.</AlertDescription>
        </Alert>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat label="Delivered" value={data.delivered} />
            <Stat label="Items" value={data.items} />
            <Stat
              label="Cash collected"
              value={peso.format(data.collected)}
              hint="Cash on delivery"
            />
            <Stat
              label="Avg. shop to door"
              value={
                data.averageMinutes === null
                  ? "—"
                  : `${data.averageMinutes} min`
              }
            />
          </dl>

          {(trail.length > 0 || data.delivered > 0) && (
            <Section title="Trail">
              <div className="h-72 bg-muted lg:h-96">
                <RiderTrailMap trail={trail} deliveries={data.deliveries} />
              </div>
              <p className="px-4 py-2 text-xs text-muted-foreground">
                Blue is where their phone was while delivering. Kept for 30
                days.
              </p>
            </Section>
          )}

          <Section title="Delivered orders" count={data.delivered}>
            {data.deliveries.length === 0 ? (
              <SectionEmpty
                icon={<IconPackage />}
                title="Nothing delivered this day"
              />
            ) : (
              <>
                <ul className="grid gap-3 p-3 md:hidden">
                  {data.deliveries.map((order) => (
                    <DeliveredCard key={order.id} order={order} />
                  ))}
                </ul>
                <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="px-4">Order</TableHead>
                        <TableHead className="px-4">Customer</TableHead>
                        <TableHead className="px-4 text-right">Items</TableHead>
                        <TableHead className="px-4">Left shop</TableHead>
                        <TableHead className="px-4">Delivered</TableHead>
                        <TableHead className="px-4">Took</TableHead>
                        <TableHead className="px-4 text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.deliveries.map((order) => (
                        <TableRow key={order.id}>
                          <TableCell className="px-4 py-3 font-medium">
                            {order.orderId}
                          </TableCell>
                          <TableCell className="px-4 py-3 whitespace-normal">
                            <p>{order.recipientName ?? "Customer"}</p>
                            <p className="text-xs text-muted-foreground">
                              {order.barangay}, {order.city}
                            </p>
                          </TableCell>
                          <TableCell
                            className="px-4 py-3 text-right tabular-nums"
                            title={order.items
                              .map(
                                ({ name, quantity }) => `${name} ×${quantity}`,
                              )
                              .join(", ")}
                          >
                            {order.itemCount}
                          </TableCell>
                          <TableCell className="px-4 py-3 tabular-nums">
                            {order.outForDeliveryAt
                              ? clockTime.format(
                                  new Date(order.outForDeliveryAt),
                                )
                              : "—"}
                          </TableCell>
                          <TableCell className="px-4 py-3 tabular-nums">
                            <p>
                              {clockTime.format(new Date(order.deliveredAt))}
                            </p>
                            <p className="text-xs whitespace-normal text-muted-foreground">
                              {dropOff(order)}
                            </p>
                          </TableCell>
                          <TableCell className="px-4 py-3 tabular-nums">
                            {order.minutes === null
                              ? "—"
                              : `${order.minutes} min`}
                          </TableCell>

                          <TableCell className="px-4 py-3 text-right font-medium tabular-nums">
                            {peso.format(order.total)}
                            {order.paymentMethod !== "cod" && (
                              <p className="text-xs font-normal text-muted-foreground">
                                Paid online
                              </p>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
