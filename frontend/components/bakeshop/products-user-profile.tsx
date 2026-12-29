"use client";

import Link from "next/link";
import {
  IconCreditCard,
  IconLogout,
  IconReceipt,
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
import { cn, getInitials } from "@/lib/utils";
import { addressesQueryKey } from "@/lib/addresses";
import { myOrdersQueryKey } from "@/lib/my-orders";

export const UserProfile = () => {
  const { data: session, isPending } = useSession();
  const queryClient = useQueryClient();

  if (isPending) {
    return <Skeleton className="size-10 rounded-full" />;
  }

  if (!session) {
    return (
      <Link
        href="/login"
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon-lg" }),
          "size-10 rounded-full",
        )}
        aria-label="Sign in"
        title="Sign in"
      >
        <IconUser className="size-5.5" stroke={1.5} />
      </Link>
    );
  }

  const { user } = session;

  async function handleLogout() {
    // First, while the server still knows whose reply to stop
    await import("@/components/sugar/chat")
      .then(({ resetSugarChat }) => resetSugarChat())
      .catch(() => {});
    await signOut();
    await queryClient.resetQueries({ queryKey: cartQueryKey });
    queryClient.removeQueries({ queryKey: addressesQueryKey });
    queryClient.removeQueries({ queryKey: myOrdersQueryKey });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-lg"
            className="size-10 rounded-full"
            aria-label="Account menu"
            title="Account"
          >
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
          <DropdownMenuItem render={<Link href="/orders" />}>
            <IconReceipt stroke={1.5} />
            My orders
          </DropdownMenuItem>
          <DropdownMenuItem disabled>
            <IconUser stroke={1.5} />
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem disabled>
            <IconCreditCard stroke={1.5} />
            Billing
          </DropdownMenuItem>
          <DropdownMenuItem disabled>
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
