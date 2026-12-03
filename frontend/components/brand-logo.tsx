import Image from "next/image";

import { cn } from "@/lib/utils";

export function BrandLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/brand/whiskly-bakeshop.svg"
      alt="Whiskly Bakeshop"
      width={1087}
      height={347}
      loading="eager"
      className={cn("h-10 w-auto", className)}
    />
  );
}
