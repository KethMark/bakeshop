import type { ReactNode } from "react";
import { cacheLife } from "next/cache";
import { IconArrowUpRight } from "@tabler/icons-react";

import { BrandLogo } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { paymentMethods } from "@/lib/payment-methods";
import { categoryLinks, shopLinks } from "@/lib/product-filters";
import { peso } from "@/lib/products";
import { shippingTiers } from "@/lib/shipping";
import { cn } from "@/lib/utils";
import { ProductsLink } from "./products-link";

const linkStyles =
  "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

const deliveryFees = shippingTiers.map(({ fee }) => fee);

async function CurrentYear() {
  "use cache";
  cacheLife("days");

  return <>{new Date().getFullYear()}</>;
}

function FooterColumn({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-4 text-sm font-semibold text-primary">{title}</h2>
      {children}
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-brand-banner text-sm text-primary/80">
      <div className="mx-auto max-w-7xl px-4 pt-10 pb-4 sm:px-6 sm:pt-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1.5fr_1.5fr]">
          <div>
            <BrandLogo className="h-12" />
            <p className="mt-4 max-w-64 text-balance">
              Freshly baked cakes, cupcakes, and tarts.
            </p>
          </div>

          <FooterColumn title="Shop">
            <ul className="flex flex-col items-start gap-3">
              {[...categoryLinks, ...shopLinks].map(({ href, label }) => (
                <li key={href}>
                  <ProductsLink href={href} className={linkStyles}>
                    {label}
                  </ProductsLink>
                </li>
              ))}
            </ul>
          </FooterColumn>

          <FooterColumn title="Payment">
            <ul className="flex flex-col gap-3">
              {paymentMethods.map(({ value, label, disabled }) => (
                <li key={value} className="flex items-center gap-2">
                  {label}
                  {disabled && <Badge variant="secondary">Soon</Badge>}
                </li>
              ))}
            </ul>
          </FooterColumn>

          <FooterColumn title="Delivery">
            <p className="tabular-nums">
              {peso.format(Math.min(...deliveryFees))} –{" "}
              {peso.format(Math.max(...deliveryFees))}
            </p>
            <p className="mt-1">Based on your subtotal.</p>
          </FooterColumn>
        </div>

        <Separator className="mt-10 mb-4 bg-primary/15" />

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
