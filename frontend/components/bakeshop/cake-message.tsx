import { cn } from "@/lib/utils";

// The message the customer asked to have written on a cake, under its name
export function CakeMessage({
  message,
  className,
}: {
  message: string | null | undefined;
  className?: string;
}) {
  if (!message) return null;

  return (
    <p className={cn("text-xs wrap-anywhere", className)}>
      Message: &ldquo;{message}&rdquo;
    </p>
  );
}
