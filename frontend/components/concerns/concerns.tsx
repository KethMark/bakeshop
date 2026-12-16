"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { IconMail } from "@tabler/icons-react";

import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { drawerToast } from "@/components/ui/toast";
import {
  concernStatusPill,
  formatConcernDate,
  replyMailto,
  useAdminConcerns,
  useSetConcernStatus,
  type AdminConcern,
  type ConcernStatus,
} from "@/lib/concerns";
import { cakeErrorMessage } from "@/lib/custom-cakes";
import { timeAgo } from "@/lib/reviews";
import { cn } from "@/lib/utils";

const tabs = ["New", "In progress", "Resolved", "All"] as const;
type Tab = (typeof tabs)[number];

// The admin Concerns page: messages from the contact form and Sugar on the
// left, the chosen one on the right to reply and move along
export function Concerns() {
  const { data: concerns, isPending, isError } = useAdminConcerns();
  const [tab, setTab] = useState<Tab>("New");
  const [chosenId, setChosenId] = useState<number | null>(null);

  const shown =
    concerns?.filter((concern) => tab === "All" || concern.status === tab) ??
    [];
  // Stays open after its status changes, even if it leaves this tab
  const chosen =
    concerns?.find((concern) => concern.id === chosenId) ?? shown[0] ?? null;
  const count = (status: ConcernStatus) =>
    concerns?.filter((concern) => concern.status === status).length ?? 0;

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <div className="px-4 lg:px-6">
        <p className="text-xs tracking-widest text-muted-foreground uppercase">
          Operations workspace
        </p>
        <h1 className="font-serif text-4xl">Concerns</h1>
        <p className="text-xs text-muted-foreground">
          Messages from the contact form and Sugar. Reply by email, then mark
          them resolved.
        </p>
      </div>

      <div className="px-4 lg:px-6">
        <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)}>
          <TabsList>
            {tabs.map((name) => (
              <TabsTrigger key={name} value={name}>
                {name}
                {name !== "All" && name !== "Resolved" && count(name) > 0 && (
                  <span className="tabular-nums"> · {count(name)}</span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div
        className={cn(
          "grid items-start gap-4 px-4 md:gap-6 lg:px-6",
          chosen && "@5xl/main:grid-cols-2",
        )}
      >
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">#</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden @2xl/main:table-cell">
                  Topic
                </TableHead>
                <TableHead className="pr-4 @2xl/main:pr-2">Status</TableHead>
                <TableHead className="hidden pr-4 @2xl/main:table-cell">
                  Received
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending ? (
                Array.from({ length: 3 }, (_, index) => (
                  <TableRow key={index}>
                    <TableCell colSpan={5} className="px-4">
                      <Skeleton className="h-9 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={5} className="px-4 text-destructive">
                    Could not load concerns. Refresh to try again.
                  </TableCell>
                </TableRow>
              ) : shown.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="p-4 whitespace-normal">
                    <EmptyBanner
                      title={
                        tab === "All"
                          ? "No concerns yet"
                          : `Nothing ${tab.toLowerCase()}`
                      }
                      description="When a customer writes through the contact form or Sugar, it shows up here."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                shown.map((concern) => (
                  <TableRow
                    key={concern.id}
                    data-state={
                      concern.id === chosen?.id ? "selected" : undefined
                    }
                    className="cursor-pointer"
                    onClick={() => setChosenId(concern.id)}
                  >
                    <TableCell className="pl-4 tabular-nums">
                      <button
                        type="button"
                        className="text-left font-medium"
                        onClick={() => setChosenId(concern.id)}
                      >
                        {concern.code}
                      </button>
                    </TableCell>
                    <TableCell className="max-w-48 whitespace-normal">
                      {concern.customer.name}
                      {/* On narrow screens the topic and time sit here */}
                      <span className="block truncate text-xs text-muted-foreground @2xl/main:hidden">
                        {concern.topic} · {timeAgo(concern.createdAt)}
                      </span>
                    </TableCell>
                    <TableCell className="hidden max-w-40 truncate text-muted-foreground @2xl/main:table-cell">
                      {concern.topic}
                    </TableCell>
                    <TableCell className="pr-4 @2xl/main:pr-2">
                      <Badge
                        variant="outline"
                        className={concernStatusPill[concern.status]}
                      >
                        {concern.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden pr-4 text-muted-foreground @2xl/main:table-cell">
                      {timeAgo(concern.createdAt)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Card>

        {chosen && <ConcernDetail key={chosen.id} concern={chosen} />}
      </div>
    </div>
  );
}

function ConcernDetail({ concern }: { concern: AdminConcern }) {
  const setStatus = useSetConcernStatus();

  function move(status: ConcernStatus, done: string) {
    void drawerToast
      .promise(setStatus.mutateAsync({ id: concern.id, status }), {
        loading: { title: "Saving..." },
        success: { title: done },
        error: (error: unknown) => ({
          title: cakeErrorMessage(error, "Could not save. Please try again."),
        }),
      })
      .catch(() => {
        // The toast already shows what went wrong
      });
  }

  const details: [string, React.ReactNode][] = [
    [
      "Customer",
      <Link
        key="customer"
        href={`/admin/customers/${concern.customer.id}`}
        className="underline underline-offset-4"
      >
        {concern.customer.name}
      </Link>,
    ],
    ["Reply to", concern.customer.email],
    ["Order", concern.order],
    [
      "Review",
      concern.review ? (
        <Link
          key="review"
          href={`/admin/customers/${concern.review.writer.id}#review-${concern.review.id}`}
          className="underline underline-offset-4"
        >
          {concern.review.writer.name} on {concern.review.product}
        </Link>
      ) : (
        concern.topic === "Report a review" && "Removed or not linked"
      ),
    ],
    ["Sent from", concern.source === "sugar" ? "Sugar chat" : "Contact form"],
    ["Received", formatConcernDate(concern.createdAt)],
    ["Resolved", concern.resolvedAt && formatConcernDate(concern.resolvedAt)],
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          {concern.code} · {concern.topic}
          <Badge
            variant="outline"
            className={concernStatusPill[concern.status]}
          >
            {concern.status}
          </Badge>
        </CardTitle>
        <CardDescription>
          Replies go from your own email app. The customer isn&apos;t emailed
          when the status changes.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {details.map(
            ([label, value]) =>
              value && (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 wrap-anywhere">{value}</dd>
                </div>
              ),
          )}
        </dl>
        <p className="rounded-xl bg-brand-banner p-3 text-sm whitespace-pre-line">
          {concern.message}
        </p>
        {concern.photo && (
          <a
            href={concern.photo}
            target="_blank"
            rel="noreferrer"
            className="relative size-40 overflow-hidden rounded-xl bg-muted"
          >
            <Image
              src={concern.photo}
              unoptimized
              alt={`Photo from ${concern.customer.name}`}
              fill
              sizes="160px"
              className="object-cover"
            />
          </a>
        )}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <a
          href={replyMailto(concern)}
          className={buttonVariants()}
          onClick={() => {
            if (concern.status === "New")
              move("In progress", "Moved to In progress.");
          }}
        >
          <IconMail aria-hidden="true" />
          Reply by email
        </a>
        {concern.status === "New" && (
          <Button
            variant="outline"
            disabled={setStatus.isPending}
            onClick={() => move("In progress", "Moved to In progress.")}
          >
            Mark in progress
          </Button>
        )}
        {concern.status === "Resolved" ? (
          <Button
            variant="outline"
            disabled={setStatus.isPending}
            onClick={() => move("In progress", "Reopened.")}
          >
            Reopen
          </Button>
        ) : (
          <Button
            variant="outline"
            disabled={setStatus.isPending}
            onClick={() => move("Resolved", "Marked resolved.")}
          >
            Mark resolved
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
