"use client";

import { createContext, useContext, type ReactNode } from "react";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { useListSearch } from "@/hooks/use-list-search";

const ChecklistListSearchContext = createContext<ReturnType<typeof useListSearch> | null>(null);

export const normalizeChecklistSearch = (value: string) => value.trim().normalize("NFC");

export function ChecklistListSearchProvider({ children }: { children: ReactNode }) {
  const search = useListSearch({
    searchKey: "q",
    delayMs: 300,
    normalize: normalizeChecklistSearch,
  });
  return (
    <ChecklistListSearchContext.Provider value={search}>
      {children}
    </ChecklistListSearchContext.Provider>
  );
}

export function useChecklistListSearch() {
  const search = useContext(ChecklistListSearchContext);
  if (!search) throw new Error("Checklist list search requires its provider");
  return search;
}

export function ChecklistListResults({
  children,
  hasResults,
}: {
  children: ReactNode;
  hasResults: boolean;
}) {
  const { pending } = useChecklistListSearch();

  return (
    <>
      <LoadingStatus>{pending ? "正在更新清单列表…" : ""}</LoadingStatus>
      <div aria-busy={pending || undefined} className="relative flex min-h-0 flex-1 flex-col">
        {pending ? (
          <>
            <Skeleton className="pointer-events-none absolute -top-1 left-0 h-1 w-12" />
            {hasResults ? (
              <p className="text-sm text-muted-foreground">以下为上一组条件的结果。</p>
            ) : null}
          </>
        ) : null}
        {!pending || hasResults ? children : null}
      </div>
    </>
  );
}
