# Sweet & Co. customer ordering flow

```mermaid
flowchart TD
    browse([Browse products by category]) --> action{"How does the customer add an in-stock product?"}
    action -->|Add to cart| add["Add one unit, up to the stock limit"]
    add -->|Keep shopping| browse
    add -->|Open cart| cart["Review items and quantities"]
    action -->|Buy now| buy["Select only this product and open the cart"]
    buy --> cart
    cart --> selected{"Any items selected?"}
    selected -->|No| cart
    selected -->|Yes, proceed to checkout| valid{"Any items with a valid ID and quantity?"}
    valid -->|No| empty["Show empty checkout"]
    empty -->|Back to shop| browse
    valid -->|Yes| checkout["Review items, shipping fee and total"]
    checkout --> details["Enter delivery details and choose a payment method"]
    details -->|Place Order| form{"Delivery and payment details valid?"}
    form -->|No| errors["Show fields that need attention"]
    errors --> details
    form -->|Yes| done([Checkout form validated])
```

**Cart selection.** A newly added item starts unchecked. Adding it again preserves its selection. **Buy now** in the product details opens the cart with only that product checked and keeps its existing quantity, or starts at one.

**Where the flow ends.** Checkout skips individual entries with an unknown product ID or a quantity outside the available stock. With at least one valid item, the customer can submit the form. The current submit handler ends after it validates the delivery address, mobile number and payment method. Order creation and payment processing are still pending.

[Storefront](../app/page.tsx) · [Cart drawer](../components/bakeshop/products-cart.tsx) · [Checkout page](../app/checkout/page.tsx) · [Submit handler](../components/checkout/checkout-form.tsx)
