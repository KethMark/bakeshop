import { RiderHeader } from "@/components/rider/rider-header";
import { requireRolePage } from "@/lib/require-role-page";

export const instant = false;

export default async function RiderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireRolePage("RIDER");

  return (
    <>
      <RiderHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col">
        {children}
      </main>
    </>
  );
}
