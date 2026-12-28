import type { ReactNode } from "react";
import { IconCake } from "@tabler/icons-react";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { cn } from "@/lib/utils";

type EmptyBannerProps = {
  title: string;
  description: string;
  // A button or link below the message, e.g. "Browse all"
  action?: ReactNode;
  // Defaults to a cake
  icon?: ReactNode;
  className?: string;
};

// The shop's "nothing here" message: icon, title, description, and an action
export function EmptyBanner({
  title,
  description,
  action,
  icon,
  className,
}: EmptyBannerProps) {
  return (
    // flex-none keeps it from filling a tall page
    <Empty className={cn("flex-none border", className)}>
      <EmptyHeader>
        <EmptyMedia variant="icon" aria-hidden="true">
          {icon ?? <IconCake stroke={1.5} />}
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}
