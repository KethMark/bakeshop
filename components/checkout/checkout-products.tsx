import Image from "next/image";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { peso, type Product } from "@/lib/products";

type CheckoutProductsProps = {
  selectedItems: { product: Product; quantity: number }[];
};

export const CheckoutProducts = ({ selectedItems }: CheckoutProductsProps) => {
  return (
    <>
      {selectedItems.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No items available for checkout.
        </p>
      ) : (
        <Table aria-label="Products ordered">
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className="text-xs">
                Products ordered
              </TableHead>
              <TableHead scope="col" className="text-right text-xs">
                Unit price
              </TableHead>
              <TableHead scope="col" className="text-right text-xs">
                Item subtotal
              </TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {selectedItems.map(({ product, quantity }) => (
              <TableRow key={product.id}>
                <TableCell className="py-3 whitespace-normal">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <Image
                      src={product.image}
                      alt=""
                      width={56}
                      loading="eager"
                      height={56}
                      className="size-10 shrink-0 rounded-md object-cover sm:size-14"
                    />

                    <div className="min-w-0">
                      <p className="text-sm font-medium">{product.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Quantity: {quantity}
                      </p>
                    </div>
                  </div>
                </TableCell>

                <TableCell className="text-right text-xs tabular-nums sm:text-sm">
                  {peso.format(product.price)}
                </TableCell>

                <TableCell className="text-right text-xs font-medium tabular-nums sm:text-sm">
                  {peso.format(product.price * quantity)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
};
