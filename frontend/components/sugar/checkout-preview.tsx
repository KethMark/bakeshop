import { IconMapPin } from "@tabler/icons-react";

import { peso } from "@/lib/products";
import type { CheckoutPreview } from "./chat";

// What Sugar is about to order: items, delivery fee, total and address
export function CheckoutPreviewCard({ preview }: { preview: CheckoutPreview }) {
  const { address } = preview;

  return (
    <div className="overflow-hidden rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-medium">Item</th>
            <th className="px-3 py-2 text-right font-medium">Qty</th>
            <th className="px-3 py-2 text-right font-medium">Subtotal</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {preview.items.map((item) => (
            <tr key={item.productId}>
              <td className="px-3 py-2">
                {item.name}
                <span className="block text-xs text-muted-foreground">
                  {peso.format(item.price)} each
                </span>
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {item.quantity}
              </td>
              <td className="px-3 py-2 text-right tabular-nums">
                {peso.format(item.subtotal)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t">
          <tr>
            <td className="px-3 pt-2" colSpan={2}>
              Delivery
            </td>
            <td className="px-3 pt-2 text-right tabular-nums">
              {peso.format(preview.deliveryFee)}
            </td>
          </tr>
          <tr className="font-medium">
            <td className="px-3 py-2" colSpan={2}>
              Total · {preview.paymentMethod}
            </td>
            <td className="px-3 py-2 text-right tabular-nums">
              {peso.format(preview.total)}
            </td>
          </tr>
        </tfoot>
      </table>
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
