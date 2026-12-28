"use client";

import Link from "next/link";

import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { Stars } from "@/components/bakeshop/star-rating";
import { customerHref } from "@/components/customers/columns";
import { Paged } from "@/components/customers/paged-list";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminFeedback } from "@/lib/feedback";
import { timeAgo } from "@/lib/reviews";

// The admin Feedback page: ratings and comments from the shop's feedback
// pop-up, newest first, 10 a page
export function Feedback() {
  const { data: feedback, isPending, isError } = useAdminFeedback();
  const average = feedback?.length
    ? feedback.reduce((sum, item) => sum + item.rating, 0) / feedback.length
    : 0;

  const status = isPending ? (
    Array.from({ length: 3 }, (_, index) => (
      <TableRow key={index}>
        <TableCell colSpan={4} className="px-4">
          <Skeleton className="h-9 w-full" />
        </TableCell>
      </TableRow>
    ))
  ) : isError ? (
    <TableRow>
      <TableCell colSpan={4} className="px-4 text-destructive">
        Could not load feedback. Refresh to try again.
      </TableCell>
    </TableRow>
  ) : feedback.length === 0 ? (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={4} className="p-4 whitespace-normal">
        <EmptyBanner
          className="border-0"
          title="No feedback yet"
          description="Shoppers are asked for feedback 15 minutes into a visit. Their answers show up here."
        />
      </TableCell>
    </TableRow>
  ) : null;

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 lg:px-6">
        <div>
          <p className="text-xs tracking-widest text-muted-foreground uppercase">
            Operations workspace
          </p>
          <h1 className="font-serif text-4xl">Feedback</h1>
          <p className="text-xs text-muted-foreground">
            What shoppers think of the site, from the pop-up 15 minutes into a
            visit.
          </p>
        </div>
        {!!feedback?.length && (
          <div className="flex items-center gap-2 text-sm">
            <Stars value={average} />
            <span className="font-medium tabular-nums">
              {average.toFixed(1)}
            </span>
            <span className="text-muted-foreground tabular-nums">
              from {feedback.length}{" "}
              {feedback.length === 1 ? "answer" : "answers"}
            </span>
          </div>
        )}
      </div>

      <div className="px-4 lg:px-6">
        <Card className="gap-0 py-0">
          <Paged items={feedback ?? []} label="feedback">
            {(page) => (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-4">Rating</TableHead>
                    <TableHead>Comment</TableHead>
                    <TableHead className="hidden @2xl/main:table-cell">
                      From
                    </TableHead>
                    <TableHead className="hidden pr-4 @2xl/main:table-cell">
                      Received
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {status ??
                    page.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="pl-4 align-top">
                          <span className="sr-only">
                            {item.rating} out of 5
                          </span>
                          <Stars value={item.rating} />
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {item.comment}
                          {/* On narrow screens who and when sit here */}
                          <span className="block text-xs text-muted-foreground @2xl/main:hidden">
                            {item.customer?.name ?? "Guest"} ·{" "}
                            {timeAgo(item.createdAt)}
                          </span>
                        </TableCell>
                        <TableCell className="hidden max-w-48 align-top @2xl/main:table-cell">
                          {item.customer ? (
                            <Link
                              href={customerHref(item.customer.id)}
                              className="hover:underline"
                            >
                              {item.customer.name}
                            </Link>
                          ) : (
                            <span className="text-muted-foreground">Guest</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden pr-4 align-top text-muted-foreground @2xl/main:table-cell">
                          {timeAgo(item.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            )}
          </Paged>
        </Card>
      </div>
    </div>
  );
}
