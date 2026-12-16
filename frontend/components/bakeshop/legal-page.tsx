import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { SHOP_EMAIL } from "@/lib/concerns";
import { ContactDialog } from "./contact-form";

// Shared layout for the Terms of Service and Privacy Policy pages
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-primary">{title}</h1>
        <p className="text-sm text-muted-foreground">Last updated {updated}</p>
        <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
          This is placeholder text. Have it reviewed before the shop goes live.
        </p>
      </header>
      <div className="space-y-6 leading-relaxed text-foreground/90 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-primary [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ul+p]:mt-3 [&_p+ul]:mt-2 [&_ul_ul]:mt-1">
        {children}
      </div>
    </article>
  );
}

// The contact line at the end of both pages
export function LegalContact({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3">
      {children}, email{" "}
      <a href={`mailto:${SHOP_EMAIL}`} className="underline underline-offset-4">
        {SHOP_EMAIL}
      </a>{" "}
      or{" "}
      <ContactDialog
        trigger={
          <Button
            variant="link"
            className="h-auto p-0 text-base text-foreground underline"
          />
        }
      >
        use our contact form
      </ContactDialog>
      .
    </p>
  );
}
