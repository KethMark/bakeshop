"use client";

import type { ComponentProps } from "react";
import Link from "next/link";

let scrollOnArrival = false;

// Also used by the back-to-top button, which scrolls smoothly
export function scrollToProducts(options?: ScrollIntoViewOptions) {
  const section = [
    ...document.querySelectorAll<HTMLElement>("[data-products]"),
  ].find((element) => element.offsetParent !== null);

  section?.scrollIntoView(options);
  return section !== undefined;
}

export function scrollAfterProductsLink() {
  if (scrollOnArrival && scrollToProducts()) scrollOnArrival = false;
}

export function ProductsLink({
  onNavigate,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      scroll={false}
      onNavigate={(event) => {
        onNavigate?.(event);
        scrollOnArrival = !scrollToProducts();
      }}
    />
  );
}
