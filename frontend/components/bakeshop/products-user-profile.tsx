"use client";

import Link from "next/link";
import {
  IconCreditCard,
  IconLogout,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from "../ui/avatar";
import { signOut, useSession } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { cartQueryKey } from "@/lib/cart";
import { addressQueryKey } from "../checkout/checkout-address";

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

export const UserProfile = () => {
  const { data: session, isPending } = useSession();
  const queryClient = useQueryClient();

  if (isPending) {
    return <Skeleton className="size-9 rounded-xl" />;
  }

  if (!session) {
    return (
      <Link href="/login" className={buttonVariants({ size: "lg" })}>
        Sign in
      </Link>
    );
  }

  const { user } = session;

  async function handleLogout() {
    await signOut();
    await queryClient.resetQueries({ queryKey: cartQueryKey });
    queryClient.removeQueries({ queryKey: addressQueryKey });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="secondary" size="icon-lg" aria-label="Account menu">
            <Avatar size="sm">
              <AvatarImage
                src={user.image ?? undefined}
                alt={user.name}
                referrerPolicy="no-referrer"
              />
              <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
              <AvatarBadge className="bg-green-600 dark:bg-green-800" />
            </Avatar>
          </Button>
        }
      />
      <DropdownMenuContent className="w-56" align="end">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <p className="truncate text-sm font-medium text-foreground">
              {user.name}
            </p>
            <p className="truncate text-xs font-normal">{user.email}</p>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem>
            <IconUser stroke={1.5} />
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem>
            <IconCreditCard stroke={1.5} />
            Billing
          </DropdownMenuItem>
          <DropdownMenuItem>
            <IconSettings stroke={1.5} />
            Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={handleLogout}>
            <IconLogout stroke={1.5} />
            Log out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
