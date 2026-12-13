import { Skeleton } from "@/components/ui/skeleton";

export function ChecklistItemGridLoading() {
  return (
    <div className="min-w-0 p-[var(--spacing-panel-inset-default)]">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),12.5rem))] gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex min-w-0 flex-col gap-3 rounded-xl bg-foreground/5 p-3">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-3/5" />
            <Skeleton className="mt-1 size-7 self-end" />
          </div>
        ))}
      </div>
    </div>
  );
}
