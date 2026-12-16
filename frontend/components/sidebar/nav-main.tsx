"use client";

import { type Icon } from "@tabler/icons-react";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "../ui/sidebar";
import Link from "next/link";
import { cn } from "cn";
import { usePathname } from "next/navigation";

// label: the group's heading, if any. className places the group, like
// mt-auto for the one at the bottom.
export function NavMain({
  label,
  className,
  items,
}: {
  label?: string;
  className?: string;
  items: {
    title: string;
    url: string;
    icon?: Icon;
    // A count shown on the right, like new concerns
    badge?: number;
  }[];
}) {
  const pathname = usePathname();
  return (
    <SidebarGroup
      className={cn("group-data-[collapsible=icon]:hidden px-4", className)}
    >
      {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarMenu>
        {items.map((item) => {
          const isActive =
            pathname === item.url ||
            (item.url !== "/admin" && pathname.startsWith(item.url + "/"));

          return (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                render={<Link href={item.url} />}
                isActive={isActive}
                className="px-4 [&>svg]:size-5"
              >
                {item.icon && <item.icon stroke={1.5} />}
                <span>{item.title}</span>
              </SidebarMenuButton>
              {!!item.badge && (
                <SidebarMenuBadge className="top-1/2! right-3 -translate-y-1/2 bg-destructive text-white!">
                  {item.badge}
                </SidebarMenuBadge>
              )}
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
