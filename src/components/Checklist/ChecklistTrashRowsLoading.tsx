import { Skeleton } from "@/components/ui/skeleton";

export function ChecklistTrashRowsLoading() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className="flex items-center justify-between gap-3 p-[var(--spacing-panel-inset-compact)]"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="w-2/3 max-w-44" />
            <Skeleton className="h-3 w-24 max-w-full" />
          </div>
          <Skeleton className="h-7 w-12" />
        </div>
      ))}
    </div>
  );
}
