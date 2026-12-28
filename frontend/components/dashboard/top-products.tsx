"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminOverview } from "@/lib/admin-overview";
import { peso } from "@/lib/products";
import { DashboardTableCard, TableStateRows } from "./dashboard-table-card";

export function TopProducts() {
  const { data, isPending, isError } = useAdminOverview();
  const products = data?.topProducts ?? [];

  return (
    <DashboardTableCard
      title="Top Products"
      description="Best sellers from the last 7 days"
      href="/admin/products"
      linkLabel="See Catalog"
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">Product</TableHead>
            <TableHead>Sold</TableHead>
            <TableHead className="pr-4 text-right">Sales</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.length === 0 ? (
            <TableStateRows
              columns={3}
              isPending={isPending}
              title={
                isError
                  ? "Couldn't load best sellers"
                  : "No orders in the last 7 days"
              }
              description={isError ? "Refresh to try again." : undefined}
            />
          ) : (
            products.map((product) => (
              <TableRow key={product.productId}>
                <TableCell
                  title={product.name}
                  className="w-full max-w-0 truncate pl-4 font-medium"
                >
                  {product.name}
                </TableCell>
                <TableCell className="tabular-nums">{product.units}</TableCell>
                <TableCell className="pr-4 text-right tabular-nums">
                  {peso.format(product.sales)}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </DashboardTableCard>
  );
}
