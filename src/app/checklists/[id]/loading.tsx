import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { ChecklistItemGridLoading } from "@/app/checklists/_components/ChecklistItemGridLoading";

export default function ChecklistDetailLoading() {
  return (
    <Content className="checklist-content">
      <main className="h-full min-h-0 w-full p-[var(--spacing-panel-inset-default)]">
        <h1 className="sr-only">清单详情</h1>
        <LoadingStatus>正在读取清单详情…</LoadingStatus>
        <div aria-busy="true" className="flex h-full min-h-0 min-w-0 flex-col gap-4">
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 p-[var(--spacing-panel-inset-comfortable)]">
            <div className="flex min-w-0 items-center gap-3">
              <Skeleton className="size-4 shrink-0 rounded-full" />
              <Skeleton className="h-6 w-36 max-w-full" />
            </div>
            <Skeleton className="h-4 w-20" />
          </header>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
            <Skeleton className="h-4 w-24" />
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-7 w-16" />
              ))}
            </div>
          </div>
          <section className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">确认项目</h2>
              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-7 w-36 max-w-full" />
                <Skeleton className="h-7 w-20" />
                <Skeleton className="h-7 w-20" />
              </div>
            </div>
            <ChecklistItemGridLoading />
          </section>
        </div>
      </main>
    </Content>
  );
}
