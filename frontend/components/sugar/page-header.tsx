"use client";

import { useRouter } from "next/navigation";
import { IconArrowLeft, IconEdit } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

// The full-page Sugar header: Back, the same "Sugar · AI" title and New chat
// button as the launcher, so messages no longer scroll under a floating button
export function SugarPageHeader() {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  return (
    <header className="flex shrink-0 items-center gap-2 border-b px-2 py-2 sm:px-4">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="rounded-md"
        onClick={goBack}
      >
        <IconArrowLeft className="size-4" stroke={1.5} />
        Back
      </Button>
      <div className="flex min-w-0 flex-1 items-center justify-center gap-2">
        <h1 className="text-[15px] font-semibold">Sugar</h1>
        <Badge variant="secondary" className="rounded-full">
          AI
        </Badge>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="rounded-md"
        onClick={() =>
          import("./chat").then(({ resetSugarChat }) => resetSugarChat())
        }
      >
        <IconEdit className="size-4" stroke={1.5} />
        New chat
      </Button>
    </header>
  );
}
