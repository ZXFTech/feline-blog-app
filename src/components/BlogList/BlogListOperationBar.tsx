"use client";

import Icon from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { NeuSurface } from "@/components/ui/neu-surface";
import { InputField } from "@/components/ui/input-field";
import { StyledLink } from "@/components/ui/styled-link";
import { useListSearch } from "@/hooks/use-list-search";

export function BlogListOperationBar({ canWrite = false }: { canWrite?: boolean }) {
  const { params, content, setContent, pending, update } = useListSearch();
  const orderAscending = params.get("orderBy") === "asc";

  return (
    <div className="sticky inset-x-0 top-0 z-100 mb-4 flex flex-col gap-4 p-0" aria-busy={pending}>
      <NeuSurface elevation="flat" className="flex flex-wrap items-center justify-between p-0">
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
    </div>
  );
}
