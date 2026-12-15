import Content from "@/components/Content";
import { ChecklistTrashView } from "@/components/Checklist/ChecklistTrashView";
import { Button, buttonVariants } from "@/components/ui/button";
import { StyledLink } from "@/components/ui/styled-link";
import { getChecklistTrash } from "@/db/checklistAction";

export default async function ChecklistTrashPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q: query } = await searchParams;
  const q = typeof query === "string" ? query : "";
  const result = await getChecklistTrash({ q });
  const retryHref = q ? `/checklists/trash?${new URLSearchParams({ q })}` : "/checklists/trash";
  return (
    <Content>
      <main className="mx-auto flex max-w-4xl flex-col gap-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">清单回收站</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              已删除清单保留三十天，项目请在所属清单详情中恢复。
            </p>
          </div>
          <StyledLink href="/checklists">返回</StyledLink>
        </header>
        {result.status === "success" ? (
          <>
            <form action="/checklists/trash" className="flex gap-2">
              <label className="flex-1">
                <span className="sr-only">搜索已删除清单</span>
                <input
                  name="q"
                  defaultValue={q}
                  maxLength={100}
                  placeholder="搜索清单或项目详情"
                  className="min-h-11 w-full rounded-lg bg-background px-3 py-2 text-sm shadow-neu-inset-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                />
              </label>
              <Button type="submit">搜索</Button>
            </form>
            <ChecklistTrashView initial={result.data} query={q} />
          </>
        ) : (
          <div className="flex flex-col gap-[var(--spacing-panel-gap-comfortable)] p-[var(--spacing-panel-inset-comfortable)]">
            <p role="alert" className="text-sm text-destructive">
              {result.message}
            </p>
            {result.status === "unauthenticated" ? (
              <a
                href="/login?returnTo=%2Fchecklists%2Ftrash"
                className={buttonVariants({ variant: "primary", className: "self-start" })}
              >
                前往登录
              </a>
            ) : null}
            {result.status === "temporary_failure" ? (
              <a href={retryHref} className={buttonVariants({ variant: "primary" })}>重试</a>
            ) : null}
            {result.status === "invalid_input" ? (
              <StyledLink href="/checklists/trash">重置搜索</StyledLink>
            ) : null}
          </div>
        )}
      </main>
    </Content>
  );
}
