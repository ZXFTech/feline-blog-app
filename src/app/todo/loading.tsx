import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export default function TodoLoading() {
  return (
    <Content className="mx-auto max-w-[700px]">
      <main>
        <h1 className="px-panel-inset-default pt-panel-inset-default text-xl font-semibold">
          待办
        </h1>
        <LoadingStatus>正在读取待办…</LoadingStatus>
        <div aria-busy="true">
          <div
            className="mb-2 flex flex-wrap items-center justify-between gap-2"
            aria-hidden="true"
          >
            <div className="flex min-w-0 max-w-full gap-2">
              <Skeleton className="h-7 w-40 min-w-0" />
              <Skeleton className="h-7 w-24 shrink-0" />
            </div>
            <div className="flex gap-1">
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-7 w-14" />
              <Skeleton className="h-7 w-14" />
            </div>
            <Skeleton className="h-7 w-12" />
          </div>
          <div className="mb-3 flex w-full flex-col gap-4 px-2" aria-hidden="true">
            <Skeleton className="h-6 w-24" />
            {[0, 1].map((index) => (
              <div className="flex items-start gap-2" key={index}>
                <Skeleton className="size-8 shrink-0" />
                <div className="min-w-0 flex-1 space-y-2 p-3">
                  <Skeleton className="h-4 w-4/5" />
                  <Skeleton className="h-3 w-2/5" />
                </div>
                <div className="flex flex-col gap-2 p-1">
                  <Skeleton className="size-7" />
                  <Skeleton className="size-7" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </Content>
  );
}
