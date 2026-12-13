"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChecklistTrashRowsLoading } from "@/components/Checklist/ChecklistTrashRowsLoading";
import { toast } from "@/components/ProMessage";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LoadingStatus } from "@/components/ui/skeleton";
import { NeuPanel } from "@/components/ui/neu-panel";
import { getChecklistItemTrash, restoreChecklistItem } from "@/db/checklistAction";
import type { ChecklistItemTrashItem } from "@/types/checklist";

interface ChecklistItemTrashDialogProps {
  checklistId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRestored: () => void;
}

export function ChecklistItemTrashDialog({
  checklistId,
  open,
  onOpenChange,
  onRestored,
}: ChecklistItemTrashDialogProps) {
  const [items, setItems] = useState<ChecklistItemTrashItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState<"initial" | "more" | null>("initial");
  const [error, setError] = useState("");
  const generation = useRef(0);
  const restorePending = useRef(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  const load = useCallback(async () => {
    const request = ++generation.current;
    setLoading("initial");
    setError("");
    setItems([]);
    setCursor(null);
    try {
      const result = await getChecklistItemTrash(checklistId);
      if (generation.current !== request) return;
      if (result.status === "success") {
        setItems(result.data.items);
        setCursor(result.data.nextCursor);
      } else setError(result.message);
    } catch {
      if (generation.current === request) setError("暂时无法读取已删除项目。");
    } finally {
      if (generation.current === request) setLoading(null);
    }
  }, [checklistId]);

  const loadMore = async () => {
    if (!cursor || loading || restorePending.current) return;
    const request = ++generation.current;
    setLoading("more");
    setError("");
    try {
      const result = await getChecklistItemTrash(checklistId, { cursor });
      if (generation.current !== request) return;
      if (result.status === "success") {
        setItems((current) => [
          ...new Map([...current, ...result.data.items].map((item) => [item.id, item])).values(),
        ]);
        setCursor(result.data.nextCursor);
      } else setError(result.message);
    } catch {
      if (generation.current === request) setError("暂时无法读取已删除项目。");
    } finally {
      if (generation.current === request) setLoading(null);
    }
  };

  useEffect(() => {
    if (!open) {
      setLoading("initial");
      return;
    }
    void load();
    return () => {
      generation.current += 1;
    };
  }, [open, load]);

  const restore = async (item: ChecklistItemTrashItem) => {
    if (loading || restorePending.current) return;
    restorePending.current = true;
    setRestoring(item.id);
    try {
      const result = await restoreChecklistItem({
        checklistId,
        itemId: item.id,
        itemRevision: item.revision,
        parentRevision: item.parentRevision,
      });
      if (result.status !== "success") {
        toast.error(result.message);
        return;
      }
      setItems((current) =>
        current
          .filter((candidate) => candidate.id !== item.id)
          .map((candidate) => ({ ...candidate, parentRevision: result.data.parentRevision }))
      );
      toast.success("清单项目已恢复");
      onRestored();
    } catch {
      await load();
      toast.error("恢复结果未知，已重新读取已删除项目");
    } finally {
      restorePending.current = false;
      setRestoring(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        variant="display"
        className="flex max-h-[calc(100svh-2rem)] max-w-2xl flex-col overflow-hidden"
      >
        <div>
          <DialogTitle>已删除项目</DialogTitle>
          <DialogDescription>这里只显示当前清单在三十天恢复期内单独删除的项目。</DialogDescription>
        </div>
        <div
          data-testid="checklist-trash-scroll"
          className="no-scrollbar min-h-0 overflow-y-auto p-[var(--spacing-panel-inset-default)]"
        >
          <LoadingStatus>{loading === "initial" ? "正在读取已删除项目…" : ""}</LoadingStatus>
          {loading === "initial" ? (
            <div aria-busy="true">
              <ChecklistTrashRowsLoading />
            </div>
          ) : null}
          {loading !== "initial" && error ? (
            <div role="alert" className="flex items-center gap-3 py-4 text-sm text-destructive">
              <span>{error}</span>
              <Button size="sm" onClick={load}>
                重试
              </Button>
            </div>
          ) : null}
          {!loading && !error && items.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">这份清单没有可恢复的项目。</p>
          ) : null}
          {loading !== "initial" && items.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {items.map((item) => (
                <li key={item.id}>
                  <NeuPanel
                    layout="row"
                    density="compact"
                    className="items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold" title={item.detail}>
                        {item.detail}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        删除于 {new Date(item.deletedAt).toLocaleString()}
                      </p>
                    </div>
                    <Button
                      onClick={() => restore(item)}
                      disabled={loading !== null || restoring !== null}
                      loading={restoring === item.id}
                    >
                      恢复
                    </Button>
                  </NeuPanel>
                </li>
              ))}
            </ul>
          ) : null}
          {!error && cursor && loading !== "initial" ? (
            <Button onClick={loadMore} disabled={restoring !== null} loading={loading === "more"}>
              加载更多
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
