"use client";

import { useRouter } from "next/navigation";
import { IconArrowLeft } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";

export function SugarBackButton() {
  const router = useRouter();

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="absolute top-4 left-4 z-10 rounded-md px-2 py-4"
      onClick={goBack}
    >
      <IconArrowLeft className="size-4" stroke={1.5} />
      Back
    </Button>
  );
}
