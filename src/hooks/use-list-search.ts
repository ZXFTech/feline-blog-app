"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

export function useListSearch() {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const currentContent = params.get("content") ?? "";
  const [typedContent, setContent] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const requestedQuery = useRef<string | null>(null);
  const content = typedContent ?? currentContent;

  if (typedContent === currentContent && !pending) setContent(null);

  const update = useCallback(
    (changes: Record<string, string>) => {
      const previous = requestedQuery.current ?? params.toString();
      const next = new URLSearchParams(previous);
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
    [params, pathname, router]
  );

  useEffect(() => {
    if (typedContent === null) return;
    const timer = window.setTimeout(() => update({ content: typedContent }), 500);
    return () => window.clearTimeout(timer);
  }, [typedContent, update]);

  useEffect(() => {
    if (!pending) requestedQuery.current = null;
  }, [pending, params]);

  useEffect(() => {
    const restoreSearch = () => {
      requestedQuery.current = null;
      setContent(null);
    };
    window.addEventListener("popstate", restoreSearch);
    return () => window.removeEventListener("popstate", restoreSearch);
  }, []);

  return { params, content, setContent, pending, update };
}
