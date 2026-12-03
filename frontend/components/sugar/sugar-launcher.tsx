"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconArrowsDiagonal,
  IconMessageChatbot,
  IconX,
} from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const SugarChat = dynamic(
  () => import("./chat").then(({ SugarChat }) => SugarChat),
  {
    ssr: false,
    loading: () => (
      <p className="m-auto p-6 text-muted-foreground">Loading Sugar…</p>
    ),
  },
);

export function SugarLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  if (pathname === "/checkout") return null;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen, { reason }) => {
        if (reason === "outside-press" || reason === "focus-out") return;
        setOpen(nextOpen);
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            size="icon"
            data-sugar-launcher
            aria-label="Ask Sugar"
            className="fixed right-4 bottom-4 z-40 size-12 rounded-full shadow-lg sm:right-6 sm:bottom-6"
          />
        }
      >
        {open ? (
          <IconX className="size-6!" stroke={1.5} />
        ) : (
          <IconMessageChatbot className="size-6!" stroke={1.5} />
        )}
      </PopoverTrigger>

      <PopoverContent
        side="top"
        align="end"
        sideOffset={12}
        className="h-[min(36rem,var(--available-height))] w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0 sm:w-100"
      >
        <div className="flex items-center gap-2 border-b py-2 pr-2 pl-5">
          <PopoverTitle>Sugar</PopoverTitle>
          <Badge variant="secondary" className="rounded-full">
            Demo
          </Badge>
          <Link
            href="/sugar"
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "ml-auto",
            )}
          >
            <IconArrowsDiagonal className="size-4" stroke={1.5} />
            Open full page
          </Link>
        </div>

        <div className="flex min-h-0 flex-1 pb-2">
          <SugarChat />
        </div>
      </PopoverContent>
    </Popover>
  );
}
