"use client";

import { useRouter } from "next/navigation";
import { IconArrowLeft, IconEdit, IconSparkles } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";

// The full-page Sugar header: Back, Sugar's icon and name in the middle, and
// New chat, so messages no longer scroll under a floating button
export function SugarPageHeader() {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  return (
    <header className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 sm:px-4">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="justify-self-start rounded-md"
        onClick={goBack}
      >
        <IconArrowLeft
          data-icon="inline-start"
          className="size-4"
          stroke={1.5}
        />
        Back
      </Button>
      <div className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-brand-banner text-brand-caramel">
          <IconSparkles className="size-4" stroke={1.5} />
        </span>
        <h1 className="text-[15px] font-semibold">Sugar</h1>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        title="New chat"
        aria-label="New chat"
        className="justify-self-end"
        onClick={() =>
          import("./chat").then(({ resetSugarChat }) =>
            resetSugarChat({ keepDraft: true }),
          )
        }
      >
        <IconEdit className="size-4.5" stroke={1.5} />
      </Button>
    </header>
  );
}
