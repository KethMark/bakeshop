import type { ReactNode } from "react";
import { cacheLife } from "next/cache";
import { IconArrowUpRight, IconMail, IconMapPin } from "@tabler/icons-react";

import { BrandLogo } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SHOP_EMAIL } from "@/lib/concerns";
import { paymentMethods } from "@/lib/payment-methods";
import { categoryLinks, shopLinks } from "@/lib/product-filters";
import { cn } from "@/lib/utils";
import { ContactDialog } from "./contact-form";
import { ProductsLink } from "./products-link";

const linkStyles =
  "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

async function CurrentYear() {
  "use cache";
  cacheLife("days");

  return <>{new Date().getFullYear()}</>;
}

function FooterColumn({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className}>
      <h2 className="mb-2 w-full text-sm font-semibold text-primary sm:mb-4">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-brand-banner text-sm text-primary/80 print:hidden">
      <div className="mx-auto max-w-7xl px-4 pt-10 pb-4 sm:px-6 sm:pt-12">
        <div className="grid grid-cols-[2fr_3fr] gap-x-6 gap-y-7 sm:grid-cols-2 sm:gap-10 lg:grid-cols-[1.5fr_1fr_1fr_1.4fr]">
          <div className="max-sm:col-span-full">
            <BrandLogo className="h-12" />
            <p className="mt-2 sm:mt-4 sm:max-w-64 sm:text-balance">
              Freshly baked cakes, cupcakes, and tarts.
            </p>
          </div>

          <FooterColumn title="Shop">
            <ul className="flex flex-col items-start sm:gap-3">
              {[...categoryLinks, ...shopLinks].map(({ href, label }) => (
                <li key={href}>
                  <ProductsLink
                    href={href}
                    className={cn(linkStyles, "max-sm:block max-sm:py-2")}
                  >
                    {label}
                  </ProductsLink>
                </li>
              ))}
            </ul>
          </FooterColumn>

          <FooterColumn title="Payment">
            <ul className="flex flex-col sm:gap-3">
              {paymentMethods.map(({ value, icon: Icon, label, disabled }) => (
                <li key={value} className="flex items-center gap-2 max-sm:py-2">
                  <Icon className="size-4 shrink-0" stroke={1.5} />
                  {label}
                  {disabled && (
                    <Badge className="bg-background text-primary">Soon</Badge>
                  )}
                </li>
              ))}
            </ul>
          </FooterColumn>

          <FooterColumn
            title="Contact us"
            className="max-sm:col-span-full max-sm:flex max-sm:flex-wrap max-sm:items-center max-sm:justify-between max-sm:gap-y-3"
          >
            <ul className="flex flex-col items-start gap-2 sm:gap-3">
              <li>
                <a
                  href={`mailto:${SHOP_EMAIL}`}
                  className={cn(linkStyles, "inline-flex items-center gap-1.5")}
                >
                  <IconMail className="size-4 shrink-0" stroke={1.5} />
                  {SHOP_EMAIL}
                </a>
              </li>
              <li className="flex items-center gap-1.5">
                <IconMapPin className="size-4 shrink-0" stroke={1.5} />
                Guindulman, Bohol
              </li>
            </ul>
            <ContactDialog
              trigger={
                <Button
                  variant="outline"
                  size="sm"
                  className="border-primary/30 bg-transparent max-sm:h-10 sm:mt-4"
                />
              }
            >
              Send us a message
            </ContactDialog>
          </FooterColumn>
        </div>

        <Separator className="mt-6 mb-2 bg-primary/15 sm:mt-10 sm:mb-4" />

        <div className="flex min-h-16 flex-col justify-center gap-2 pr-16 text-xs sm:flex-row sm:items-center sm:justify-between min-[90rem]:pr-0">
          <p>
            © <CurrentYear /> Whiskly Bakeshop. All rights reserved.
          </p>
          <p>
            Developed by{" "}
            <a
              href="https://www.facebook.com/kethmark.b"
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                linkStyles,
                "inline-flex items-center gap-0.5 font-semibold whitespace-nowrap text-primary",
              )}
            >
              Keth Mark Berou
              <IconArrowUpRight className="size-4" stroke={1.5} />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
