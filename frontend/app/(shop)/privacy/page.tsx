import type { Metadata } from "next";

import { LegalPage } from "@/components/bakeshop/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy · Whiskly Bakeshop",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 13, 2026">
      <section>
        <h2>1. Who we are</h2>
        <p>
          Whiskly Bakeshop is a bakeshop in Bohol, Philippines. This policy
          explains what personal information we collect, why, and what you can
          do about it, in line with the Data Privacy Act of 2012 (Republic Act
          No. 10173).
        </p>
      </section>

      <section>
        <h2>2. What we collect</h2>
        <ul>
          <li>
            <strong>From Google or Apple when you sign in:</strong> your name,
            email address, and profile photo. If you choose Apple&apos;s
            &quot;Hide My Email&quot;, we receive a relay address instead.
          </li>
          <li>
            <strong>When you order:</strong> your delivery address and map pin,
            phone number, order details, custom cake designs, and payment
            status. We don&apos;t store full card numbers.
          </li>
          <li>
            <strong>When you chat with our assistant:</strong> the messages you
            send it.
          </li>
          <li>
            <strong>Automatically:</strong> sign-in cookies that keep you signed
            in, and basic technical logs.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. How we use it</h2>
        <ul>
          <li>To make, deliver, and support your orders.</li>
          <li>To send you order updates by text message.</li>
          <li>To answer questions through our shopping assistant.</li>
          <li>To keep your account and the shop secure.</li>
        </ul>
        <p>We don&apos;t sell your personal information.</p>
      </section>

      <section>
        <h2>4. Who we share it with</h2>
        <p>
          Only with those who help us run the shop: our delivery riders (your
          name, address, and phone for your order), and service providers for
          sign-in, hosting, file storage, text messages, and the AI that powers
          our assistant. They may only use your information to provide their
          service to us.
        </p>
      </section>

      <section>
        <h2>5. How long we keep it</h2>
        <p>
          We keep your account while you use it, and order records for as long
          as tax and accounting rules require. After that we delete or
          anonymize them.
        </p>
      </section>

      <section>
        <h2>6. Your rights</h2>
        <p>
          You can ask to see, correct, or delete your personal information, or
          object to how we use it. Contact Whiskly Bakeshop and we&apos;ll
          respond within a reasonable time. You can also complain to the
          National Privacy Commission.
        </p>
      </section>

      <section>
        <h2>7. Changes</h2>
        <p>
          We may update this policy. The date at the top shows the latest
          version.
        </p>
      </section>
    </LegalPage>
  );
}
