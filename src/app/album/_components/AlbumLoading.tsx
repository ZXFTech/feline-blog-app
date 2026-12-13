import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

export function AlbumDemoSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-36 flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]"
    >
      <Skeleton className="h-5 w-36 max-w-full" />
      <Skeleton className="w-80 max-w-full" />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-28" />
      </div>
    </div>
  );
}

export default function AlbumLoading() {
  return (
    <main
      id="main-content"
      className="album-showcase mx-auto min-h-screen w-full max-w-[96rem] px-4 pb-16 pt-24 sm:px-6"
    >
      <LoadingStatus>正在读取组件展示…</LoadingStatus>
      <div aria-busy="true">
        <header className="mb-6 space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">组件展示</h1>
            <Skeleton className="h-6 w-20" />
          </div>
          <Skeleton className="h-6 w-full max-w-3xl" />
        </header>
        <Skeleton className="mb-5 h-11 rounded-lg lg:hidden" />
        <div className="grid items-start gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <div aria-hidden="true" className="hidden space-y-5 p-1 pr-2 lg:block">
            <Skeleton className="h-11 rounded-lg" />
            {[0, 1].map((group) => (
              <div key={group} className="space-y-2">
                <Skeleton className="h-3 w-14" />
                <Skeleton className="h-11 w-3/4 rounded-lg" />
                <Skeleton className="h-11 w-4/5 rounded-lg" />
                <Skeleton className="h-11 w-2/3 rounded-lg" />
              </div>
            ))}
          </div>
          <div aria-hidden="true" className="min-w-0 space-y-8">
            <div className="space-y-4 p-[var(--spacing-panel-inset-default)]">
              <Skeleton className="h-7 w-48 max-w-full" />
              <Skeleton className="w-80 max-w-full" />
              <div className="grid gap-4 sm:grid-cols-2">
                {[0, 1, 2, 3].map((field) => (
                  <div key={field} className="space-y-2">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="w-3/4" />
                  </div>
                ))}
              </div>
            </div>
            <AlbumDemoSkeleton />
          </div>
        </div>
      </div>
    </main>
  );
}
