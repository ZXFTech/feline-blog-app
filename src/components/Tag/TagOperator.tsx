"use client";

import Icon from "@/components/Icon";
import { NeuSurface } from "@/components/ui/neu-surface";
import { InputField } from "@/components/ui/input-field";
import { Button } from "@/components/ui/button";
import { useListSearch } from "@/hooks/use-list-search";

export default function TagOperator() {
  const { params, content, setContent, pending, update } = useListSearch();
  const orderAscending = params.get("orderBy") === "asc";
  const showBlogs = params.get("show") === "blogs";

  return (
    <div
      className="sticky top-0 mb-2 flex flex-wrap items-center justify-between gap-2 p-0"
      aria-busy={pending}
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
      <NeuSurface elevation="flat" className="flex flex-wrap items-center justify-center gap-1 p-0">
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
  );
}
