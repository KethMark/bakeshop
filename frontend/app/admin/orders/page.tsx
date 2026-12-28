"use client";

import { useMemo, useState } from "react";
import {
  IconAlertCircle,
  IconMap,
  IconReceipt,
  IconTable,
} from "@tabler/icons-react";

import { DataTable } from "@/components/data-table/data-table";
import {
  createOrderColumns,
  productFilterOptions,
} from "@/components/orders/columns";
import {
  DataTableSkeleton,
  type SkeletonColumn,
} from "@/components/data-table/data-table-skeleton";
import { OrderRiderCell } from "@/components/orders/order-rider-cell";
import { OrdersMap } from "@/components/orders/orders-map";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAdminOrders } from "@/lib/admin-orders";
import { isFinal } from "@/lib/order-status";

// Matches the real columns, so nothing jumps when the orders load
const loadingColumns: SkeletonColumn[] = [
  { header: "", width: "size-4" },
  { header: "Order ID", width: "w-38", secondLine: "w-24" },
  { header: "Name", width: "w-28", secondLine: "w-36" },
  { header: "Products", width: "w-32", secondLine: "w-24" },
  { header: "Amount", width: "w-20" },
  // Shaped like the status dropdown
  { header: "Status", width: "h-7 w-36 rounded-full" },
  { header: "Rider", width: "h-7 w-36 rounded-full" },
];

export default function Page() {
  const [view, setView] = useState("table");
  // The map follows the riders, so it refreshes every 15 seconds
  const {
    data: orders,
    isPending,
    isError,
  } = useAdminOrders(view === "map" && 15_000);

  const columns = useMemo(
    () => createOrderColumns(productFilterOptions(orders ?? [])),
    [orders],
  );

  return (
    <Tabs value={view} onValueChange={setView} className="gap-6 p-4 lg:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Sales Workspace
          </p>
          <h1 className="font-serif text-4xl">Orders</h1>
          <p className="text-xs text-muted-foreground">
            Manage every pickup, delivery, and walk-in order.
          </p>
        </div>

        <TabsList aria-label="Show orders as">
          <TabsTrigger value="table" className="px-3">
            <IconTable aria-hidden="true" />
            Table
          </TabsTrigger>
          <TabsTrigger value="map" className="px-3">
            <IconMap aria-hidden="true" />
            Map
          </TabsTrigger>
        </TabsList>
      </div>

      {isPending ? (
        <DataTableSkeleton columns={loadingColumns} />
      ) : isError ? (
        <Alert variant="destructive">
          <IconAlertCircle aria-hidden="true" />
          <AlertTitle>Could not load orders</AlertTitle>
          <AlertDescription>Refresh the page to try again.</AlertDescription>
        </Alert>
      ) : orders.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconReceipt aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No orders yet</EmptyTitle>
            <EmptyDescription>
              They&apos;ll show up here when customers check out.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <TabsContent value="table">
            <DataTable
              data={orders}
              columns={columns}
              canSelect={(order) => !isFinal(order.status)}
              selectionBar={(selected, clear) => (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/50 px-4 py-2 text-sm">
                  <span className="font-medium">
                    {selected.length} order{selected.length === 1 ? "" : "s"}{" "}
                    selected
                  </span>
                  <OrderRiderCell orders={selected} onAssigned={clear} />
                  <Button variant="ghost" size="sm" onClick={clear}>
                    Clear
                  </Button>
                </div>
              )}
            />
          </TabsContent>
          <TabsContent value="map">
            <OrdersMap orders={orders} />
          </TabsContent>
        </>
      )}
    </Tabs>
  );
}
