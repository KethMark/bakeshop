"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconArrowsDiagonal,
  IconEdit,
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
import { SugarChatSkeleton } from "@/components/skeletons/sugar-chat-skeleton";
import { useSession } from "@/lib/auth";

const SugarChat = dynamic(
  () => import("./chat").then(({ SugarChat }) => SugarChat),
  {
    ssr: false,
    loading: () => <SugarChatSkeleton />,
  },
);

// A guest's chat, kept in this tab while they leave to sign in from Sugar
export const SAVED_CHAT_KEY = "sugar-chat-before-sign-in";

// Opens the launcher on this page, while one is mounted
let openLauncher: (() => void) | null = null;

// Opens Sugar and sends a question for the user
export function askSugar(text: string) {
  openLauncher?.();
  void import("./chat").then(({ sendToSugar }) => sendToSugar(text));
}

export function SugarLauncher() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { data: session } = useSession();

  useEffect(() => {
    openLauncher = () => setOpen(true);
    return () => {
      openLauncher = null;
    };
  }, []);

  // Back from signing in: open Sugar, which picks the chat up again
  const [checkedSession, setCheckedSession] = useState<typeof session>(null);
  if (session !== checkedSession) {
    setCheckedSession(session);
    if (
      session &&
      session.user.role !== "ADMIN" &&
      session.user.role !== "RIDER" &&
      sessionStorage.getItem(SAVED_CHAT_KEY)
    )
      setOpen(true);
  }

  if (pathname === "/checkout") return null;

  return (
    <Popover
      open={open}
      onOpenChange={(nextOpen, { reason }) => {
        // The photo picker takes focus away; keep Sugar open while it's up.
        if (reason === "focus-out") return;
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
            className="fixed right-4 bottom-4 z-40 size-12 rounded-full shadow-lg sm:right-6 sm:bottom-6 print:hidden"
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
        <div className="flex items-center gap-2 border-b py-2 pr-2 pl-4">
          <PopoverTitle className="text-[15px] font-semibold">
            Sugar
          </PopoverTitle>
          <Badge variant="secondary" className="rounded-full">
            AI
          </Badge>

          <div className="ml-auto flex items-center">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="New chat"
              aria-label="New chat"
              onClick={() =>
                import("./chat").then(({ resetSugarChat }) => resetSugarChat())
              }
            >
              <IconEdit className="size-4.5" stroke={1.5} />
            </Button>
            <Link
              href="/sugar"
              onClick={() => setOpen(false)}
              title="Open full page"
              aria-label="Open full page"
              className={buttonVariants({ variant: "ghost", size: "icon" })}
            >
              <IconArrowsDiagonal className="size-4.5" stroke={1.5} />
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Close"
              aria-label="Close Sugar"
              onClick={() => setOpen(false)}
            >
              <IconX className="size-4.5" stroke={1.5} />
            </Button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1">
          <SugarChat />
        </div>
      </PopoverContent>
    </Popover>
  );
}
