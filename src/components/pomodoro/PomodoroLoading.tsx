import { FlipTimeSkeleton } from "@/components/Clock/FlipTimeSkeleton";
import Content from "@/components/Content";
import { NeuSurface } from "@/components/ui/neu-surface";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export function PomodoroHistoryRowsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 2 }, (_, row) => (
        <NeuSurface key={row} elevation="flat" className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="max-w-36" />
            <Skeleton className="size-4 shrink-0" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Skeleton className="h-3" />
            <Skeleton className="h-3" />
            <Skeleton className="h-3" />
          </div>
        </NeuSurface>
      ))}
    </div>
  );
}

function PomodoroCalendarSkeleton() {
  return (
    <div className="min-w-0 space-y-4 p-2">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-7 max-w-28" />
        <div className="flex gap-1">
          <Skeleton className="size-9" />
          <Skeleton className="size-9" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, col) => (
          <Skeleton key={col} className="h-3 w-3/4 justify-self-center" />
        ))}
        {Array.from({ length: 42 }, (_, day) => (
          <Skeleton key={day + 7} className="aspect-square h-auto min-w-0" />
        ))}
      </div>
      <Skeleton className="h-7 w-20" />
    </div>
  );
}

export function PomodoroWorkspaceSkeleton() {
  return (
    <Content
      className="flex justify-center"
      leftSideBar={
        <div aria-hidden="true" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-7 max-w-36" />
            <Skeleton className="h-7 w-12 shrink-0" />
          </div>
          <Skeleton className="h-3 w-1/2" />
          <PomodoroHistoryRowsSkeleton />
        </div>
      }
      rightSideBar={
        <div aria-hidden="true">
          <PomodoroCalendarSkeleton />
        </div>
      }
    >
      <main className="my-auto flex w-full min-w-0 shrink-0 flex-col items-center space-y-4">
        <h1 className="sr-only">番茄钟</h1>
        <LoadingStatus>正在恢复番茄钟状态…</LoadingStatus>
        <NeuSurface
          className="flex h-[30rem] w-[28rem] max-w-full shrink-0 flex-col justify-center space-y-5 p-6"
          aria-busy="true"
        >
          <div className="flex flex-col items-center">
            <Skeleton className="h-3 w-16" />
            <div className="my-8 max-w-full">
              <FlipTimeSkeleton pairs={2} />
            </div>
            <Skeleton className="h-3 w-28" />
          </div>
          <div className="flex justify-center gap-2">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-12" />
            <Skeleton className="h-7 w-12" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="col-span-2 w-20" />
            {Array.from({ length: 4 }, (_, field) => (
              <div key={field} className="space-y-1">
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-9" />
              </div>
            ))}
          </div>
        </NeuSurface>
      </main>
    </Content>
  );
}
