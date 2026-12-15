"use client";
import { type MouseEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BlogDraftsTable } from "@/components/BlogList/BlogDraftsTable";
import { Button, buttonVariants } from "@/components/ui/button";
import { DataTablePagination } from "@/components/ui/forai/data-table-pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { StyledLink } from "@/components/ui/styled-link";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  BLOG_DRAFTS_PATH,
  BLOG_MANAGEMENT_PATH,
  BLOG_NEW_PATH,
  blogAdminLoginPath,
  blogEditPath,
  blogNewDraftPath,
  saasReturnTo,
} from "@/lib/blog/management-paths";
import type { DraftListPage, DraftListRow } from "@/types/blog-draft";

export type DraftListPending =
  | { kind: "page" | "retry" | "refresh"; page: number }
  | { kind: "delete"; draftId: string };
export type DraftAccessFailure = "unauthenticated" | "forbidden";

interface Props {
  data: DraftListPage | null;
  pending?: DraftListPending | null;
  failure?: string;
  accessFailure?: DraftAccessFailure | null;
  retryPage?: number;
  onPage: (page: number, kind?: "retry") => void;
  onDelete: (row: DraftListRow) => Promise<boolean>;
  onNavigate?: (href: string) => void;
}
function SavedTime({ iso }: { iso: string }) {
  const hydrated = useSyncExternalStore(
    subscribeTime,
    () => true,
    () => false
  );
  const formatted = hydrated ? new Date(iso).toLocaleString() : iso;
  return <time dateTime={iso}>{formatted}</time>;
}
const subscribeTime = () => () => {};
export function BlogDraftsView({
  data,
  pending,
  failure,
  accessFailure,
  retryPage,
  onPage,
  onDelete,
  onNavigate,
}: Props) {
  const [target, setTarget] = useState<DraftListRow | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const retryHadFocus = useRef(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const removing = useRef(false);
  const busy = Boolean(pending);
  const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;
  const summary = data?.total ? `共 ${data.total} 份待发布草稿，第 ${data.page} 页` : "";
  const empty = !busy && !failure && data?.total === 0;
  const showingPreviousPage = Boolean(
    data?.rows.length &&
    ((pending && pending.kind !== "delete" && pending.page !== data.page) ||
      (!pending && failure && retryPage !== undefined && retryPage !== data.page))
  );
  const link = (href: string) =>
    onNavigate
      ? (event: MouseEvent<HTMLAnchorElement>) => {
          event.preventDefault();
          onNavigate(href);
        }
      : undefined;
  const prefetch = onNavigate ? false : undefined;
  useEffect(() => {
    if (busy) return;
    const recoveredRetry = retryHadFocus.current && !failure;
    retryHadFocus.current = false;
    if ((accessFailure || recoveredRetry) && document.activeElement === document.body) {
      heading.current?.focus({ preventScroll: true });
    }
  }, [accessFailure, busy, failure]);

  const sectionClassName =
    "mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-panel-gap-default p-panel-inset-default [overflow-wrap:anywhere]";
  const title = (
    <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold">
      我的草稿
    </h1>
  );
  if (accessFailure) {
    const query = retryPage && retryPage > 1 ? `page=${retryPage}` : null;
    const loginHref = blogAdminLoginPath(saasReturnTo(BLOG_DRAFTS_PATH, query));
    return (
      <section className={sectionClassName}>
        {title}
        <p role="alert">
          {accessFailure === "unauthenticated"
            ? "请重新登录后查看草稿。"
            : "当前账号无法查看草稿。"}
        </p>
        <div className="flex flex-wrap gap-[var(--spacing-panel-gap-default)] p-0">
          {accessFailure === "unauthenticated" ? (
            <a
              href={loginHref}
              onClick={link(loginHref)}
              className={buttonVariants({ variant: "primary" })}
            >
              前往登录
            </a>
          ) : (
            <StyledLink href="/profile" onClick={link("/profile")}>
              查看账号
            </StyledLink>
          )}
          <StyledLink href="/blog" onClick={link("/blog")} prefetch={prefetch}>
            返回公开文章列表
          </StyledLink>
        </div>
      </section>
    );
  }

  return (
    <section className={sectionClassName}>
      <header className="flex flex-wrap items-center justify-between gap-panel-gap-default">
        {title}
        <div className="flex flex-wrap gap-panel-gap-default">
          <StyledLink
            href={BLOG_NEW_PATH}
            onClick={link(BLOG_NEW_PATH)}
            variant="primary"
            prefetch={prefetch}
          >
            新建文章
          </StyledLink>
          <StyledLink
            href={BLOG_MANAGEMENT_PATH}
            onClick={link(BLOG_MANAGEMENT_PATH)}
            prefetch={prefetch}
          >
            返回博客管理
          </StyledLink>
        </div>
      </header>
      {!empty ? (
        <p
          role="status"
          aria-atomic="true"
          className={busy || !summary ? "sr-only" : "text-sm text-muted-foreground"}
        >
          {busy ? (pending?.kind === "delete" ? "正在删除草稿…" : "正在读取草稿…") : summary}
        </p>
      ) : null}
      {busy && summary ? <p className="text-sm text-muted-foreground">{summary}</p> : null}
      {showingPreviousPage ? <p className="text-sm text-muted-foreground">以下为原页草稿</p> : null}
      {pending?.kind === "refresh" ? <Skeleton className="h-2 w-10" /> : null}
      <BlogDraftsTable
        busy={busy}
        state={
          failure ? (
            <div className="flex flex-col gap-panel-gap-default p-panel-inset-default">
              <p role="alert">{failure}</p>
              <Button
                className="self-start"
                disabled={busy}
                loading={pending?.kind === "retry"}
                focusableWhenDisabled
                onClick={(event) => {
                  retryHadFocus.current = document.activeElement === event.currentTarget;
                  onPage(retryPage ?? data?.page ?? 1, "retry");
                }}
                onBlur={(event) => {
                  if (event.relatedTarget && event.relatedTarget !== document.body) {
                    retryHadFocus.current = false;
                  }
                }}
              >
                重新读取草稿
              </Button>
            </div>
          ) : empty ? (
            <p role="status" className="p-panel-inset-default text-sm text-muted-foreground">
              还没有待发布的草稿
            </p>
          ) : undefined
        }
      >
        {data?.rows.map((row) => {
          const rowTitle = row.title || "无标题";
          const editPath =
            row.blogId === null ? blogNewDraftPath(row.id) : blogEditPath(row.blogId);
          return (
            <TableRow key={row.id} data-draft-id={row.id}>
              <TableCell>
                <h2 className="font-semibold">{rowTitle}</h2>
                <p className="text-muted-foreground">
                  {row.blogId === null ? "新文章草稿" : "已发布文章的修改"}
                </p>
              </TableCell>
              <TableCell className="text-muted-foreground">
                <SavedTime iso={row.savedAt} />
              </TableCell>
              <TableCell className="text-end">
                <div className="flex flex-wrap justify-end gap-panel-gap-compact">
                  <a
                    href={editPath}
                    onClick={link(editPath)}
                    className={buttonVariants()}
                    aria-label={`继续编辑：${rowTitle}`}
                  >
                    继续编辑
                  </a>
                  <Button
                    disabled={busy || showingPreviousPage}
                    loading={pending?.kind === "delete" && pending.draftId === row.id}
                    focusableWhenDisabled
                    aria-label={`删除草稿：${rowTitle}`}
                    onClick={(event) => {
                      trigger.current = event.currentTarget;
                      setTarget(row);
                    }}
                  >
                    删除草稿
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </BlogDraftsTable>
      {data && pageCount > 1 ? (
        <div data-forai-list-controls="" aria-busy={pending?.kind === "page" || undefined}>
          <DataTablePagination
            pageIndex={data.page - 1}
            pageCount={pageCount}
            label="草稿分页"
            disabled={busy}
            onPageChange={(index) => {
              const page = index + 1;
              if (!busy && page !== data.page && page >= 1 && page <= pageCount) onPage(page);
            }}
          />
        </div>
      ) : null}
      <AlertDialog
        open={target !== null}
        onOpenChange={(open) => {
          if (!open) setTarget(null);
        }}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const focused = document.activeElement;
            if (
              focused === document.body ||
              focused?.closest('[data-slot="alert-dialog-content"]')
            ) {
              const opener = trigger.current;
              (opener?.isConnected ? opener : heading.current)?.focus({ preventScroll: true });
            }
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>删除这份草稿？</AlertDialogTitle>
            <AlertDialogDescription className="[overflow-wrap:anywhere]">
              草稿「{target?.title || "无标题"}」的内容将被清除。已发布文章会继续保留。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={() => {
                if (!target || removing.current) return;
                removing.current = true;
                const row = target;
                const next = trigger.current
                  ?.closest("tr")
                  ?.nextElementSibling?.querySelector<HTMLElement>("a");
                setTarget(null);
                void onDelete(row)
                  .then((success) => {
                    if (!success) return;
                    requestAnimationFrame(() => {
                      if (
                        document.activeElement !== trigger.current &&
                        document.activeElement !== document.body
                      )
                        return;
                      (next?.isConnected ? next : heading.current)?.focus({ preventScroll: true });
                    });
                  })
                  .finally(() => {
                    removing.current = false;
                  });
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
