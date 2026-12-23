"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IconArrowBackUp,
  IconCheck,
  IconChevronRight,
  IconCircleCheck,
  IconClock,
  IconMail,
  IconSearch,
} from "@tabler/icons-react";

import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { customerHref } from "@/components/customers/columns";
import { Paged } from "@/components/customers/paged-list";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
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

const tabs = ["New", "In progress", "Resolved", "All"] as const;
type Tab = (typeof tabs)[number];

// The search box matches a code (C-1001), customer name or email, or order
function matches(concern: AdminConcern, query: string) {
  return [
    concern.code,
    concern.customer.name,
    concern.customer.email,
    concern.order ?? "",
  ].some((field) => field.toLowerCase().includes(query));
}

// The admin Concerns page: messages from the contact form and Sugar, 10 a
// page. A row opens the concern in a dialog to reply and move it along. The
// Resolved tab lists customers instead, each linking to their own page.
export function Concerns() {
  const { data: concerns, isPending, isError } = useAdminConcerns();
  const [tab, setTab] = useState<Tab>("New");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);

  const query = search.trim().toLowerCase();
  const shown =
    concerns?.filter(
      (concern) =>
        (tab === "All" || concern.status === tab) &&
        (!query || matches(concern, query)),
    ) ?? [];
  // Stays open after its status changes, even if it leaves this tab
  const open = concerns?.find((concern) => concern.id === openId) ?? null;
  const count = (status: ConcernStatus) =>
    concerns?.filter((concern) => concern.status === status).length ?? 0;

  const status = isPending ? (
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
            query
              ? "No matches"
              : tab === "All"
                ? "No concerns yet"
                : `Nothing ${tab.toLowerCase()}`
          }
          description={
            query
              ? "Try another name, code or order number."
              : "When a customer writes through the contact form or Sugar, it shows up here."
          }
        />
      </TableCell>
    </TableRow>
  ) : null;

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

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 lg:px-6">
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
        <InputGroup className="w-full @2xl/main:w-72">
          <InputGroupAddon>
            <IconSearch aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            aria-label="Search concerns"
            placeholder="Search name, code or order"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </InputGroup>
      </div>

      <div className="px-4 lg:px-6">
        <Card className="gap-0 py-0">
          {tab === "Resolved" ? (
            <ResolvedByCustomer concerns={shown} status={status} />
          ) : (
            <Paged key={`${tab}-${query}`} items={shown} label="concerns">
              {(page) => (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pl-4">#</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead className="hidden @2xl/main:table-cell">
                        Topic
                      </TableHead>
                      <TableHead className="pr-4 @2xl/main:pr-2">
                        Status
                      </TableHead>
                      <TableHead className="hidden pr-4 @2xl/main:table-cell">
                        Received
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {status ??
                      page.map((concern) => (
                        <TableRow
                          key={concern.id}
                          data-state={
                            concern.id === openId ? "selected" : undefined
                          }
                          className="cursor-pointer"
                          onClick={() => setOpenId(concern.id)}
                        >
                          <TableCell className="pl-4 tabular-nums">
                            <button
                              type="button"
                              className="text-left font-medium"
                              onClick={() => setOpenId(concern.id)}
                            >
                              {concern.code}
                            </button>
                          </TableCell>
                          <TableCell className="max-w-48 whitespace-normal">
                            {concern.customer.name}
                            {concern.followUps.length > 0 && (
                              <Badge
                                variant="outline"
                                className="ml-1.5 border-amber-200 bg-amber-50 text-amber-800"
                              >
                                Follow-up
                              </Badge>
                            )}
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
                      ))}
                  </TableBody>
                </Table>
              )}
            </Paged>
          )}
        </Card>
      </div>

      <Dialog
        open={open !== null}
        onOpenChange={(next) => {
          if (!next) setOpenId(null);
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
          {open && <ConcernDetail key={open.id} concern={open} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

// One row per customer with resolved concerns, latest resolved first. Each
// opens the customer's page on its Concerns tab.
function ResolvedByCustomer({
  concerns,
  status,
}: {
  concerns: AdminConcern[];
  status: React.ReactNode;
}) {
  const router = useRouter();
  const customers = Array.from(
    Map.groupBy(concerns, (concern) => concern.customer.id).values(),
    (theirs) => {
      // Their latest resolved one stands for them
      const sorted = theirs.toSorted((a, b) =>
        (b.resolvedAt ?? "").localeCompare(a.resolvedAt ?? ""),
      );
      return { latest: sorted[0]!, count: sorted.length };
    },
  ).toSorted((a, b) =>
    (b.latest.resolvedAt ?? "").localeCompare(a.latest.resolvedAt ?? ""),
  );

  return (
    <Paged items={customers} label="customers">
      {(page) => (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Customer</TableHead>
              <TableHead className="hidden @2xl/main:table-cell">
                Last topic
              </TableHead>
              <TableHead className="text-right @2xl/main:text-left">
                Resolved
              </TableHead>
              <TableHead className="hidden @2xl/main:table-cell">
                Last resolved
              </TableHead>
              <TableHead className="w-10 pr-4">
                <span className="sr-only">Open</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {status ??
              page.map(({ latest, count }) => {
                const href = customerHref(latest.customer.id, "concerns");
                const resolved = latest.resolvedAt
                  ? timeAgo(latest.resolvedAt)
                  : "";
                return (
                  <TableRow
                    key={latest.customer.id}
                    className="cursor-pointer"
                    onClick={() => router.push(href)}
                  >
                    <TableCell className="max-w-48 pl-4 whitespace-normal">
                      <span className="font-medium">
                        {latest.customer.name}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground @2xl/main:hidden">
                        {latest.topic} · {resolved}
                      </span>
                    </TableCell>
                    <TableCell className="hidden max-w-40 truncate text-muted-foreground @2xl/main:table-cell">
                      {latest.topic}
                    </TableCell>
                    <TableCell className="text-right @2xl/main:text-left">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                        {count}
                      </span>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground @2xl/main:table-cell">
                      {resolved}
                    </TableCell>
                    <TableCell className="pr-4">
                      <Link
                        href={href}
                        className="flex justify-end text-muted-foreground hover:text-foreground"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <IconChevronRight className="size-4" />
                        <span className="sr-only">
                          {latest.customer.name}&apos;s resolved concerns
                        </span>
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
          </TableBody>
        </Table>
      )}
    </Paged>
  );
}

function ConcernDetail({ concern }: { concern: AdminConcern }) {
  const setStatus = useSetConcernStatus();
  const resolved = concern.status === "Resolved";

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
        href={customerHref(concern.customer.id)}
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
          href={`${customerHref(concern.review.writer.id, "reviews")}#review-${concern.review.id}`}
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
    <>
      <DialogHeader className="pr-10">
        <DialogTitle className="flex flex-wrap items-center gap-2">
          {concern.code} · {concern.topic}
          <Badge
            variant="outline"
            className={concernStatusPill[concern.status]}
          >
            {concern.status}
          </Badge>
        </DialogTitle>
        <DialogDescription>
          {resolved
            ? "Resolved, so it's view only. Reopen it if the customer writes back."
            : "Replies go from your own email app. The customer isn't emailed when the status changes."}
        </DialogDescription>
      </DialogHeader>
      <div className="flex min-w-0 flex-col gap-4">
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
        {concern.followUps.map((followUp) => (
          <div
            key={followUp.createdAt}
            className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
              <IconArrowBackUp className="size-3.5" aria-hidden="true" />
              Follow-up · {formatConcernDate(followUp.createdAt)} ·{" "}
              {followUp.source === "sugar" ? "Sugar chat" : "Contact form"}
            </p>
            <p className="mt-1 whitespace-pre-line">{followUp.message}</p>
          </div>
        ))}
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
      </div>
      <DialogFooter className="flex-wrap items-center">
        {resolved ? (
          <>
            <span className="mr-auto flex items-center gap-1.5 text-sm text-green-800">
              <IconCircleCheck className="size-4" aria-hidden="true" />
              No reply needed
            </span>
            <Link
              href={`${customerHref(concern.customer.id, "concerns")}#concern-${concern.id}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              All from {concern.customer.name.split(" ")[0]}
              <IconChevronRight aria-hidden="true" />
            </Link>
            <Button
              variant="outline"
              size="sm"
              disabled={setStatus.isPending}
              onClick={() => move("In progress", "Reopened.")}
            >
              <IconArrowBackUp aria-hidden="true" />
              Reopen
            </Button>
          </>
        ) : (
          <>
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
                <IconClock aria-hidden="true" />
                Mark in progress
              </Button>
            )}
            <Button
              variant="outline"
              disabled={setStatus.isPending}
              onClick={() => move("Resolved", "Marked resolved.")}
            >
              <IconCheck aria-hidden="true" />
              Mark resolved
            </Button>
          </>
        )}
      </DialogFooter>
    </>
  );
}
