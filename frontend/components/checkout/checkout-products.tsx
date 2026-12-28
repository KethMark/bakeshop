import { IconShoppingBag } from "@tabler/icons-react";

import { CakeMessage } from "@/components/bakeshop/cake-message";
import { RegularPrice } from "@/components/bakeshop/product-card";
import { ProductImage } from "@/components/bakeshop/product-image";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { peso, type Product } from "@/lib/products";

type CheckoutProductsProps = {
  selectedItems: {
    product: Product;
    quantity: number;
    message: string | null;
  }[];
};

export const CheckoutProducts = ({ selectedItems }: CheckoutProductsProps) => {
  return (
    <section className="rounded-xl border p-5">
      <h2 className="mb-4 text-lg font-bold">Review items</h2>

      {selectedItems.length === 0 ? (
        <Empty className="p-6">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <IconShoppingBag aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>No items available for checkout</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="divide-y">
          {selectedItems.map(({ product, quantity, message }) => (
            <li
              key={product.id}
              className="flex items-center gap-4 py-4 first:pt-0 last:pb-0"
            >
              <div className="relative isolate size-16 shrink-0 overflow-hidden rounded-lg bg-muted sm:size-24">
                <ProductImage
                  src={product.image}
                  alt=""
                  loading="eager"
                  sizes="96px"
                  className="p-2"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="font-semibold wrap-anywhere">{product.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {peso.format(product.price)} each{" "}
                  <RegularPrice sale={product.sale} />
                </p>
                <CakeMessage message={message} className="mt-1" />
              </div>

              <div className="shrink-0 text-right">
                <p className="font-semibold tabular-nums">
                  {peso.format(product.price * quantity)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Quantity: {quantity}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
