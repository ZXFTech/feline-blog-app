import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export default function ChecklistsLoading() {
  return (
    <Content
      rightSideBarFirstOnCompact
      rightSideBar={
        <div className="flex flex-col gap-3 p-[var(--spacing-panel-inset-compact)]">
          <Skeleton className="h-11 rounded-lg" />
          <Skeleton className="h-7 w-36 max-w-full" />
          <Skeleton className="h-7 w-56 max-w-full" />
        </div>
      }
    >
      <main className="flex h-full min-h-[36rem] flex-col gap-4 p-[var(--spacing-panel-inset-default)]">
        <LoadingStatus>正在读取清单…</LoadingStatus>
        <div aria-busy="true" className="flex min-h-0 flex-1 flex-col gap-3">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <h1 className="text-2xl font-bold">确认清单</h1>
            <div aria-hidden="true" className="flex gap-2">
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-7 w-20" />
            </div>
          </header>
          <Skeleton className="ml-auto h-6 w-20" />
          <div className="@container min-h-[24rem] p-[var(--spacing-panel-inset-default)]">
            <div className="flex flex-col gap-3 @min-[1088px]:flex-row">
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="flex min-h-16 flex-wrap items-center gap-3 rounded-xl bg-foreground/5 px-4 py-2 @min-[640px]:min-h-20 @min-[1088px]:h-[180px] @min-[1088px]:w-48 @min-[1088px]:flex-col @min-[1088px]:items-start @min-[1400px]:h-60 @min-[1400px]:w-64"
                >
                  <Skeleton className="size-3 rounded-full" />
                  <Skeleton className="w-24 max-w-full" />
                  <Skeleton className="h-3 w-16" />
                  <div className="ml-auto flex gap-2 @min-[1088px]:mt-auto @min-[1088px]:ml-0">
                    <Skeleton className="size-7" />
                    <Skeleton className="size-7" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </Content>
  );
}
