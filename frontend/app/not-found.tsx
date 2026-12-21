import type { Metadata } from "next";
import Link from "next/link";
import { IconCakeOff } from "@tabler/icons-react";

import { BrandLogo } from "@/components/brand-logo";
import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Page not found · Whiskly Bakeshop",
};

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-16">
      <Link href="/" className="mx-auto">
        <BrandLogo className="h-14" />
      </Link>
      <EmptyBanner
        icon={<IconCakeOff stroke={1.5} />}
        title="We couldn't find that page"
        description="The link may be old, or the treat may no longer be on the menu."
        action={
          <Link
            href="/"
            className={cn(buttonVariants({ size: "sm" }), "rounded-full")}
          >
            Back to the shop
          </Link>
        }
      />
    </main>
  );
}
