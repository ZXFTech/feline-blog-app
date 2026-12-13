"use client";

import { useEffect, useState } from "react";
import Icon from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import { StyledLink } from "@/components/ui/styled-link";
import { getAdjacentBlogs } from "@/db/blogAction";

export default function AdjacentBlogs({ id }: { id: number }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{
    id: number;
    attempt: number;
    result: Awaited<ReturnType<typeof getAdjacentBlogs>> | null;
  }>();
  const current = loaded?.id === id && loaded.attempt === attempt ? loaded.result : undefined;

  useEffect(() => {
    let live = true;
    getAdjacentBlogs(id).then(
      (result) => {
        if (live) setLoaded({ id, attempt, result });
      },
      () => {
        if (live) setLoaded({ id, attempt, result: null });
      }
    );
    return () => {
      live = false;
    };
  }, [id, attempt]);

  const retrying = current === undefined && loaded?.id === id && loaded.attempt !== attempt;

  if (current?.status !== "success") {
    return (
      <div className="mt-2 flex flex-wrap items-center gap-2 p-0">
        <LoadingStatus>{current === undefined ? "正在读取相邻文章" : ""}</LoadingStatus>
        {current === undefined && !retrying ? (
          <div aria-busy="true" className="flex min-w-0 flex-1 flex-wrap justify-between gap-2">
            <Skeleton className="h-9 w-28 max-w-full" />
            <Skeleton className="h-9 w-28 max-w-full" />
          </div>
        ) : (
          <>
            {retrying ? null : <p role="alert">暂时无法读取相邻文章。</p>}
            <Button
              focusableWhenDisabled
              loading={retrying}
              onClick={() => setAttempt((previous) => previous + 1)}
            >
              重新读取相邻文章
            </Button>
          </>
        )}
      </div>
    );
  }

  const { prev: older, next: newer } = current.data;
  return (
    <nav
      aria-label="相邻文章"
      className="mt-2 flex min-w-0 flex-wrap items-center justify-between gap-2 p-0"
    >
      {older ? (
        <StyledLink
          href={`/blog/${older.id}`}
          aria-label={`较早文章：${older.title}`}
          className="h-auto min-w-0 max-w-full whitespace-normal text-left [overflow-wrap:anywhere]"
        >
          <Icon icon="chevron_left" aria-hidden="true" />
          <span className="min-w-0">{older.title}</span>
        </StyledLink>
      ) : (
        <span>没有更早的文章</span>
      )}
      {newer ? (
        <StyledLink
          href={`/blog/${newer.id}`}
          aria-label={`较新文章：${newer.title}`}
          className="h-auto min-w-0 max-w-full whitespace-normal text-left [overflow-wrap:anywhere]"
        >
          <span className="min-w-0">{newer.title}</span>
          <Icon icon="chevron_right" aria-hidden="true" />
        </StyledLink>
      ) : (
        <span>没有更晚的文章</span>
      )}
    </nav>
  );
}
