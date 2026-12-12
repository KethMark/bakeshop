"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  IconCake,
  IconChevronDown,
  IconMenu2,
  IconReceipt,
} from "@tabler/icons-react";

import { BrandLogo } from "@/components/brand-logo";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { drawerToast } from "@/components/ui/toast";
import { cartErrorMessage, useCart } from "@/lib/cart";
import { categoryLinks, shopLinks } from "@/lib/product-filters";
import { peso } from "@/lib/products";
import { shippingTiers } from "@/lib/shipping";
import { cn } from "@/lib/utils";
import { ProductSearch } from "./product-search";
import { ProductCart } from "./products-cart";
import { ProductsLink } from "./products-link";
import { UserProfile } from "./products-user-profile";

function CartButton() {
  const cart = useCart();
  const router = useRouter();
  const pathname = usePathname();
  // Sugar's "View cart" links here with ?cart=open
  const openFromLink = useSearchParams().get("cart") === "open";
  const [open, setOpen] = useState(false);

  function showCartError(error: unknown) {
    drawerToast.add({ title: cartErrorMessage(error), type: "warning" });
  }

  return (
    <ProductCart
      open={open || openFromLink}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) cart.refreshCart();
        // Clear ?cart=open so the drawer closes and the link works again
        if (!nextOpen && openFromLink)
          router.replace(pathname, { scroll: false });
      }}
      items={cart.items}
      onSelectionChange={(productId, selected) => {
        cart.updateItem({ productId, selected }).catch(showCartError);
      }}
      onQuantityChange={(productId, quantity) => {
        cart.updateItem({ productId, quantity }).catch(showCartError);
      }}
      onRemove={(productId) => {
        cart.removeItem(productId).catch(showCartError);
      }}
      onCheckout={(selectedItems) => {
        if (selectedItems.length === 0) return;

        const params = new URLSearchParams();

        for (const { product, quantity } of selectedItems) {
          params.append("item", `${product.id}:${quantity}`);
        }

        setOpen(false);
        router.push(`/checkout?${params.toString()}`);
      }}
    />
  );
}

function DeliveryFees() {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-sm">
      {shippingTiers.map(({ minimum, fee }, index) => (
        <div key={minimum} className="contents">
          <dt className="text-muted-foreground">
            {index === shippingTiers.length - 1
              ? "Smaller orders"
              : `${peso.format(minimum)} and up`}
          </dt>
          <dd className="text-right font-medium tabular-nums">
            {peso.format(fee)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// Pages with their own link, like "My Orders"
const pageLinks = [
  { href: "/orders", label: "My Orders", icon: IconReceipt },
  { href: "/custom-cake", label: "Custom cake", icon: IconCake },
] as const;

type PageLinkProps = { href: string; label: string; current: boolean };

// A desktop page link, highlighted while you're on that page
function PageLink({ href, label, current }: PageLinkProps) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={cn(
        buttonVariants({ variant: "ghost", size: "lg" }),
        "px-2 xl:px-4 aria-[current=page]:bg-muted",
      )}
    >
      {label}
    </Link>
  );
}

// Reading the URL has to happen inside <Suspense> (see DesktopLinks), or
// it blocks prerendering on pages like /products/[id]
function CurrentPageLink(props: Omit<PageLinkProps, "current">) {
  return <PageLink {...props} current={usePathname() === props.href} />;
}

function DesktopLinks() {
  return (
    <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="lg" className="px-2 xl:px-4" />}
        >
          Categories
          <IconChevronDown className="size-4" stroke={1.5} />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-48">
          {categoryLinks.map(({ href, label }) => (
            <DropdownMenuItem key={href} render={<ProductsLink href={href} />}>
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {shopLinks.map(({ href, label }) => (
        <ProductsLink
          key={href}
          href={href}
          className={cn(
            buttonVariants({ variant: "ghost", size: "lg" }),
            "px-2 xl:px-4",
          )}
        >
          {label}
        </ProductsLink>
      ))}

      {pageLinks.map(({ href, label }) => (
        <Suspense
          key={href}
          fallback={<PageLink href={href} label={label} current={false} />}
        >
          <CurrentPageLink href={href} label={label} />
        </Suspense>
      ))}
    </nav>
  );
}

function MobileMenu() {
  const [open, setOpen] = useState(false);

  const items = [...categoryLinks, ...shopLinks];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="lg:hidden"
            aria-label="Open menu"
          />
        }
      >
        <IconMenu2 className="size-5" stroke={1.5} />
      </SheetTrigger>
      <SheetContent side="left">
        <SheetHeader>
          <SheetTitle>
            <BrandLogo />
          </SheetTitle>
          <SheetDescription>Browse the shop.</SheetDescription>
        </SheetHeader>

        <nav aria-label="Mobile" className="flex flex-col px-3">
          {items.map(({ href, label }) => (
            <ProductsLink
              key={href}
              href={href}
              onNavigate={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-base font-medium hover:bg-muted"
            >
              {label}
            </ProductsLink>
          ))}
          {pageLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              onNavigate={() => setOpen(false)}
              className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-base font-medium hover:bg-muted"
            >
              <Icon className="size-5" stroke={1.5} aria-hidden="true" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="mt-4 border-t px-6 pt-4">
          <p className="mb-3 text-sm font-semibold">Delivery fees</p>
          <DeliveryFees />
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function SiteNav() {
  return (
    <>
      <div className="bg-primary text-primary-foreground">
        <p className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-4 py-2 text-xs sm:text-sm">
          Freshly baked cakes, cupcakes, and tarts
          <span aria-hidden="true">|</span>
          <ProductsLink
            href="/"
            className="font-medium whitespace-nowrap underline-offset-4 hover:underline"
          >
            Shop Now
          </ProductsLink>
        </p>
      </div>

      <header className="sticky top-0 z-40 border-b bg-background">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:flex-nowrap">
          <div className="flex items-center gap-1">
            <MobileMenu />
            <Link href="/" className="shrink-0">
              <BrandLogo className="h-9 lg:h-10" />
            </Link>
          </div>

          <DesktopLinks />

          <div className="order-last w-full lg:order-0 lg:ml-auto lg:w-auto lg:max-w-xs lg:flex-1">
            <ProductSearch />
          </div>

          <div className="ml-auto flex items-center gap-1 sm:gap-2 lg:ml-0">
            <UserProfile />
            <Suspense fallback={null}>
              <CartButton />
            </Suspense>
          </div>
        </div>
      </header>
    </>
  );
}
