"use client";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "../ui/sidebar";
import Link from "next/link";
import {
  IconClipboardList,
  IconLayoutDashboard,
  IconPackage,
  IconUsers,
  IconBox,
  IconCake,
  IconMotorbike,
  IconSparkles,
} from "@tabler/icons-react";
import { BrandLogo } from "@/components/brand-logo";
import { useSession } from "@/lib/auth";
import { NavMain } from "./nav-main";
import { NavSecondary } from "./nav-secondary";
import { NavUser } from "./nav-user";

const data = {
  navMain: [
    {
      title: "Overview",
      url: "/admin",
      icon: IconLayoutDashboard,
    },
    {
      title: "Orders",
      url: "/admin/orders",
      icon: IconClipboardList,
    },
    {
      title: "Products",
      url: "/admin/products",
      icon: IconBox,
    },
    {
      title: "Customers",
      url: "/admin/customers",
      icon: IconUsers,
    },
    {
      title: "Riders",
      url: "/admin/riders",
      icon: IconMotorbike,
    },
    {
      title: "Inventory",
      url: "/admin/inventory",
      icon: IconPackage,
    },
    {
      title: "Custom cakes",
      url: "/admin/custom-cakes",
      icon: IconCake,
    },
    {
      title: "Weekly report",
      url: "/admin/reports",
      icon: IconSparkles,
    },
  ],
};

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: session } = useSession();

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader className="gap-5 p-4 pb-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              render={<Link href="/admin" />}
              className="h-auto data-[slot=sidebar-menu-button]:p-1.5!"
            >
              <BrandLogo />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        <NavSecondary />
      </SidebarContent>
      <SidebarFooter className="min-h-16">
        {session && (
          <NavUser
            user={{
              name: session.user.name,
              email: session.user.email,
              avatar: session.user.image ?? undefined,
            }}
          />
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
