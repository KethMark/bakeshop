import type { Metadata } from "next";

import { LegalPage } from "@/components/bakeshop/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service · Whiskly Bakeshop",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="December 13, 2026">
      <section>
        <h2>1. Using Whiskly</h2>
        <p>
          These terms apply when you browse, sign in to, or order from Whiskly
          Bakeshop. By signing in, you agree to them. If you don&apos;t agree,
          please don&apos;t use the shop.
        </p>
      </section>

      <section>
        <h2>2. Your account</h2>
        <p>
          You sign in with your Google account or with a code we email you. Keep
          that account and email secure, because anyone who can sign in to them
          can order from Whiskly as you. Tell us right away if you think someone
          else has used it.
        </p>
      </section>

      <section>
        <h2>3. Orders and custom cakes</h2>
        <ul>
          <li>
            Prices are in Philippine pesos and can change before you order.
          </li>
          <li>
            An order is confirmed once we accept it. We may decline or cancel an
            order, for example when an item is sold out, and we&apos;ll refund
            anything you paid.
          </li>
          <li>
            Custom cakes are made to your design. Once we start baking, a custom
            order can&apos;t be cancelled.
          </li>
          <li>
            Our products may contain or be made near eggs, milk, wheat, nuts,
            and other allergens. Ask us before ordering if you have an allergy.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Payment and delivery</h2>
        <p>
          You pay using the methods shown at checkout. Delivery fees depend on
          your subtotal and are shown before you place the order. Please give a
          correct address and phone number and be available to receive the
          order. If a rider can&apos;t reach you, we may charge the delivery fee
          again to re-deliver.
        </p>
      </section>

      <section>
        <h2>5. Refunds</h2>
        <p>
          If an order arrives damaged or isn&apos;t what you ordered, contact us
          the same day with a photo, and we&apos;ll replace it or refund you.
        </p>
      </section>

      <section>
        <h2>6. Fair use</h2>
        <p>
          Don&apos;t misuse the shop, place fake orders, or try to get into
          parts of it you aren&apos;t meant to. We may close accounts that do.
        </p>
      </section>

      <section>
        <h2>7. Liability</h2>
        <p>
          We do our best to keep the shop running and the information on it
          correct, but we provide it as is. As far as the law allows, our
          liability for any order is limited to the amount you paid for it.
        </p>
      </section>

      <section>
        <h2>8. Changes and contact</h2>
        <p>
          We may update these terms. The date at the top shows the latest
          version. These terms follow the laws of the Philippines. For
          questions, contact Whiskly Bakeshop in Bohol.
        </p>
      </section>
    </LegalPage>
  );
}
