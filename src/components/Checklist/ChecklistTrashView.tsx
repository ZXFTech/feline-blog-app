"use client";

import { useRef, useState } from "react";
import { toast } from "@/components/ProMessage";
import { Button, buttonVariants } from "@/components/ui/button";
import { NeuPanel } from "@/components/ui/neu-panel";
import { getChecklistTrash, restoreChecklist } from "@/db/checklistAction";
import type { ChecklistTrashItem, ChecklistTrashResult } from "@/types/checklist";

export function ChecklistTrashView({
  initial,
  query = "",
}: {
  initial: ChecklistTrashResult;
  query?: string;
}) {
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<{ message: string; restart?: boolean }>();
  const [restoreNotice, setRestoreNotice] = useState("");
  const [restoring, setRestoring] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<{
    id: string;
    message: string;
    refresh?: boolean;
  }>();
  const restorePending = useRef(false);
  const refreshHref = query
    ? `/checklists/trash?${new URLSearchParams({ q: query })}`
    : "/checklists/trash";

  const restore = async (item: ChecklistTrashItem) => {
    if (restorePending.current || loading) return;
    restorePending.current = true;
    setRestoring(item.id);
    setRestoreError(undefined);
    setRestoreNotice("");
    try {
      const result = await restoreChecklist(item.id, item.revision);
      if (result.status !== "success") {
        setRestoreError({
          id: item.id,
          message: result.message,
          refresh: result.status === "conflict" || result.status === "not_found",
        });
        return;
      }
      setItems((current) => current.filter((candidate) => candidate.id !== item.id));
      toast.success("清单已恢复");
    } catch {
      try {
        const authoritative = await getChecklistTrash({ q: query });
        if (authoritative.status === "success") {
          setItems(authoritative.data.items);
          setCursor(authoritative.data.nextCursor);
          setLoadError(undefined);
          setRestoreNotice("恢复结果未知。已重新读取回收站，请核对结果。");
          return;
        }
      } catch {
        // Keep the known list when the result cannot be reconciled.
      }
      setRestoreError({
        id: item.id,
        message: "暂时无法确认恢复结果，请刷新回收站后核对。",
        refresh: true,
      });
    } finally {
      restorePending.current = false;
      setRestoring(null);
    }
  };

  const loadMore = async () => {
    if (!cursor || loading || restorePending.current) return;
    const restart = loadError?.restart;
    setLoading(true);
    setLoadError(undefined);
    try {
      const result = await getChecklistTrash({ q: query, cursor: restart ? undefined : cursor });
      if (result.status !== "success") {
        setLoadError({
          message: result.message,
          restart: restart || result.status === "invalid_input",
        });
        return;
      }
      setItems((current) =>
        restart
          ? result.data.items
          : [...new Map([...current, ...result.data.items].map((item) => [item.id, item])).values()]
      );
      setCursor(result.data.nextCursor);
    } catch {
      setLoadError({ message: "暂时无法读取清单。", restart });
    } finally {
      setLoading(false);
    }
  };
  if (!items.length && !cursor) {
    return (
      <NeuPanel density="comfortable">
        {restoreNotice ? <p role="status">{restoreNotice}</p> : null}
        <h2 className="text-lg font-semibold">{query ? "没有符合条件的清单" : "回收站为空"}</h2>
        {query ? null : (
          <p className="text-sm text-muted-foreground">删除的清单会在这里保留三十天。</p>
        )}
      </NeuPanel>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {restoreNotice ? <p role="status">{restoreNotice}</p> : null}
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.id}>
            <NeuPanel layout="row" density="compact" className="items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-semibold" title={item.name}>
                  {item.name}
                </h2>
                <p className="text-xs text-muted-foreground">
                  可恢复至 {new Date(item.recoverableUntil).toLocaleString()}
                </p>
                {restoreError?.id === item.id ? (
                  <div className="flex flex-col items-start gap-2">
                    <p role="alert" className="text-sm text-destructive">
                      {restoreError.message}
                    </p>
                    {restoreError.refresh ? (
                      <a href={refreshHref} className={buttonVariants({ size: "sm" })}>
                        刷新回收站
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </div>
              <Button
                onClick={() => restore(item)}
                disabled={loading || restoring !== null}
                loading={restoring === item.id}
              >
                {restoring === item.id ? "正在恢复…" : "恢复"}
              </Button>
            </NeuPanel>
          </li>
        ))}
      </ul>
      {cursor ? (
        <div className="flex flex-col gap-2">
          {loadError ? (
            <p role="alert" className="text-sm text-destructive">
              {loadError.message}
            </p>
          ) : null}
          <Button onClick={loadMore} disabled={loading || restoring !== null}>
            {loading
              ? "正在加载…"
              : loadError?.restart
                ? "重新加载"
                : loadError
                  ? "重试加载"
                  : "加载更多"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
