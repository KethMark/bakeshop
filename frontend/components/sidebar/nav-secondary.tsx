import { IconArrowUpRight } from "@tabler/icons-react";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "../ui/sidebar";
import Link from "next/link";

export function NavSecondary() {
  return (
    <div className="mt-auto p-2">
      <SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href="/sugar"/>}
                className="[&>svg]:size-5"
              >
                <IconArrowUpRight  stroke={1.5}/>
                Ask Sugar
              </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </div>
  );
}
