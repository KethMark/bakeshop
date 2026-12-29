"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { IconChevronDown, IconMenu2 } from "@tabler/icons-react";

import { BrandLogo } from "@/components/brand-logo";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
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

  // Sugar may have changed the cart since it was last loaded
  const { refreshCart } = cart;
  useEffect(() => {
    if (openFromLink) void refreshCart();
  }, [openFromLink, refreshCart]);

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

        for (const { product, quantity, message } of selectedItems) {
          params.append("item", `${product.id}:${quantity}`);
          if (message) params.append("message", `${product.id}:${message}`);
        }

        setOpen(false);
        router.push(`/checkout?${params.toString()}`);
      }}
    />
  );
}

// Pages with their own link, like "My Orders". On desktop, My Orders lives in
// the account menu instead, to keep the header uncluttered.
const pageLinks = [
  { href: "/orders", label: "My orders" },
  { href: "/custom-cake", label: "Custom cake" },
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
          <DropdownMenuGroup>
            {categoryLinks.map(({ href, label }) => (
              <DropdownMenuItem
                key={href}
                render={<ProductsLink href={href} />}
              >
                {label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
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

      {pageLinks
        .filter(({ href }) => href !== "/orders")
        .map(({ href, label }) => (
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
          {pageLinks.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onNavigate={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-base font-medium hover:bg-muted"
            >
              {label}
            </Link>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}

export function SiteNav() {
  return (
    <>
      <div className="bg-primary text-primary-foreground print:hidden">
        <p className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-4 py-2 text-xs sm:text-sm">
          Freshly baked cakes, cupcakes, and tarts
          <span aria-hidden="true">|</span>
          <ProductsLink
            href="/"
            className="font-medium whitespace-nowrap underline-offset-4 hover:underline"
          >
            Shop now
          </ProductsLink>
        </p>
      </div>

      <header className="sticky top-0 z-40 border-b bg-background print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:flex-nowrap lg:gap-x-6">
          {/* shrink-0 so the logo never gets squeezed under the links */}
          <div className="flex shrink-0 items-center gap-1">
            <MobileMenu />
            <Link href="/" className="shrink-0">
              <BrandLogo className="h-9 lg:h-10" />
            </Link>
          </div>

          <DesktopLinks />

          <div className="order-last w-full lg:order-0 lg:ml-auto lg:w-auto lg:max-w-xs lg:flex-1">
            <ProductSearch />
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-0">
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
