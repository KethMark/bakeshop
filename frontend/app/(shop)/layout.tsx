import { Suspense } from "react";

import { FeedbackDialog } from "@/components/bakeshop/feedback-dialog";
import { SiteFooter } from "@/components/bakeshop/site-footer";
import { SiteNav } from "@/components/bakeshop/site-nav";
import { SugarLauncher } from "@/components/sugar/sugar-launcher";

export default function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <SiteNav />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-24 sm:px-6">
        {children}
      </main>
      <SiteFooter />
      <Suspense fallback={null}>
        <SugarLauncher />
        <FeedbackDialog />
      </Suspense>
    </>
  );
}
