"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Virtuoso, VirtuosoGrid } from "react-virtuoso";
import { Trash2 } from "lucide-react";
import { ChecklistCard } from "@/components/Checklist/ChecklistCard";
import { ChecklistDeleteDialog } from "@/components/Checklist/ChecklistDeleteDialog";
import { useChecklistListSearch } from "@/components/Checklist/ChecklistListSearch";
import { toast } from "@/components/ProMessage";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import {
  restoreChecklist,
  restoreChecklists,
  softDeleteChecklist,
  softDeleteChecklists,
  verifyChecklistDeleteTargets,
} from "@/db/checklistAction";
import type { Checklist } from "@/lib/checklist";
import type { ChecklistListItem, ChecklistListResult } from "@/types/checklist";

interface ChecklistVirtualGridProps {
  initial: ChecklistListResult;
  query: { expiry: string; confirmation: string; q: string };
}

const MAX_BATCH_SELECTION = 100;

function hasSameTargets(targets: ChecklistListItem[], items: ChecklistListItem[]) {
  return targets.every(({ id, revision }) =>
    items.some((item) => item.id === id && item.revision === revision)
  );
}

function asCard(row: ChecklistListItem): Checklist {
  return {
    id: row.id,
    name: row.name,
    themeColor: row.themeColor,
    expiresAt: new Date(row.expiresAt).getTime(),
    revision: row.revision,
    items: Array.from({ length: row.itemCount }, (_, index) => ({
      id: `${row.id}-${index}`,
      label: "",
      done: index < row.confirmedCount,
    })),
  };
}

export function ChecklistVirtualGrid({ initial, query }: ChecklistVirtualGridProps) {
  const router = useRouter();
  const { pending: filtering } = useChecklistListSearch();
  const rootRef = useRef<HTMLDivElement>(null);
  const deleteTrigger = useRef<HTMLButtonElement>(null);
  const deleteTriggerRefs = useRef(new Map<string, HTMLButtonElement>());
  const batchTrigger = useRef<HTMLButtonElement>(null);
  const generation = useRef(0);
  const [width, setWidth] = useState(0);
  const [items, setItems] = useState(initial.items);
  const [cursor, setCursor] = useState(initial.nextCursor);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [batchMode, setBatchMode] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const atSelectionLimit = selected.size >= MAX_BATCH_SELECTION;
  const [deleteTargets, setDeleteTargets] = useState<ChecklistListItem[]>([]);
  const [deleteNeedsRefresh, setDeleteNeedsRefresh] = useState(false);
  const deleteBlocked = filtering || deleteNeedsRefresh || !hasSameTargets(deleteTargets, items);
  const undoToast = (undoVisibleUntil: string, serverNow: string) =>
    Math.max(0, new Date(undoVisibleUntil).getTime() - new Date(serverNow).getTime());

  useEffect(() => {
    const element = rootRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    generation.current += 1;
    setItems(initial.items);
    setCursor(initial.nextCursor);
    setSelected(new Set());
    setLoadError("");
  }, [initial]);

  useEffect(() => {
    setDeleteTargets([]);
    setDeleteNeedsRefresh(false);
  }, [query.expiry, query.confirmation, query.q]);

  useEffect(() => {
    if (query.expiry !== "active" || !items.length || deleteTargets.length) return;
    const serverBase = new Date(initial.serverNow).getTime();
    const receivedAt = performance.now();
    const nextExpiry = Math.min(...items.map((item) => new Date(item.expiresAt).getTime()));
    const delay = Math.max(0, nextExpiry - serverBase - (performance.now() - receivedAt));
    const timer = setTimeout(() => router.refresh(), Math.min(delay + 250, 2_147_000_000));
    const refreshVisible = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [initial.serverNow, items, query.expiry, router, deleteTargets.length]);

  const layout = width >= 1088 ? "card" : "list";
  const size = width >= 1400 ? "lg" : width >= 640 ? "md" : "sm";
  const cards = useMemo(() => items.map(asCard), [items]);

  const loadMore = async () => {
    if (!cursor || loading || filtering) return;
    const ownGeneration = generation.current;
    setLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams({ ...query, cursor });
      const response = await fetch(`/api/checklists?${params}`);
      const body = (await response.json()) as {
        error: boolean;
        message: string;
        data: ChecklistListResult | null;
      };
      if (!response.ok || !body.data) throw new Error(body.message || "加载失败");
      if (generation.current !== ownGeneration) return;
      setItems((current) => {
        const byId = new Map(current.map((item) => [item.id, item]));
        for (const item of body.data!.items) byId.set(item.id, item);
        return [...byId.values()];
      });
      setCursor(body.data.nextCursor);
    } catch (error) {
      if (generation.current === ownGeneration) {
        setLoadError(error instanceof Error ? error.message : "加载失败");
      }
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (id: string) => {
    setSelected((current) => {
      if (current.size >= MAX_BATCH_SELECTION && !current.has(id)) return current;
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteConfirmed = async () => {
    if (deleteBlocked) return;
    const targets = deleteTargets;
    if (!targets.length) return "请重新选择要删除的清单。";
    try {
      if (targets.length === 1) {
        const result = await softDeleteChecklist(targets[0].id, targets[0].revision);
        if (result.status !== "success") return result.message;
        toast.success("清单已移入回收站", {
          duration: undoToast(result.data.undoVisibleUntil, result.data.serverNow),
          action: {
            label: "撤销",
            onClick: async () => {
              try {
                const restored = await restoreChecklist(targets[0].id, result.data.revision);
                if (restored.status === "success") router.refresh();
                else toast.error(restored.message);
              } catch {
                router.refresh();
                toast.error("恢复结果未知，正在重新读取清单列表");
              }
            },
          },
        });
      } else {
        const result = await softDeleteChecklists(
          targets.map(({ id, revision }) => ({ id, revision }))
        );
        if (result.status !== "success") return result.message;
        toast.success(`已删除 ${targets.length} 份清单`, {
          duration: undoToast(result.data.undoVisibleUntil, result.data.serverNow),
          action: {
            label: "撤销",
            onClick: async () => {
              try {
                const restored = await restoreChecklists(result.data.items);
                if (restored.status === "success") router.refresh();
                else toast.error(restored.message);
              } catch {
                router.refresh();
                toast.error("恢复结果未知，正在重新读取清单列表");
              }
            },
          },
        });
      }
      const removed = new Set(targets.map((item) => item.id));
      setItems((current) => current.filter((item) => !removed.has(item.id)));
      setSelected(new Set());
      setBatchMode(false);
      router.refresh();
    } catch {
      const result = await verifyChecklistDeleteTargets(
        targets.map(({ id, revision }) => ({ id, revision }))
      ).catch(() => undefined);
      if (result?.status === "success" && result.data) {
        return "未收到删除结果。已核对所选清单，可以重试。";
      }
      setDeleteNeedsRefresh(true);
      return result?.status === "success"
        ? "所选清单已发生变化。关闭提示后，请核对清单列表或回收站。"
        : "暂时无法核对删除结果。关闭提示后，请核对清单列表或回收站。";
    }
  };

  const itemContent = (index: number) => {
    const row = items[index];
    const checked = selected.has(row.id);
    const selectionDisabled = atSelectionLimit && !checked;
    const select = () => toggleSelection(row.id);
    return (
      <div className="px-3 pb-3" role="listitem">
        <div className="relative">
          {batchMode ? (
            <Checkbox
              checked={checked}
              disabled={selectionDisabled}
              onCheckedChange={select}
              aria-label={`选择清单 ${row.name}`}
              className="absolute top-2 left-2 z-20 size-5 bg-background data-disabled:opacity-50"
            />
          ) : null}
          <ChecklistCard
            checklist={cards[index]}
            layout={layout}
            size={size}
            onOpenDetail={() => router.push(`/checklists/${row.id}`)}
            batchSelection={
              batchMode
                ? { selected: checked, disabled: selectionDisabled, onToggle: select }
                : undefined
            }
            onEdit={() => router.push(`/checklists/${row.id}/edit`)}
            deleteDisabled={filtering}
            deleteButtonRef={(node) => {
              if (node) deleteTriggerRefs.current.set(row.id, node);
              else deleteTriggerRefs.current.delete(row.id);
            }}
            onDelete={() => {
              deleteTrigger.current = deleteTriggerRefs.current.get(row.id) ?? null;
              setDeleteTargets([row]);
            }}
            serverNow={new Date(initial.serverNow).getTime()}
          />
        </div>
      </div>
    );
  };

  return (
    <div ref={rootRef} className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {batchMode && atSelectionLimit ? (
          <p role="status" className="text-sm text-muted-foreground">
            一次最多选择 {MAX_BATCH_SELECTION} 项
          </p>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          {batchMode && selected.size ? (
            <Button
              variant="danger"
              size="sm"
              disabled={filtering}
              onClick={(event) => {
                deleteTrigger.current = event.currentTarget;
                setDeleteTargets(items.filter((item) => selected.has(item.id)));
              }}
            >
              <Trash2 className="size-4" aria-hidden /> 删除 {selected.size} 项
            </Button>
          ) : null}
          <Button
            ref={batchTrigger}
            size="sm"
            variant={batchMode ? "primary" : "default"}
            onClick={() => {
              setBatchMode((value) => !value);
              setSelected(new Set());
            }}
          >
            {batchMode ? "退出批量管理" : "批量管理"}
          </Button>
        </div>
      </div>
      <div className="min-h-[24rem] flex-1 p-[var(--spacing-panel-inset-default)]">
        {layout === "card" ? (
          <VirtuosoGrid
            style={{ height: "100%" }}
            totalCount={items.length}
            endReached={loadMore}
            itemContent={itemContent}
            components={{
              List: ({ style, children, ...props }) => (
                <div
                  {...props}
                  style={style}
                  className="flex flex-wrap content-start items-start pt-3 pb-3"
                  role="list"
                >
                  {children}
                </div>
              ),
            }}
          />
        ) : (
          <Virtuoso
            style={{ height: "100%" }}
            totalCount={items.length}
            endReached={loadMore}
            itemContent={itemContent}
            components={{
              List: ({ style, children, ...props }) => (
                <div {...props} style={style} className="pt-3 pb-3" role="list">
                  {children}
                </div>
              ),
            }}
          />
        )}
      </div>
      <LoadingStatus>{loading ? "正在加载更多清单…" : ""}</LoadingStatus>
      {loading ? <Skeleton className="h-7 w-36 shrink-0" /> : null}
      {loadError ? (
        <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
          <span>{loadError}</span>
          <Button size="sm" onClick={loadMore}>
            重试
          </Button>
        </div>
      ) : null}
      <ChecklistDeleteDialog
        key={new URLSearchParams(query).toString()}
        open={deleteTargets.length > 0}
        title="确认删除清单"
        confirmDisabled={deleteBlocked}
        onClose={() => {
          setDeleteTargets([]);
          if (deleteNeedsRefresh) {
            setDeleteNeedsRefresh(false);
            router.refresh();
          }
        }}
        onConfirm={deleteConfirmed}
        returnFocus={() => {
          const trigger = deleteTrigger.current;
          deleteTrigger.current = null;
          (trigger?.isConnected ? trigger : batchTrigger.current)?.focus();
        }}
      >
        将 {deleteTargets.length} 份清单移入回收站。你可以在三十天内恢复。
      </ChecklistDeleteDialog>
    </div>
  );
}
