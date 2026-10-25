import { DataTable } from "@/components/orders/data-table";
import { TableData } from "@/lib/data";

export default function Page() {
  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          Sales Workspace
        </p>
        <h1 className="font-serif text-4xl">Orders</h1>
        <p className="text-xs text-muted-foreground">
          Manage every pickup, delivery, and walk-in order.
        </p>
      </div>

      <DataTable data={TableData} />
    </div>
  );
}
