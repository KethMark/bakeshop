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
import { NavUser } from "./nav-user";

// Grouped by the job an admin is doing
const navGroups = [
  {
    label: "Insights",
    items: [
      { title: "Overview", url: "/admin", icon: IconLayoutDashboard },
      { title: "Weekly report", url: "/admin/reports", icon: IconSparkles },
    ],
  },
  {
    label: "Sales",
    items: [
      { title: "Orders", url: "/admin/orders", icon: IconClipboardList },
      { title: "Custom cakes", url: "/admin/custom-cakes", icon: IconCake },
      { title: "Customers", url: "/admin/customers", icon: IconUsers },
    ],
  },
  {
    label: "Delivery",
    items: [{ title: "Riders", url: "/admin/riders", icon: IconMotorbike }],
  },
  {
    label: "Catalog",
    items: [
      { title: "Products", url: "/admin/products", icon: IconBox },
      { title: "Inventory", url: "/admin/inventory", icon: IconPackage },
    ],
  },
];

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
      <SidebarContent className="gap-3">
        {navGroups.map((group) => (
          <NavMain key={group.label} label={group.label} items={group.items} />
        ))}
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
