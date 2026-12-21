"use client";

import Link from "next/link";
import { IconAlertTriangle } from "@tabler/icons-react";

import { BrandLogo } from "@/components/brand-logo";
import { EmptyBanner } from "@/components/bakeshop/empty-banner";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-16">
      <Link href="/" className="mx-auto">
        <BrandLogo className="h-14" />
      </Link>
      <EmptyBanner
        icon={<IconAlertTriangle stroke={1.5} />}
        title="Something went wrong"
        description="This page didn't load. Please try again in a moment."
        action={
          <Button
            type="button"
            size="sm"
            className="rounded-full"
            onClick={reset}
          >
            Try again
          </Button>
        }
      />
    </main>
  );
}
