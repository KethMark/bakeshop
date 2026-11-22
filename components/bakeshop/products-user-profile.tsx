"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarBadge, AvatarFallback, AvatarImage } from "../ui/avatar";
import { IconCreditCard, IconLogout, IconSettings, IconUser } from "@tabler/icons-react";

export const UserProfile = () => { 
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="secondary" size="icon-lg">
            <Avatar size="sm">
              <AvatarImage
                src="https://github.com/KethMark.png"
                alt="@KethMark"
              />
              <AvatarFallback>KM</AvatarFallback>
              <AvatarBadge className="bg-green-600 dark:bg-green-800" />
            </Avatar>
          </Button>
        }
      />
      <DropdownMenuContent className="w-32" align="center">
        <DropdownMenuGroup>
          <DropdownMenuLabel>My Account</DropdownMenuLabel>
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
          <DropdownMenuItem variant="destructive">
            <IconLogout stroke={1.5} />
            Log out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
