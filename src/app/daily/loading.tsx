import Content from "@/components/Content";
import { DailySummarySkeleton } from "@/components/DailyStatus/DailySummary";
import { Skeleton } from "@/components/ui/skeleton";

export default function DailyLoading() {
  return (
    <Content>
      <main className="flex flex-col gap-2">
        <h1 className="sr-only">每日训练</h1>
        <div aria-busy="true" className="space-y-2">
          <Skeleton className="h-7 w-28" />
          <div className="mb-2 min-w-0 space-y-4 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 grow items-center justify-between gap-1">
                <Skeleton className="size-5 shrink-0" />
                <Skeleton className="max-w-32" />
                <Skeleton className="size-5 shrink-0" />
              </div>
              <Skeleton className="h-5 w-20 shrink-0" />
            </div>
            <div className="grid min-w-0 grid-cols-7 gap-1">
              {Array.from({ length: 7 }, (_, index) => (
                <Skeleton key={index} className="h-16 min-w-0 rounded-lg" />
              ))}
            </div>
          </div>
        </div>
        <DailySummarySkeleton />
      </main>
    </Content>
  );
}
