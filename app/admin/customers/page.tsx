import { customerColumns } from "@/components/customers/columns";
import { DataTable } from "@/components/data-table/data-table";
import { customerData } from "@/lib/data";

export default function Page() {
  return (
    <div className="flex flex-col gap-6 p-4 lg:p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground">
          Relationships workspace
        </p>
        <h1 className="font-serif text-4xl">Customers</h1>
        <p className="text-xs text-muted-foreground">
          Understand regulars and create sweeter experiences.
        </p>
      </div>

     <DataTable data={customerData} columns={customerColumns} />
    </div>
  );
}
