import type { Metadata } from "next";

import { LegalContact, LegalPage } from "@/components/bakeshop/legal-page";
import { onlinePaymentsOn } from "@/lib/payment-methods";

export const metadata: Metadata = {
  title: "Privacy Policy · Whiskly Bakeshop",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="December 29, 2026">
      <section>
        <h2>1. Who we are</h2>
        <p>
          Whiskly Bakeshop is a bakeshop in Guindulman, Bohol, Philippines. This
          policy explains what personal information our website and app collect,
          how we use it, including with AI, and what you can do about it. It
          follows the Data Privacy Act of 2012 (Republic Act No. 10173).
        </p>
      </section>

      <section>
        <h2>2. What we collect</h2>
        <ul>
          <li>
            <strong>Your account:</strong> your email address. If you sign in
            with Google, also your name and profile photo from Google. We
            don&apos;t get your Google password.
          </li>
          <li>
            <strong>Sign-in codes:</strong> when you sign in by email, we store
            the 6-digit code only in scrambled (hashed) form, and it expires
            after 5 minutes.
          </li>
          <li>
            <strong>Addresses:</strong> the recipient&apos;s name, phone number,
            street, barangay, city, province, and the map pin you place.
          </li>
          <li>
            <strong>Orders:</strong> what you ordered, prices, payment method,
            order status, and a copy of the delivery address. When your order is
            delivered, we record where and when the rider marked it delivered.
          </li>
          {onlinePaymentsOn && (
            <li>
              <strong>Online payments:</strong> you pay by GCash or card on a
              page run by PayMongo, our payment provider. We never see your card
              number or GCash details, only whether the order was paid or
              refunded.
            </li>
          )}
          <li>
            <strong>Custom cakes:</strong> the photo you send, the details of
            your design, the message on the cake, and the date you need it.
          </li>
          <li>
            <strong>Reviews:</strong> your rating, what you write, and any
            photos you add. Reviews are shown publicly on the product.
          </li>
          <li>
            <strong>Messages to the shop:</strong> what you send through our
            contact form or Sugar, with your account email for the reply, the
            order it&apos;s about, and any photo you add.
          </li>
          <li>
            <strong>Account blocks:</strong> if we block an account for misuse,
            we record the reason, a staff note, and when it happened.
          </li>
          <li>
            <strong>Your cart</strong>, so it&apos;s still there when you come
            back.
          </li>
          <li>
            <strong>Automatically:</strong> sign-in cookies that keep you signed
            in, your IP address and browser type for each sign-in session, a
            count of how many messages you send our assistant each day, and
            basic technical logs.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. How we use it</h2>
        <ul>
          <li>To make, deliver, and support your orders and custom cakes.</li>
          <li>
            To send order updates by text message, for example when your rider
            is near, and to email you sign-in codes.
          </li>
          <li>To show your location on a map so our rider can find you.</li>
          <li>To run Sugar, our AI shopping assistant (see section 4).</li>
          <li>
            To plan how much to bake and to see how the shop is doing, using
            sales totals rather than details about you.
          </li>
          <li>To keep your account and the shop secure and prevent misuse.</li>
        </ul>
        <p>
          We don&apos;t sell your personal information, and we don&apos;t use it
          for advertising.
        </p>
      </section>

      <section>
        <h2>4. How we use AI</h2>
        <p>
          Some features use Claude, an AI model made by Anthropic. Here is what
          it sees and why:
        </p>
        <ul>
          <li>
            <strong>Chatting with Sugar:</strong> your messages and any photos
            you attach go to Claude so it can answer. If you&apos;re signed in,
            and only when your question needs it, Sugar can also read your cart,
            your orders, and your saved addresses to answer, for example
            &quot;Where is my order?&quot;. Sugar asks you to confirm before it
            places or cancels an order.
          </li>
          <li>
            <strong>Custom cakes:</strong> when you send a cake photo, Claude
            looks at it and suggests the size, flavor, frosting, and
            decorations. You check and change these before you send the request,
            and our staff set the final price.
          </li>
          <li>
            <strong>Smart search:</strong> what you type in the search box and
            our menu go to Claude to find matching products.
          </li>
          <li>
            <strong>Our staff:</strong> our admins can ask Sugar about orders
            and customers to help run the shop. Claude may then see details such
            as names, order history, and delivery addresses. Our weekly report
            is written from sales totals.
          </li>
        </ul>
        <p>
          We don&apos;t keep your chat history. The conversation stays in your
          browser and is gone when you close or refresh it. Only Sugar&apos;s
          latest reply is saved for up to an hour, so you can still get it if
          you lose your connection. Anthropic processes
          what we send only to give us a reply. Under its commercial terms it
          doesn&apos;t use our data to train its models, and it keeps it only
          for a limited time for safety checks. AI can make mistakes, so please
          check prices, dates, and order details before you confirm.
        </p>
      </section>

      <section>
        <h2>5. Who we share it with</h2>
        <ul>
          <li>
            <strong>Our delivery riders:</strong> the recipient&apos;s name,
            phone number, address, and map pin for the order they deliver.
          </li>
          <li>
            <strong>Service providers</strong> who run parts of the shop for us
            and may only use your information to do that:
            <ul>
              <li>Google, for &quot;Sign in with Google&quot;</li>
              <li>Resend, to send sign-in emails</li>
              <li>Semaphore, to send text messages</li>
              <li>Anthropic, for the AI features in section 4</li>
              <li>Mapbox, for maps and finding addresses</li>
              <li>
                Vercel and our database and file storage providers, to host the
                shop and store its data and photos
              </li>
            </ul>
          </li>
          <li>
            <strong>Authorities</strong>, when the law requires it.
          </li>
        </ul>
        <p>
          Some of these providers store data outside the Philippines. We only
          use providers that protect it.
        </p>
      </section>

      <section>
        <h2>6. Riders</h2>
        <p>
          If you deliver for us, we also keep your driver&apos;s license and ID
          photos and their details, such as your name, birthday, ID number, and
          address. Claude can read an ID photo to fill in the form, and an admin
          checks each field. While you have an order out for delivery, we record
          your phone&apos;s location so customers and the shop can follow the
          delivery. Your live position is removed when you finish, and the route
          history is deleted after 30 days.
        </p>
      </section>

      <section>
        <h2>7. How long we keep it</h2>
        <ul>
          <li>
            Your account, addresses, and cart: while you use your account.
          </li>
          <li>
            Orders and custom cake records: as long as tax and accounting rules
            require. After that we delete or anonymize them.
          </li>
          <li>
            Messages to the shop and account blocks: while you have an account,
            and deleted with it.
          </li>
          <li>Sign-in codes: 5 minutes.</li>
          <li>Rider route history: 30 days.</li>
          <li>
            Sugar chats: not kept by us, except Sugar&apos;s latest reply, for
            up to an hour.
          </li>
        </ul>
      </section>

      <section>
        <h2>8. How we protect it</h2>
        <p>
          Data is sent over encrypted connections (HTTPS). Custom cake and ID
          photos are kept in private storage that only our staff can open. Only
          staff who need it can see customer details.
        </p>
      </section>

      <section>
        <h2>9. Your rights</h2>
        <p>
          You can ask to see, correct, download, or delete your personal
          information, or object to how we use it, including its use with AI.
          You can delete your saved addresses and your reviews yourself at any
          time. For anything else, contact us and we&apos;ll respond within a
          reasonable time. If you aren&apos;t satisfied, you can complain to the
          National Privacy Commission.
        </p>
        <LegalContact>To make a privacy request</LegalContact>
      </section>

      <section>
        <h2>10. Changes</h2>
        <p>
          We may update this policy. The date at the top shows the latest
          version, and we&apos;ll tell you in the app about important changes.
        </p>
      </section>
    </LegalPage>
  );
}
