import Content from "@/components/Content";
import { DailySummarySkeleton } from "@/components/DailyStatus/DailySummary";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export default function DailyLoading() {
  return (
    <Content>
      <main className="flex flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold">每日训练</h1>
          <Skeleton className="h-[1.8125rem] w-24" />
        </header>
        <LoadingStatus>正在读取本周训练记录…</LoadingStatus>
        <div aria-busy="true" className="space-y-3">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                <Skeleton className="size-[1.8125rem] shrink-0" />
                <Skeleton className="max-w-40" />
                <Skeleton className="size-[1.8125rem] shrink-0" />
              </div>
              <Skeleton className="h-[1.8125rem] w-20 shrink-0" />
            </div>
            <div className="grid min-w-0 grid-cols-7 gap-1 sm:gap-2">
              {Array.from({ length: 7 }, (_, index) => (
                <Skeleton key={index} className="h-16 min-w-0 rounded-lg" />
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="w-36" />
          <DailySummarySkeleton />
        </div>
      </main>
    </Content>
  );
}
