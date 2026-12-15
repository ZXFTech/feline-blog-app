"use client";

import { useId, useRef } from "react";
import {
  ClearListFiltersButton,
  ListFilterBar,
  ListFilterSearch,
} from "@/components/ui/forai/list-filter-bar";
import { LoadingStatus } from "@/components/ui/skeleton";
import { SEARCH_DEBOUNCE_MS, useListSearch } from "@/hooks/use-list-search";
import { normalizeBlogManagementSearch } from "@/lib/blog/management-paths";

export function BlogManagementSearchForm({
  value,
  onChange,
  onQuery,
  onClear,
  pending = false,
  showsResults = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onQuery: () => void;
  onClear: () => void;
  pending?: boolean;
  showsResults?: boolean;
}) {
  const searchId = useId();
  const searchInput = useRef<HTMLInputElement>(null);

  function clearSearch() {
    onClear();
    searchInput.current?.focus();
  }

  return (
    <div className="flex flex-col gap-panel-gap-compact">
      <ListFilterBar
        name="文章筛选栏"
        search={
          <ListFilterSearch
            id={searchId}
            label="标题"
            name="文章筛选"
            placeholder="输入文章标题"
            value={value}
            inputRef={searchInput}
            onChange={onChange}
            onSubmit={onQuery}
          />
        }
        actions={
          <ClearListFiltersButton label="清空输入" onClear={clearSearch} disabled={!value} />
        }
      />
      {pending && showsResults ? (
        <p role="status" className="text-xs text-muted-foreground">
          以下为上一组条件的结果。
        </p>
      ) : (
        <LoadingStatus>{pending ? "正在查询文章" : ""}</LoadingStatus>
      )}
    </div>
  );
}

export function BlogManagementSearch({ showsResults }: { showsResults?: boolean }) {
  const search = useListSearch({
    searchKey: "q",
    delayMs: SEARCH_DEBOUNCE_MS,
    normalize: normalizeBlogManagementSearch,
    resetPageOnSearch: true,
  });

  return (
    <BlogManagementSearchForm
      value={search.content}
      onChange={search.setContent}
      onQuery={() => search.update({ q: normalizeBlogManagementSearch(search.content), page: "" })}
      onClear={() => {
        search.setContent("");
        search.update({ q: "", page: "" });
      }}
      pending={search.pending}
      showsResults={showsResults}
    />
  );
}
