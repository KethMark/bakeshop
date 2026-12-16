import type { Metadata } from "next";
import Link from "next/link";

import { LegalContact, LegalPage } from "@/components/bakeshop/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service · Whiskly Bakeshop",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="December 17, 2026">
      <section>
        <h2>1. Using Whiskly</h2>
        <p>
          These terms apply when you browse, sign in to, or order from Whiskly
          Bakeshop, a bakeshop in Guindulman, Bohol. By signing in, you agree to
          them and to our{" "}
          <Link href="/privacy" className="underline underline-offset-4">
            Privacy Policy
          </Link>
          . If you don&apos;t agree, please don&apos;t use the shop.
        </p>
      </section>

      <section>
        <h2>2. Your account</h2>
        <ul>
          <li>
            You sign in with your Google account or with a 6-digit code we email
            you. Never share a sign-in code. Our staff will never ask for it.
          </li>
          <li>
            Keep your Google account and email secure, because anyone who can
            sign in to them can order from Whiskly as you. Tell us right away if
            you think someone else has used your account.
          </li>
          <li>
            Give a real name, phone number, and address so we can deliver your
            orders.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Orders</h2>
        <ul>
          <li>
            Prices are in Philippine pesos and can change before you order. The
            price shown when you confirm is the price you pay.
          </li>
          <li>
            An order is confirmed once we accept it. We may decline or cancel an
            order, for example when an item is sold out, and we&apos;ll refund
            anything you paid.
          </li>
          <li>You can cancel an order while it is still being processed.</li>
          <li>
            Our products may contain or be made near eggs, milk, wheat, nuts,
            and other allergens. The allergen tags on our products are a guide,
            not a guarantee. Ask us before ordering if you have an allergy.
          </li>
        </ul>
      </section>

      <section>
        <h2>4. Custom cakes</h2>
        <ul>
          <li>
            The price shown while you design a cake is an estimate. Our staff
            set the final price, and the order is placed only when you accept
            it.
          </li>
          <li>
            Only send photos you have the right to use. We may decline designs
            with copyrighted characters, logos, or anything offensive.
          </li>
          <li>
            Once we start baking, a custom order can&apos;t be cancelled. A
            handmade cake can look a little different from the photo.
          </li>
        </ul>
      </section>

      <section>
        <h2>5. Sugar, our AI assistant</h2>
        <ul>
          <li>
            Sugar is powered by AI. It can help you find treats, fill your cart,
            draft a custom cake, and check your orders, but it can make
            mistakes. Check the details it shows before you confirm.
          </li>
          <li>
            Sugar always asks you to confirm before it places or cancels an
            order. What you confirm is what counts, not what Sugar said in the
            chat.
          </li>
          <li>
            Sugar&apos;s answers aren&apos;t medical or dietary advice. Ask us
            directly about allergies.
          </li>
          <li>
            Don&apos;t use Sugar for anything unrelated to the shop, try to make
            it misbehave, or send it other people&apos;s private information. To
            keep it fair for everyone, there is a daily message limit.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Payment and delivery</h2>
        <p>
          You pay using the methods shown at checkout, such as cash on delivery.
          Delivery fees depend on your order subtotal and are shown before you
          place the order. Please be available to receive the order. If a rider
          can&apos;t reach you, we may charge the delivery fee again to
          re-deliver.
        </p>
      </section>

      <section>
        <h2>7. Refunds</h2>
        <p>
          If an order arrives damaged or isn&apos;t what you ordered, contact us
          the same day with a photo, and we&apos;ll replace it or refund you.
        </p>
      </section>

      <section>
        <h2>8. Reviews</h2>
        <p>
          Reviews must be about a product you ordered, honest, and free of
          offensive content and other people&apos;s personal information. By
          posting a review, you let us show it and its photos in the shop. We
          may remove reviews, or single photos, that break these rules. To
          report a review, use our contact form.
        </p>
      </section>

      <section>
        <h2>9. Fair use</h2>
        <p>
          Don&apos;t misuse the shop, place fake orders, or try to get into
          parts of it you aren&apos;t meant to. Be respectful to our staff,
          riders, and Sugar. We may block accounts that do these things. A
          blocked account is signed out and can&apos;t sign in. If you think we
          made a mistake, contact us.
        </p>
      </section>

      <section>
        <h2>10. Liability</h2>
        <p>
          We do our best to keep the shop running and the information on it
          correct, but we provide it as is. As far as the law allows, our
          liability for any order is limited to the amount you paid for it.
          Nothing in these terms limits your rights under the Consumer Act of
          the Philippines.
        </p>
      </section>

      <section>
        <h2>11. Changes and contact</h2>
        <p>
          We may update these terms. The date at the top shows the latest
          version. These terms follow the laws of the Philippines.
        </p>
        <LegalContact>
          For questions, refunds, or to delete your account
        </LegalContact>
      </section>
    </LegalPage>
  );
}
