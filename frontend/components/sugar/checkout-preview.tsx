import { IconMapPin } from "@tabler/icons-react";

import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { peso } from "@/lib/products";
import type { CheckoutPreview } from "./chat";

// What Sugar is about to order: items, delivery fee, total and address
export function CheckoutPreviewCard({ preview }: { preview: CheckoutPreview }) {
  const { address } = preview;

  return (
    <div className="overflow-hidden rounded-xl border">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead className="px-3">Item</TableHead>
            <TableHead className="px-3 text-right">Qty</TableHead>
            <TableHead className="px-3 text-right">Subtotal</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {preview.items.map((item) => (
            <TableRow key={item.productId}>
              <TableCell className="px-3 whitespace-normal">
                {item.name}
                <span className="block text-xs text-muted-foreground">
                  {peso.format(item.price)} each
                </span>
              </TableCell>
              <TableCell className="px-3 text-right tabular-nums">
                {item.quantity}
              </TableCell>
              <TableCell className="px-3 text-right tabular-nums">
                {peso.format(item.subtotal)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="font-normal">
          <TableRow className="border-0">
            <TableCell className="px-3" colSpan={2}>
              Delivery
            </TableCell>
            <TableCell className="px-3 text-right tabular-nums">
              {peso.format(preview.deliveryFee)}
            </TableCell>
          </TableRow>
          <TableRow className="font-medium">
            <TableCell className="px-3" colSpan={2}>
              Total · {preview.paymentMethod}
            </TableCell>
            <TableCell className="px-3 text-right tabular-nums">
              {peso.format(preview.total)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
      <div className="flex items-start gap-2 border-t p-3 text-sm">
        <IconMapPin
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          stroke={1.5}
        />
        <span>
          <span className="font-medium">
            {address.recipientName}
            {address.label && ` · ${address.label}`}
          </span>
          <span className="block text-muted-foreground">
            {address.street}, {address.barangay}, {address.city}
          </span>
        </span>
      </div>
    </div>
  );
}
