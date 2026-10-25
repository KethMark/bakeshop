import {
  IconArrowsSort,
  IconCheck,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command"

interface FilterableColumn {
  getFacetedUniqueValues?: () => Map<unknown, number>;
  getFilterValue?: () => unknown;
  setFilterValue: (value: string[] | undefined) => void;
}

interface DataTableColumnHeaderProps {
  column: FilterableColumn;
  title: string;
  props: {
    label: string;
    value: string;
  }[];
}

export function DataTableColumnHeader({
  column,
  title,
  props,
}: DataTableColumnHeaderProps) {
const facets = column.getFacetedUniqueValues?.() ?? new Map();

const selectedValues = new Set(
  (column.getFilterValue?.() as string[] | undefined) ?? [],
);

  return (
    <Popover>
      <PopoverTrigger
        render={<Button variant="ghost" size="sm" className="-ml-3 h-8" />}
      >
        <span>{title}</span>
        <IconArrowsSort className="ml-2 h-4 w-4" />
      </PopoverTrigger>

      <PopoverContent className="w-45 p-0" align="start">
        <Command>
          <CommandList>
            <CommandGroup>
              {props.map((prop) => {
                const isSelected = selectedValues.has(prop.value);
                const count = facets.get(prop.value);

                return (
                  <CommandItem
                    key={prop.value}
                    value={prop.label}
                    onSelect={() => {
                      const nextValues = new Set(selectedValues);

                      if (isSelected) {
                        nextValues.delete(prop.value);
                      } else {
                        nextValues.add(prop.value);
                      }

                      const filterValues = Array.from(nextValues);

                      column.setFilterValue(
                        filterValues.length > 0 ? filterValues : undefined,
                      );
                    }}
                  >
                    <div
                      className={cn(
                        "mr-2 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-primary",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "opacity-50 [&_svg]:invisible",
                      )}
                    >
                      <IconCheck className="h-4 w-4" />
                    </div>

                    <span className="flex-1 truncate">{prop.label}</span>

                    {count !== undefined && (
                      <span className="ml-auto font-mono text-xs tabular-nums">
                        {count}
                      </span>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
