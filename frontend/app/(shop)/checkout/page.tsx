import { CheckoutForm } from "@/components/checkout/checkout-form";
import { CheckoutProducts } from "@/components/checkout/checkout-products";
import { getProducts } from "@/lib/get-products";
import { calculateShippingFee } from "@/lib/shipping";

type CheckoutPageProps = {
    // item is "productId:quantity"; message is "productId:text" for a cake
  searchParams: Promise<{
    item?: string | string[];
    message?: string | string[];
  }>;
};

export default async function CheckoutPage({
  searchParams,
}: CheckoutPageProps) {
  const { item, message } = await searchParams;
  const messages = new Map(
    (Array.isArray(message) ? message : message ? [message] : []).flatMap(
      (entry) => {
        const match = /^(\d+):(.+)$/.exec(entry);
        return match ? [[Number(match[1]), match[2]!.slice(0, 40)] as const] : [];
      },
    ),
  );
  const entries = Array.isArray(item) ? item : item ? [item] : [];
  const products = entries.length > 0 ? await getProducts(true) : [];
  const seen = new Set<number>();

  const selectedItems = entries.flatMap((entry) => {
    const match = /^(\d+):(\d+)$/.exec(entry);
    if (!match) return [];

    const product = products.find((p) => p.id === Number(match[1]));
    const quantity = Number(match[2]);

    if (!product || quantity < 1 || quantity > product.stock) return [];

    if (seen.has(product.id)) return [];
    seen.add(product.id);

    const cakeMessage = product.takesMessage
      ? (messages.get(product.id) ?? null)
      : null;

    return [{ product, quantity, message: cakeMessage }];
  });

  const subtotal = selectedItems.reduce(
    (sum, { product, quantity }) => sum + product.price * quantity,
    0,
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Checkout</h1>

      <CheckoutForm
        items={selectedItems.map(({ product, quantity, message }) => ({
          productId: product.id,
          quantity,
          message,
        }))}
        subtotal={subtotal}
        shippingFee={calculateShippingFee(subtotal)}
      >
        <CheckoutProducts selectedItems={selectedItems} />
      </CheckoutForm>
    </div>
  );
}
