import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export default function LoadingTags() {
  return (
    <Content className="mx-auto max-w-[700px]">
      <main>
        <h1 className="sr-only">标签统计</h1>
        <LoadingStatus>正在读取标签统计…</LoadingStatus>
        <div aria-busy="true">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-7 w-40 max-w-full" />
            <div className="flex flex-wrap gap-1">
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-7 w-24" />
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-1 p-[var(--spacing-panel-inset-comfortable)]">
            {["w-4/5", "w-3/5", "w-2/5", "w-1/4"].map((width) => (
              <div key={width} className="space-y-1">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-24" />
                  <Skeleton className="h-3 w-5" />
                </div>
                <div className="rounded-full bg-foreground/5">
                  <Skeleton className={`h-2.5 rounded-full ${width}`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </Content>
  );
}
