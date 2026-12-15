import Content from "@/components/Content";
import { NeuPanel } from "@/components/ui/neu-panel";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { ChecklistItemGridLoading } from "@/app/checklists/_components/ChecklistItemGridLoading";

export function ChecklistFormLoading({ edit = false }: { edit?: boolean }) {
  return (
    <Content className="checklist-content checklist-form-content">
      <main className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden p-[var(--spacing-panel-inset-default)]">
        <header className="shrink-0">
          <h1 className="text-2xl font-bold">{edit ? "编辑确认清单" : "新建确认清单"}</h1>
          <Skeleton className="mt-1 hidden h-4 w-3/4 max-w-72 sm:block" />
        </header>
        <LoadingStatus>正在准备清单表单…</LoadingStatus>
        <NeuPanel density="default" className="min-h-0 flex-1" aria-busy="true">
          <div className="flex h-full min-h-0 flex-col gap-2">
            <Skeleton className="h-4 w-16 shrink-0" />
            <Skeleton className="h-11 shrink-0" />
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Skeleton className="h-4 w-16" />
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} className="size-8" />
              ))}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-8 w-40 max-w-full" />
            </div>
            <Skeleton className="h-4 w-24 shrink-0" />
            <Skeleton className="h-20 shrink-0" />
            <Skeleton className="h-7 w-16 shrink-0 self-end" />
            <div className="min-h-0 flex-1 overflow-hidden">
              <Skeleton className="h-4 w-28" />
              {edit ? <ChecklistItemGridLoading /> : <Skeleton className="mt-3 h-10" />}
            </div>
            <div className="flex justify-end gap-2">
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-7 w-12" />
            </div>
          </div>
        </NeuPanel>
      </main>
    </Content>
  );
}
