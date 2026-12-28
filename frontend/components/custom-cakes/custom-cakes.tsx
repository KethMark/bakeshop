"use client";

import { useState } from "react";

import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  cakeStatusInfo,
  cakeTitle,
  priceRange,
  useAdminCakeRequests,
} from "@/lib/custom-cakes";
import { cn } from "@/lib/utils";

import { CakeRequestDetail } from "./cake-request-detail";

// "Sat, Dec 19"
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

const steps = [
  {
    title: "A request comes in",
    body: "with the customer's photo, Sugar's notes and a price range from your price list.",
  },
  {
    title: "Send a price",
    body: "and the time it will be ready, or decline it with a reason.",
  },
  {
    title: "The customer accepts",
    body: "and it becomes a normal order on the Orders page, cash on delivery.",
  },
];

// The admin Custom cakes page: requests on the left, the chosen one on the
// right to send a price or decline
export function CustomCakes() {
  const { data: requests, isPending, isError } = useAdminCakeRequests();
  const [chosenCode, setChosenCode] = useState<string | null>(null);
  const chosen =
    requests?.find((request) => request.code === chosenCode) ?? requests?.[0];

  return (
    <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
      <div className="px-4 lg:px-6">
        <p className="text-xs tracking-widest text-muted-foreground uppercase">
          Operations workspace
        </p>
        <h1 className="font-serif text-4xl">Custom cakes</h1>
        <p className="text-xs text-muted-foreground">
          Requests from customers&apos; photos. Send a price, and the customer
          accepts it to place the order.
        </p>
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
                <TableHead className="pl-4">Customer</TableHead>
                <TableHead>Need it by</TableHead>
                <TableHead>Estimate</TableHead>
                <TableHead className="pr-4">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isPending ? (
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
                    Could not load custom cake requests. Refresh to try again.
                  </TableCell>
                </TableRow>
              ) : requests.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="p-4 whitespace-normal">
                    <EmptyBanner
                      className="border-0"
                      title="No custom cake requests yet"
                      description="When a customer sends a cake photo, it shows up here with Sugar's notes and a suggested price."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((request) => {
                  const status = cakeStatusInfo[request.status];
                  return (
                    <TableRow
                      key={request.code}
                      data-state={
                        request.code === chosen?.code ? "selected" : undefined
                      }
                      className="cursor-pointer"
                      onClick={() => setChosenCode(request.code)}
                    >
                      <TableCell className="pl-4">
                        <button
                          type="button"
                          className="text-left font-medium"
                          onClick={() => setChosenCode(request.code)}
                        >
                          {request.customer.name}
                        </button>
                        <span className="block max-w-40 truncate text-xs text-muted-foreground">
                          {cakeTitle(request)}
                        </span>
                      </TableCell>
                      <TableCell>
                        {request.needBy && formatDate(request.needBy)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {priceRange(request.estimate)}
                      </TableCell>
                      <TableCell className="pr-4">
                        <Badge variant="outline" className={cn(status.pill)}>
                          {status.adminLabel}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </Card>

        {chosen ? (
          <CakeRequestDetail key={chosen.code} request={chosen} />
        ) : (
          !isPending && !isError && <HowRequestsWork />
        )}
      </div>
    </div>
  );
}

function HowRequestsWork() {
  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>How requests work</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="flex flex-col gap-4">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-3 text-sm">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                {index + 1}
              </span>
              <span>
                <span className="font-semibold">{step.title}</span>{" "}
                <span className="text-muted-foreground">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
