"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { IconLogout } from "@tabler/icons-react";

import { BrandLogo } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth";
import { riderOrdersQueryKey } from "@/lib/rider";

export function RiderHeader() {
  const router = useRouter();
  const queryClient = useQueryClient();

  async function handleLogout() {
    await signOut();
    queryClient.removeQueries({ queryKey: riderOrdersQueryKey });
    router.push("/login");
  }

  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-5xl items-center gap-3 px-4 sm:px-6">
        <Link href="/rider" aria-label="My deliveries">
          <BrandLogo className="h-9" />
        </Link>
        <Badge className="bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
          Rider
        </Badge>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto"
          aria-label="Log out"
          onClick={handleLogout}
        >
          <IconLogout aria-hidden="true" />
        </Button>
      </div>
    </header>
  );
}
