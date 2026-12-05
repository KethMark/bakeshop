"use client";

import { useState, type ReactNode } from "react";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";

const PAGE_SIZE = 10;

type PagedProps<T> = {
  items: T[];
  // Used for the page buttons, e.g. "reviews"
  label: string;
  // Gets up to 10 items for the current page
  children: (pageItems: T[]) => ReactNode;
};

// Shows 10 items at a time. The page controls only appear when there's
// more than one page.
export function Paged<T>({ items, label, children }: PagedProps<T>) {
  const [page, setPage] = useState(0);
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  // Stay in range if the list gets shorter (say, after a refresh)
  const current = Math.min(page, pageCount - 1);
  const first = current * PAGE_SIZE;
  const pageItems = items.slice(first, first + PAGE_SIZE);

  return (
    <>
      {children(pageItems)}

      {pageCount > 1 && (
        <div className="flex items-center justify-between border-t px-4 py-2 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {first + 1}–{first + pageItems.length} of {items.length}
          </span>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              <IconChevronLeft />
              <span className="sr-only">Previous {label}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              disabled={current === pageCount - 1}
              onClick={() => setPage(current + 1)}
            >
              <IconChevronRight />
              <span className="sr-only">Next {label}</span>
            </Button>
          </div>
        </div>
      )}
    </>
  );
}