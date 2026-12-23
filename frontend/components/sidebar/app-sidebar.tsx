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
  IconMessageReport,
  IconMessageStar,
  IconMotorbike,
  IconSparkles,
  IconSpeakerphone,
} from "@tabler/icons-react";
import { BrandLogo } from "@/components/brand-logo";
import { useSession } from "@/lib/auth";
import { useNewConcernCount } from "@/lib/concerns";
import { NavMain } from "./nav-main";
import { NavUser } from "./nav-user";

// The everyday pages under "Workspace"; the rest sit at the bottom under
// "More"
const navItems = [
  { title: "Overview", url: "/admin", icon: IconLayoutDashboard },
  { title: "Orders", url: "/admin/orders", icon: IconClipboardList },
  { title: "Products", url: "/admin/products", icon: IconBox },
  { title: "Promotions", url: "/admin/promotions", icon: IconSpeakerphone },
  { title: "Customers", url: "/admin/customers", icon: IconUsers },
  { title: "Inventory", url: "/admin/inventory", icon: IconPackage },
];
const bottomItems = [
  { title: "Riders", url: "/admin/riders", icon: IconMotorbike },
  { title: "Custom cakes", url: "/admin/custom-cakes", icon: IconCake },
  { title: "Concerns", url: "/admin/concerns", icon: IconMessageReport },
  { title: "Feedback", url: "/admin/feedback", icon: IconMessageStar },
  { title: "Weekly report", url: "/admin/reports", icon: IconSparkles },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: session } = useSession();
  const { data: newConcerns = 0 } = useNewConcernCount();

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
        <NavMain label="Workspace" items={navItems} />
        <NavMain
          label="More"
          className="mt-auto"
          items={bottomItems.map((item) =>
            item.url === "/admin/concerns"
              ? { ...item, badge: newConcerns }
              : item,
          )}
        />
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
