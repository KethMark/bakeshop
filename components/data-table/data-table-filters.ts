import type { Row, RowData } from "@tanstack/react-table";
import type { DataTableFeatures } from "./data-table-features";

export function multiSelectFilter<TData extends RowData>(
  row: Row<DataTableFeatures, TData>,
  columnId: string,
  filterValue: unknown,
): boolean {
  if (!Array.isArray(filterValue) || filterValue.length === 0) return true;

  const selected: readonly unknown[] = filterValue;
  return selected.includes(row.getValue(columnId));
}