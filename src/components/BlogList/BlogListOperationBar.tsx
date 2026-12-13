"use client";

import { useLinkStatus } from "next/link";
import Icon from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { NeuSurface } from "@/components/ui/neu-surface";
import { InputField } from "@/components/ui/input-field";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { StyledLink } from "@/components/ui/styled-link";
import { SEARCH_DEBOUNCE_MS, useListSearch } from "@/hooks/use-list-search";
import { cn } from "@/lib/utils";

export function BlogListOperationBar({
  canWrite = false,
  showsResults = false,
}: {
  canWrite?: boolean;
  showsResults?: boolean;
}) {
  const { params, content, setContent, pending, update } = useListSearch({
    delayMs: SEARCH_DEBOUNCE_MS,
  });
  const orderAscending = params.get("orderBy") === "asc";

  return (
    <div className="sticky inset-x-0 top-0 z-100 mb-4 flex flex-col p-0">
      <LoadingStatus>{pending ? "正在更新文章列表" : ""}</LoadingStatus>
      <NeuSurface
        elevation="flat"
        className="flex flex-wrap items-center justify-between p-0"
        aria-busy={pending || undefined}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2 p-0">
          <InputField
            className="min-w-0"
            aria-label="搜索文章正文"
            placeholder="搜索文章正文"
            clearable
            value={content}
            onChange={(event) => setContent(event.target.value)}
            onClear={() => {
              setContent("");
              update({ content: "" });
            }}
          />
          <Button
            materialIcon={
              orderAscending ? "keyboard_double_arrow_down" : "keyboard_double_arrow_up"
            }
            className="p-1!"
            onClick={() => update({ orderBy: orderAscending ? "desc" : "asc", content })}
          >
            <span className="font-medium tracking-wider">
              {orderAscending ? "按时间倒序" : "按时间正序"}
            </span>
          </Button>
          {canWrite ? (
            <>
              <StyledLink href="/blog/new">
                <Icon aria-hidden="true" icon="add_box" />
                <span className="font-medium tracking-wider">新建</span>
              </StyledLink>
              <StyledLink href="/blog/drafts">我的草稿</StyledLink>
            </>
          ) : null}
        </div>
      </NeuSurface>
      {pending ? (
        <div className="absolute inset-x-0 top-full flex h-4 items-center gap-2 text-xs leading-none text-muted-foreground">
          <Skeleton className="h-2 w-8 shrink-0" />
          {showsResults ? <span>以下为上一组条件的结果</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function BlogPaginationHint() {
  const { pending } = useLinkStatus();

  return (
    <>
      <Skeleton
        className={cn(
          "pointer-events-none absolute bottom-0.5 left-1/2 h-1 w-3 -translate-x-1/2",
          !pending && "invisible"
        )}
      />
      <LoadingStatus>{pending ? "正在读取文章列表的目标页" : ""}</LoadingStatus>
    </>
  );
}

export function BlogPaginationLink({ href, children }: { href: string; children: string }) {
  return (
    <StyledLink href={href} aria-label={children} className="relative">
      {children}
      <BlogPaginationHint />
    </StyledLink>
  );
}
