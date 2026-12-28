import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { SiteHeader } from "@/components/sidebar/site-header";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { AdminQueryProvider } from "./query-provider";
import { requireRolePage } from "@/lib/require-role-page";
import { SugarLauncher } from "@/components/sugar/sugar-launcher";

export const instant = false; 

export default async function Admin({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRolePage("ADMIN");

  return (
    <div>
      <SidebarProvider
        style={
          {
            "--sidebar-width": "calc(var(--spacing) * 72)",
            "--header-height": "calc(var(--spacing) * 12)",
          } as React.CSSProperties
        }
      >
        {/* Around the sidebar too, so its Concerns count updates with the page */}
        <AdminQueryProvider>
          <AppSidebar />
          {/* min-w-0 lets a wide table scroll in its own box, instead of
              stretching the page under the sidebar */}
          <SidebarInset className="min-w-0">
            <SiteHeader />
            <TooltipProvider>{children}</TooltipProvider>
            <SugarLauncher />
          </SidebarInset>
        </AdminQueryProvider>
      </SidebarProvider>
    </div>
  );
}