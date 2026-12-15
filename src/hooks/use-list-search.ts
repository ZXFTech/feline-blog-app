"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

export const SEARCH_DEBOUNCE_MS = 600;

interface SearchOptions {
  searchKey?: string;
  delayMs?: number;
  normalize?: (value: string) => string;
  resetPageOnSearch?: boolean;
}

export function useListSearch({
  searchKey = "content",
  delayMs = 500,
  normalize,
  resetPageOnSearch = false,
}: SearchOptions = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const currentContent = params.get(searchKey) ?? "";
  const [typedContent, setTypedContent] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const requestedQuery = useRef<string | null>(null);
  const searchTimer = useRef<number | undefined>(undefined);
  const submittedSearch = useRef<string | null>(null);
  const content = typedContent ?? currentContent;

  if (typedContent === currentContent && !pending) setTypedContent(null);

  const setContent = useCallback((value: string) => {
    submittedSearch.current = null;
    setTypedContent(value);
  }, []);

  const update = useCallback(
    (changes: Record<string, string>) => {
      const search = changes[searchKey];
      if (search !== undefined) {
        window.clearTimeout(searchTimer.current);
        submittedSearch.current = search;
      }
      const previous = requestedQuery.current ?? params.toString();
      const next = new URLSearchParams(previous);
      if (resetPageOnSearch && search !== undefined && search !== (next.get(searchKey) ?? "")) {
        next.delete("page");
      }
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const query = next.toString();
      if (query === previous) return;
      requestedQuery.current = query;
      startTransition(() =>
        router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false })
      );
    },
    [params, pathname, resetPageOnSearch, router, searchKey]
  );

  useEffect(() => {
    if (typedContent === null) return;
    const value = normalize ? normalize(typedContent) : typedContent;
    if (submittedSearch.current === value) return;
    const timer = window.setTimeout(() => {
      update({ [searchKey]: value });
    }, delayMs);
    searchTimer.current = timer;
    return () => window.clearTimeout(timer);
  }, [delayMs, normalize, searchKey, typedContent, update]);

  useEffect(() => {
    if (!pending) requestedQuery.current = null;
  }, [pending, params]);

  useEffect(() => {
    const restoreSearch = () => {
      requestedQuery.current = null;
      submittedSearch.current = null;
      window.clearTimeout(searchTimer.current);
      setTypedContent(null);
    };
    window.addEventListener("popstate", restoreSearch);
    return () => window.removeEventListener("popstate", restoreSearch);
  }, []);

  return { params, content, setContent, pending, update };
}
