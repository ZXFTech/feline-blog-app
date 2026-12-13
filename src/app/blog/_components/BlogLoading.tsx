import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";

const listRows = [1, 2, 3, 4];
const draftRows = [1, 2, 3];
const proseLines = ["w-full", "w-[94%]", "w-[86%]", "w-[72%]"];

export function BlogListLoading() {
  return (
    <Content className="mx-auto max-w-[700px]">
      <main>
        <h1 className="sr-only">文章列表</h1>
        <LoadingStatus>正在读取文章列表…</LoadingStatus>
        <div aria-busy="true">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Skeleton className="h-8 w-44 max-w-full" />
            <Skeleton className="h-8 w-24" />
          </div>
          <ul aria-hidden="true" className="m-3 flex list-none flex-col gap-2 p-0">
            {listRows.map((row) => (
              <li key={row} className="p-[var(--spacing-panel-inset-compact)]">
                <Skeleton className="mb-2 h-6 w-2/3 max-w-72" />
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-14" />
                  <Skeleton className="h-4 w-24" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </Content>
  );
}

export function BlogArticleLoading() {
  return (
    <Content
      className="mx-auto max-w-[700px]"
      rightSideBar={
        <div className="blog-toc-desktop flex flex-col gap-3 p-[var(--spacing-panel-inset-default)]" aria-hidden="true">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      }
    >
      <main>
        <LoadingStatus>正在读取文章…</LoadingStatus>
        <article
          aria-busy="true"
          className="flex min-w-0 flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]"
        >
          <Skeleton className="h-10 w-3/4" />
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="blog-toc-compact h-7 w-28" />
          <div className="flex flex-col gap-[var(--spacing-panel-gap-compact)]">
            {proseLines.map((width) => (
              <Skeleton key={width} className={`h-4 ${width}`} />
            ))}
          </div>
        </article>
      </main>
    </Content>
  );
}

export function BlogDraftsLoading() {
  return (
    <Content>
      <section className="flex min-w-0 flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
        <h1 className="text-xl font-semibold">我的草稿</h1>
        <LoadingStatus>正在读取草稿…</LoadingStatus>
        <div aria-busy="true" className="flex flex-col gap-[var(--spacing-panel-gap-default)]">
          <Skeleton className="h-4 w-3/4 max-w-64" />
          <div className="flex flex-wrap gap-[var(--spacing-panel-gap-default)]">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-24" />
          </div>
          <Skeleton className="h-4 w-28" />
          <ul aria-hidden="true" className="flex list-none flex-col gap-[var(--spacing-panel-gap-default)] p-0">
            {draftRows.map((row) => (
              <li
                key={row}
                className="flex flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]"
              >
                <Skeleton className="h-5 w-2/3 max-w-56" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-36" />
                <div className="flex flex-wrap gap-[var(--spacing-panel-gap-default)]">
                  <Skeleton className="h-7 w-20" />
                  <Skeleton className="h-7 w-20" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Content>
  );
}

export function BlogEditorLoading({ title }: { title: string }) {
  return (
    <Content>
      <main>
        <h1 className="sr-only">{title}</h1>
        <LoadingStatus>正在准备文章编辑器…</LoadingStatus>
        <div
          aria-busy="true"
          className="blog-editor-frame flex min-w-0 flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-[var(--spacing-panel-gap-default)]">
            <Skeleton className="h-7 w-20" />
            <div className="flex flex-wrap gap-[var(--spacing-panel-gap-default)]">
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-7 w-12" />
              <Skeleton className="h-7 w-12" />
            </div>
          </div>
          <Skeleton className="h-8 w-full shrink-0" />
          <Skeleton className="h-7 w-44 max-w-full shrink-0" />
          <Skeleton className="h-4 w-48 max-w-full shrink-0" />
          <div className="blog-editor-panes min-w-0 p-0">
            <div className="blog-editor-input min-h-0 min-w-0 p-[var(--spacing-panel-inset-default)]">
              <Skeleton className="h-full min-h-36 w-full" />
            </div>
          </div>
        </div>
      </main>
    </Content>
  );
}
