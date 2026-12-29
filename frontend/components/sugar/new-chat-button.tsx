"use client";

import { useSyncExternalStore } from "react";
import { IconEdit } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";

// Whether Sugar is changing something right now, such as placing an order.
// Kept outside the chat, which loads later than this button.
let changing = false;
const listeners = new Set<() => void>();

export function setSugarChanging(next: boolean) {
  changing = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function NewChatButton({ className }: { className?: string }) {
  // Clearing the chat would hide whether the change went through
  const disabled = useSyncExternalStore(
    subscribe,
    () => changing,
    () => false,
  );

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      title="New chat"
      aria-label="New chat"
      className={className}
      disabled={disabled}
      onClick={() =>
        import("./chat").then(({ resetSugarChat }) =>
          resetSugarChat({ keepDraft: true }),
        )
      }
    >
      <IconEdit className="size-4.5" stroke={1.5} />
    </Button>
  );
}
