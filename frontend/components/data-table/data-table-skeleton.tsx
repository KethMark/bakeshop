import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type SkeletonColumn = {
  // The real column title, so the header looks the same while loading
  header: string;
  // Width of the placeholder bar, e.g. "w-24"
  width: string;
  // A second, smaller bar under the first (like an email under a name)
  secondLine?: string;
};

type DataTableSkeletonProps = {
  columns: SkeletonColumn[];
  rows?: number;
  // Show a placeholder for the search box above the table
  filter?: boolean;
  // Show a placeholder for a row actions (⋮) column
  actions?: boolean;
};

// A loading placeholder shaped like DataTable, so nothing jumps when the
// real rows arrive
export function DataTableSkeleton({
  columns,
  rows = 5,
  filter = false,
  actions = false,
}: DataTableSkeletonProps) {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      {filter && <Skeleton className="h-8 w-full max-w-sm bg-input/50" />}

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column.header}>{column.header}</TableHead>
              ))}
              {actions && <TableHead aria-hidden="true" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: rows }, (_, row) => (
              <TableRow key={row} className="hover:bg-transparent">
                {columns.map((column) => (
                  <TableCell key={column.header} className="py-3">
                    <Skeleton className={cn("h-4 rounded-md", column.width)} />
                    {column.secondLine && (
                      <Skeleton
                        className={cn(
                          "mt-1.5 h-3 rounded-md",
                          column.secondLine,
                        )}
                      />
                    )}
                  </TableCell>
                ))}
                {actions && (
                  <TableCell className="w-12">
                    <Skeleton className="size-6 rounded-full" />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Rows per page, page number, and the four page buttons */}
      <div className="flex items-center gap-8 px-4">
        <Skeleton className="hidden h-8 w-40 lg:block" />
        <Skeleton className="h-4 w-20 rounded-md" />
        <div className="ml-auto flex gap-2 lg:ml-0">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="size-8 rounded-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
