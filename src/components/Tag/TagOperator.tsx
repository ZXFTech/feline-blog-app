"use client";

import Icon from "@/components/Icon";
import { NeuSurface } from "@/components/ui/neu-surface";
import { InputField } from "@/components/ui/input-field";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { useListSearch } from "@/hooks/use-list-search";

export default function TagOperator({ showsResults = false }: { showsResults?: boolean }) {
  const { params, content, setContent, pending, update } = useListSearch();
  const orderAscending = params.get("orderBy") === "asc";
  const showBlogs = params.get("show") === "blogs";

  return (
    <div className="sticky top-0 mb-4 flex flex-col p-0">
      <LoadingStatus>{pending ? "正在更新标签统计…" : ""}</LoadingStatus>
      <div
        className="flex flex-wrap items-center justify-between gap-2"
        aria-busy={pending || undefined}
      >
        <InputField
          className="min-w-0"
          aria-label="搜索标签名称"
          placeholder="搜索标签名称"
          prefix={<Icon aria-hidden="true" icon="search" />}
          clearable
          value={content}
          onChange={(event) => setContent(event.target.value)}
          onClear={() => {
            setContent("");
            update({ content: "" });
          }}
        />
        <NeuSurface
          elevation="flat"
          className="flex flex-wrap items-center justify-center gap-1 p-0"
        >
          <Button
            aria-pressed={showBlogs}
            variant={showBlogs ? "primary" : "default"}
            onClick={() => update({ show: "blogs", content })}
          >
            文章标签
          </Button>
          <Button
            aria-pressed={!showBlogs}
            variant={showBlogs ? "default" : "primary"}
            onClick={() => update({ show: "todos", content })}
          >
            待办标签
          </Button>
          <Button onClick={() => update({ orderBy: orderAscending ? "desc" : "asc", content })}>
            {orderAscending ? "按次数降序" : "按次数升序"}
          </Button>
        </NeuSurface>
      </div>
      {pending ? (
        <div className="absolute inset-x-0 top-full flex h-4 items-center gap-2 text-xs leading-none text-muted-foreground">
          <Skeleton className="h-2 w-8 shrink-0" />
          {showsResults ? <span>以下为上一组条件的结果</span> : null}
        </div>
      ) : null}
    </div>
  );
}
