import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { BlogManagementPagination } from "@/components/BlogList/BlogManagementPagination";
import { BlogManagementSearch } from "@/components/BlogList/BlogManagementSearch";
import { StyledLink } from "@/components/ui/styled-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { getMyBlogList } from "@/db/blogAction";
import { BLOG_DRAFTS_PATH, BLOG_NEW_PATH, blogEditPath } from "@/lib/blog/management-paths";

export { BlogManagementSearch };

type ManagementPage = Extract<
  Awaited<ReturnType<typeof getMyBlogList>>,
  { status: "success" }
>["data"];

const dateFormatter = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium" });

export function BlogManagementFrame({
  actions,
  children,
}: {
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-4xl min-w-0 flex-col gap-panel-gap-default p-panel-inset-default">
      <header className="flex flex-wrap items-center justify-between gap-panel-gap-default">
        <h1 className="text-xl font-semibold">博客管理</h1>
        {actions ? <div className="flex flex-wrap gap-panel-gap-default">{actions}</div> : null}
      </header>
      {children}
    </main>
  );
}

export function BlogManagementTable({
  children,
  state,
  loading,
}: {
  children?: ReactNode;
  state?: ReactNode;
  loading?: boolean;
}) {
  return (
    <Table
      framed
      bodyState={state}
      viewportLabel="已发布文章表格滚动区域"
      viewportClassName="max-h-[max(20rem,calc(100dvh-18rem))] overflow-y-auto"
      aria-label="已发布文章"
      aria-busy={loading || undefined}
      className="w-full min-w-[15rem] table-fixed border-separate border-spacing-0 [&>thead>tr>*]:border-b [&>tbody>tr:not(:last-child)>*]:border-b"
    >
      <colgroup>
        <col />
        <col className="w-24 sm:w-32" />
        <col className="w-16 sm:w-20" />
      </colgroup>
      <TableHeader className="sticky top-0 z-10 bg-background">
        <TableRow>
          <TableHead scope="col">文章标题</TableHead>
          <TableHead scope="col">更新时间</TableHead>
          <TableHead scope="col" className="text-end">
            操作
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  );
}

export function BlogManagementList({
  data,
  search = "",
  searchControl,
  onNavigate,
}: {
  data: ManagementPage;
  search?: string;
  searchControl?: ReactNode;
  onNavigate?: (href: string) => void;
}) {
  const { rows, page, pageSize, total } = data;
  const pageCount = Math.ceil(total / pageSize);
  const link = (href: string) =>
    onNavigate
      ? {
          href: "#",
          prefetch: false as const,
          onClick: (event: MouseEvent<HTMLAnchorElement>) => {
            event.preventDefault();
            onNavigate(href);
          },
        }
      : { href };

  return (
    <BlogManagementFrame
      actions={
        <>
          <StyledLink variant="primary" {...link(BLOG_NEW_PATH)}>
            新建文章
          </StyledLink>
          <StyledLink {...link(BLOG_DRAFTS_PATH)}>我的草稿</StyledLink>
        </>
      }
    >
      {searchControl ??
        (!onNavigate ? <BlogManagementSearch showsResults={rows.length > 0} /> : null)}
      {rows.length ? (
        <p className="text-sm text-muted-foreground">
          {search ? `有 ${total} 篇已发布文章匹配` : `共 ${total} 篇已发布文章`}
        </p>
      ) : null}
      <BlogManagementTable
        state={
          rows.length ? null : (
            <p role="status" className="p-panel-inset-default text-sm text-muted-foreground">
              {search ? "没有符合标题筛选的文章。" : "暂无已发布文章。"}
            </p>
          )
        }
      >
        {rows.map(({ id, title, updatedAt }) => {
          const label = title || "无标题";
          return (
            <TableRow key={id}>
              <TableCell>
                <Link
                  {...link(`/blog/${id}`)}
                  className="rounded-sm font-semibold text-foreground underline-offset-4 wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {label}
                </Link>
              </TableCell>
              <TableCell className="text-muted-foreground">
                <time dateTime={updatedAt.toISOString()}>{dateFormatter.format(updatedAt)}</time>
              </TableCell>
              <TableCell className="text-end">
                <StyledLink {...link(blogEditPath(id))} aria-label={`编辑 ${label}`}>
                  编辑
                </StyledLink>
              </TableCell>
            </TableRow>
          );
        })}
      </BlogManagementTable>
      {pageCount > 1 ? (
        <BlogManagementPagination
          page={page}
          pageCount={pageCount}
          search={search}
          onNavigate={onNavigate}
        />
      ) : null}
    </BlogManagementFrame>
  );
}
