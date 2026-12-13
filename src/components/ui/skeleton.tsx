import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="skeleton"
      className={cn("block h-4 w-full rounded-sm bg-foreground/15", className)}
    />
  );
}

export function LoadingStatus({ children }: { children: string }) {
  return (
    <p className="sr-only" role="status" aria-atomic="true">
      {children}
    </p>
  );
}
