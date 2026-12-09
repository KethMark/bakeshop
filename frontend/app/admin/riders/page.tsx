"use client";

import { DataTable } from "@/components/data-table/data-table";
import {
  DataTableSkeleton,
  type SkeletonColumn,
} from "@/components/data-table/data-table-skeleton";
import { AddRider } from "@/components/riders/add-rider";
import { riderColumns } from "@/components/riders/columns";
import { useAdminRiders } from "@/lib/admin-riders";

// Matches the real columns, so nothing jumps when the riders load
const loadingColumns: SkeletonColumn[] = [
  { header: "Rider", width: "w-28", secondLine: "w-36" },
  { header: "Now", width: "h-5 w-36 rounded-full" },
  { header: "Assigned", width: "w-6" },
  { header: "Delivered today", width: "w-6" },
];

export default function Page() {
  const { data: riders, isPending, isError } = useAdminRiders();

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          Delivery team
        </p>
        <h1 className="font-serif text-4xl">Riders</h1>
        <p className="text-xs text-muted-foreground">
          Staff who deliver orders. They sign in with Google and only see the
          orders you give them.
        </p>
      </div>

      <AddRider />

      {isPending ? (
        <DataTableSkeleton columns={loadingColumns} />
      ) : isError ? (
        <p role="alert" className="rounded-lg border p-5 text-sm text-destructive">
          Could not load riders. Refresh the page to try again.
        </p>
      ) : riders.length === 0 ? (
        <p className="rounded-lg border p-5 text-sm text-muted-foreground">
          No riders yet. Add one above with the email they sign in with.
        </p>
      ) : (
        <DataTable data={riders} columns={riderColumns} />
      )}
    </div>
  );
}
