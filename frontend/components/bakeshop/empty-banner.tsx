import type { ReactNode } from "react";
import { IconCake } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

type EmptyBannerProps = {
  title: string;
  description: string;
  // A button or link on the right, e.g. "Browse all"
  action?: ReactNode;
  // Defaults to a cake
  icon?: ReactNode;
  className?: string;
};

// A compact "nothing here" banner: icon, a short message, and an action.
// Side by side when the banner is wide; stacked (icon, title, description,
// button) when it's narrow, e.g. on phones. It checks its own width, so it
// works the same in a full page, an admin tab, or the cart.
export function EmptyBanner({
  title,
  description,
  action,
  icon,
  className,
}: EmptyBannerProps) {
  return (
    <div
      className={cn(
        "@container/banner rounded-xl border bg-muted/50 p-4",
        className,
      )}
    >
      <div className="flex flex-col items-start gap-3 @md/banner:flex-row @md/banner:items-center @md/banner:gap-4">
        <div
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground [&_svg]:size-5.5"
        >
          {icon ?? <IconCake stroke={1.5} />}
        </div>

        <div className="min-w-0 @md/banner:flex-1">
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>

        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}