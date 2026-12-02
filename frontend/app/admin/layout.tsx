import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { SiteHeader } from "@/components/sidebar/site-header";
import { AppSidebar } from "@/components/sidebar/app-sidebar";
import { AdminQueryProvider } from "./query-provider";
import { requireAdminPage } from "@/lib/require-admin-page";

export const instant = false; 

export default async function Admin({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdminPage();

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
        <AppSidebar />
        <SidebarInset>
          <SiteHeader />
          <AdminQueryProvider>
            <TooltipProvider>{children}</TooltipProvider>
          </AdminQueryProvider>
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}