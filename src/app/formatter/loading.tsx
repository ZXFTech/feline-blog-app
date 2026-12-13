import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export default function FormatterLoading() {
  return (
    <Content>
      <main className="p-panel-inset-default">
        <div className="flex min-w-0 flex-col gap-panel-gap-default p-panel-inset-default">
          <h1 className="text-xl font-semibold">提示词格式化</h1>
          <LoadingStatus>正在打开提示词格式化…</LoadingStatus>
          <div aria-busy="true" className="flex min-w-0 flex-col gap-3">
            <div className="space-y-1">
              <Skeleton className="w-32" />
              <Skeleton className="h-48" />
            </div>
            <div className="space-y-1">
              <Skeleton className="w-16" />
              <Skeleton className="h-9" />
            </div>
            <div className="flex flex-wrap gap-3">
              <Skeleton className="h-7 w-14" />
              <Skeleton className="h-7 w-14" />
            </div>
            <Skeleton className="w-28" />
          </div>
        </div>
      </main>
    </Content>
  );
}
