"use client";

import { useState } from "react";
import { IconAlertCircle, IconMotorbike, IconPlus } from "@tabler/icons-react";

import { DataTable } from "@/components/data-table/data-table";
import {
  DataTableSkeleton,
  type SkeletonColumn,
} from "@/components/data-table/data-table-skeleton";
import { riderColumns } from "@/components/riders/columns";
import { DropOffRange } from "@/components/riders/drop-off-range";
import { RiderFormDialog } from "@/components/riders/rider-form-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useAdminRiders } from "@/lib/admin-riders";

// Matches the real columns, so nothing jumps when the riders load
const loadingColumns: SkeletonColumn[] = [
  { header: "Rider", width: "w-28", secondLine: "w-36" },
  { header: "Status", width: "h-5 w-20 rounded-full" },
  { header: "Now", width: "h-5 w-36 rounded-full" },
  { header: "Assigned", width: "w-6" },
  { header: "Delivered today", width: "w-6" },
];

export default function Page() {
  const { data: riders, isPending, isError } = useAdminRiders();
  const [adding, setAdding] = useState(false);

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Delivery team
          </p>
          <h1 className="font-serif text-4xl">Riders</h1>
          <p className="text-xs text-muted-foreground">
            Staff who deliver orders. They sign in with Google and only see the
            orders you give them. Only verified riders can be given orders.
          </p>
        </div>
        <Button onClick={() => setAdding(true)}>
          <IconPlus data-icon="inline-start" aria-hidden="true" />
          Add rider
        </Button>
      </div>

      <DropOffRange />

      {/* Remounted on each open so the form starts empty */}
      {adding && (
        <RiderFormDialog editing={null} open={adding} setOpen={setAdding} />
      )}

      {isPending ? (
        <DataTableSkeleton columns={loadingColumns} />
      ) : isError ? (
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load riders</AlertTitle>
          <AlertDescription>Refresh the page to try again.</AlertDescription>
        </Alert>
      ) : riders.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconMotorbike aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No riders yet</EmptyTitle>
            <EmptyDescription>
              Tap Add rider to add one from their valid ID.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <DataTable data={riders} columns={riderColumns} />
      )}
    </div>
  );
}
