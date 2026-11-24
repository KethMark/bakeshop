import Link from "next/link";
import { IconArrowUpRight } from "@tabler/icons-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const products = [
  { name: "Strawberry Dream", sold: 48, price: "$250.00" },
  { name: "Chocolate Ganache", sold: 36, price: "$120.00" },
  { name: "Vanilla Bean Cupcake", sold: 29, price: "$85.00" },
  { name: "Berry Celebration", sold: 21, price: "$145.00" },
];

export function TopProducts() {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between gap-4 p-4">
        <div className="flex flex-col">
          <h3 className="font-semibold">Top Products</h3>
          <p className="text-xs text-muted-foreground">
            Best Sellers this week
          </p>
        </div>

        <Link
          href="/admin/products"
          className="inline-flex items-center gap-1 text-sm font-medium"
        >
          See Catalog
          <IconArrowUpRight className="size-4" />
        </Link>
      </div>

      <div className="overflow-x-auto border-t">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Product</TableHead>
              <TableHead>Sold</TableHead>
              <TableHead className="pr-4 text-right">Price</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((product) => (
              <TableRow key={product.name}>
                <TableCell className="pl-4 font-medium">
                  {product.name}
                </TableCell>
                <TableCell>{product.sold}</TableCell>
                <TableCell className="pr-4 text-right">
                  {product.price}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
