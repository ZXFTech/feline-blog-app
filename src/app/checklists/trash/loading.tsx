import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { ChecklistTrashRowsLoading } from "@/components/Checklist/ChecklistTrashRowsLoading";

export default function ChecklistTrashLoading() {
  return (
    <Content>
      <main className="mx-auto flex max-w-4xl flex-col gap-4">
        <LoadingStatus>正在读取清单回收站…</LoadingStatus>
        <div aria-busy="true" className="flex flex-col gap-4">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-bold">清单回收站</h1>
              <Skeleton className="mt-1 h-4 w-52 max-w-full" />
            </div>
            <Skeleton className="h-7 w-12" />
          </header>
          <div className="flex gap-2">
            <Skeleton className="h-11 min-w-0 flex-1" />
            <Skeleton className="h-7 w-12" />
          </div>
          <ChecklistTrashRowsLoading />
        </div>
      </main>
    </Content>
  );
}
