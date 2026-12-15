import { BlogDraftsTable } from "@/components/BlogList/BlogDraftsTable";
import Content from "@/components/Content";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { TableCell, TableRow } from "@/components/ui/table";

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
        <div
          className="blog-toc-desktop flex flex-col gap-3 p-[var(--spacing-panel-inset-default)]"
          aria-hidden="true"
        >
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
      <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-panel-gap-default p-panel-inset-default">
        <header className="flex flex-wrap items-center justify-between gap-panel-gap-default">
          <h1 className="text-xl font-semibold">我的草稿</h1>
          <div className="flex flex-wrap gap-panel-gap-default">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-7 w-24" />
          </div>
        </header>
        <LoadingStatus>正在读取草稿…</LoadingStatus>
        <Skeleton className="h-4 w-28" />
        <BlogDraftsTable busy>
          {draftRows.map((row) => (
            <TableRow key={row} aria-hidden="true">
              <TableCell>
                <Skeleton className="h-5 w-2/3 max-w-56" />
                <Skeleton className="mt-1 h-4 w-28 max-w-full" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-24 max-w-full" />
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap justify-end gap-panel-gap-compact">
                  <Skeleton className="h-7 w-16 max-w-full" />
                  <Skeleton className="h-7 w-16 max-w-full" />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </BlogDraftsTable>
      </main>
    </Content>
  );
}

export function BlogEditorLoading({ title }: { title: string }) {
  return (
    <Content>
      <main>
        <LoadingStatus>正在准备文章编辑器…</LoadingStatus>
        <div
          aria-busy="true"
          className="blog-editor-frame flex min-w-0 flex-col p-panel-inset-default"
        >
          <div className="-mx-panel-inset-default -mt-panel-inset-default flex min-h-0 min-w-0 flex-1 flex-col gap-panel-gap-default overflow-auto p-panel-inset-default">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-panel-gap-default p-0">
              <h1 className="text-xl font-semibold">{title}</h1>
              <div className="flex flex-wrap gap-panel-gap-default p-0">
                <Skeleton className="h-7 w-12" />
                <Skeleton className="h-7 w-12" />
              </div>
            </header>
            <div className="flex shrink-0 flex-col gap-panel-gap-compact p-0">
              <span className="text-sm font-medium">文章标题</span>
              <Skeleton className="h-8 w-full" />
            </div>
            <div className="flex shrink-0 flex-col gap-panel-gap-compact p-0">
              <span className="text-sm font-medium">文章标签</span>
              <Skeleton className="h-7 w-7" />
            </div>
            <div className="blog-editor-panes min-w-0 p-0">
              <div className="blog-editor-input flex min-h-0 min-w-0 flex-col gap-panel-gap-compact p-panel-inset-default">
                <span className="text-sm font-medium">Markdown 正文</span>
                <Skeleton className="w-full flex-1" />
              </div>
            </div>
          </div>
          <footer className="flex min-w-0 shrink-0 flex-col p-0">
            <div className="flex h-10 min-w-0 items-center p-0">
              <Skeleton className="h-4 w-48 max-w-full" />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-panel-gap-default p-0">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-7 w-12" />
            </div>
          </footer>
        </div>
      </main>
    </Content>
  );
}
