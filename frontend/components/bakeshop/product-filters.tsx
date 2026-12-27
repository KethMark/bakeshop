"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { IconHeart, IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import {
  categories,
  DEFAULT_SORT,
  priceRanges,
  sortOptions,
} from "@/lib/product-filters";
import { cn } from "@/lib/utils";

const ALL = "all";

type Option = { value: string; label: string };

function FilterSelect({
  label,
  value,
  options,
  onChange,
  className,
  prefix,
}: {
  label: string;
  prefix?: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => next !== null && onChange(next)}
    >
      <SelectTrigger
        aria-label={label}
        className={cn(
          "h-9 rounded-full bg-secondary px-4 font-medium",
          className,
        )}
      >
        {prefix && (
          <span className="font-normal text-muted-foreground">{prefix}</span>
        )}
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} align="start">
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function ProductFilters() {
  const router = useRouter();
  const params = useSearchParams();

  function setParam(name: string, value: string | null) {
    const next = new URLSearchParams(params);

    if (value === null) next.delete(name);
    else next.set(name, value);

    const query = next.toString();
    router.push(query ? `/?${query}` : "/", { scroll: false });
  }

  function setFilter(name: string, value: string) {
    setParam(name, value === ALL ? null : value);
  }

  return (
    // Phones scroll the filters sideways; larger screens wrap them
    <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 sm:gap-3 [&::-webkit-scrollbar]:hidden [&>*]:shrink-0">
      <FilterSelect
        label="Category"
        value={params.get("category") ?? ALL}
        options={[{ value: ALL, label: "All categories" }, ...categories]}
        onChange={(value) => setFilter("category", value)}
      />

      <FilterSelect
        label="Price"
        value={params.get("price") ?? ALL}
        options={[{ value: ALL, label: "Any price" }, ...priceRanges]}
        onChange={(value) => setFilter("price", value)}
      />

      <FilterSelect
        label="Availability"
        value={params.get("stock") ?? ALL}
        options={[
          { value: ALL, label: "Availability" },
          { value: "in", label: "In stock only" },
        ]}
        onChange={(value) => setFilter("stock", value)}
      />

      <Toggle
        pressed={params.get("favorites") === "1"}
        onPressedChange={(pressed) =>
          setParam("favorites", pressed ? "1" : null)
        }
        className="h-9 rounded-full bg-secondary px-4 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
      >
        <IconHeart className="size-4" stroke={1.5} />
        Favorites
      </Toggle>

      {params.size > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="rounded-full"
          onClick={() => router.push("/", { scroll: false })}
        >
          <IconX data-icon="inline-start" stroke={1.5} />
          Clear
        </Button>
      )}

      <FilterSelect
        label="Sort by"
        value={params.get("sort") ?? DEFAULT_SORT}
        options={sortOptions}
        prefix="Sort:"
        onChange={(value) => setParam("sort", value)}
        className="border-border bg-background sm:ml-auto"
      />
    </div>
  );
}
