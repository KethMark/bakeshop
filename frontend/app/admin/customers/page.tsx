"use client";

import { IconAlertCircle, IconUsers } from "@tabler/icons-react";
import { customerColumns } from "@/components/customers/columns";
import { DataTable } from "@/components/data-table/data-table";
import {
  DataTableSkeleton,
  type SkeletonColumn,
} from "@/components/data-table/data-table-skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useAdminCustomers } from "@/lib/admin-customers";

// Matches the real columns, so nothing jumps when the customers load
const loadingColumns: SkeletonColumn[] = [
  { header: "Name", width: "w-20", secondLine: "w-32" },
  { header: "Orders", width: "w-6" },
  { header: "Total spent", width: "w-20" },
  { header: "Joined", width: "w-24" },
  { header: "Last order", width: "w-24" },
  { header: "Address", width: "w-56" },
];

export default function Page() {
  const { data: customers, isPending, isError } = useAdminCustomers();

  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          Relationships workspace
        </p>
        <h1 className="font-serif text-4xl">Customers</h1>
        <p className="text-xs text-muted-foreground">
          Understand regulars and create sweeter experiences.
        </p>
      </div>

      {isPending ? (
        <DataTableSkeleton columns={loadingColumns} filter actions />
      ) : isError ? (
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load customers</AlertTitle>
          <AlertDescription>Refresh the page to try again.</AlertDescription>
        </Alert>
      ) : customers.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconUsers aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No customers yet</EmptyTitle>
            <EmptyDescription>
              They&apos;ll show up here after they sign in.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <DataTable
          data={customers}
          columns={customerColumns}
          filter={{
            columnId: "name",
            placeholder: "Filter by name or email...",
            label: "Filter customers",
          }}
        />
      )}
    </div>
  );
}
