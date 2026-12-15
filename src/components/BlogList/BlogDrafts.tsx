"use client";
import { startTransition, useRef, useState } from "react";
import {
  BlogDraftsView,
  type DraftAccessFailure,
  type DraftListPending,
} from "@/components/BlogList/BlogDraftsView";
import { toast } from "@/components/ProMessage";
import { discardBlogDraft, getMyBlogDrafts } from "@/db/blogDraftAction";
import type { ActionFailureStatus, ActionResult } from "@/lib/server/actionResult";
import type { DraftListPage, DraftListRow } from "@/types/blog-draft";

export function BlogDrafts({
  initial,
  initialPage = 1,
}: {
  initial: ActionResult<DraftListPage>;
  initialPage?: number;
}) {
  const [data, setData] = useState(initial.status === "success" ? initial.data : null);
  const [failure, setFailure] = useState(
    initial.status === "success" ? "" : "暂时无法读取草稿，请重试。"
  );
  const [accessFailure, setAccessFailure] = useState<DraftAccessFailure | null>(null);
  const [retryPage, setRetryPage] = useState(initialPage);
  const [pending, setPending] = useState<DraftListPending | null>(null);
  const inflight = useRef(false);

  function clearRestrictedDrafts(status: ActionFailureStatus) {
    if (status !== "unauthenticated" && status !== "forbidden") return false;
    setData(null);
    setFailure("");
    setAccessFailure(status);
    return true;
  }

  async function reload(page: number, afterDeletion = false) {
    setRetryPage(page);
    const refreshFailure = afterDeletion
      ? "草稿已删除，但暂时无法刷新列表。"
      : "暂时无法读取草稿，请重试。";
    try {
      const result = await getMyBlogDrafts(page);
      if (result.status !== "success") {
        if (!clearRestrictedDrafts(result.status)) {
          setFailure(afterDeletion ? refreshFailure : result.message);
        }
        return false;
      }
      setData(result.data);
      setFailure("");
      return true;
    } catch {
      setFailure(refreshFailure);
      return false;
    }
  }
  async function run(activity: DraftListPending, operation: () => Promise<boolean>) {
    if (inflight.current) return false;
    inflight.current = true;
    setPending(activity);
    try {
      return await operation();
    } catch {
      setFailure("暂时无法确认删除结果，请重新读取草稿。");
      return false;
    } finally {
      inflight.current = false;
      setPending(null);
    }
  }
  async function remove(row: DraftListRow) {
    return run({ kind: "delete", draftId: row.id }, async () => {
      const page = data?.page ?? 1;
      setRetryPage(page);
      const result = await discardBlogDraft({ draftId: row.id, expectedRevision: row.revision });
      if (result.status !== "success") {
        if (clearRestrictedDrafts(result.status)) return false;
        setFailure(
          result.status === "conflict"
            ? "草稿已更新，删除已停止。请重新读取后再决定。"
            : result.message
        );
        return false;
      }
      setData((previous) => {
        if (!previous?.rows.some((item) => item.id === row.id)) return previous;
        return {
          ...previous,
          rows: previous.rows.filter((item) => item.id !== row.id),
          total: previous.total - 1,
        };
      });
      setPending({ kind: "refresh", page });
      if (await reload(page, true)) toast.success("草稿已删除");
      return true;
    });
  }
  return (
    <BlogDraftsView
      data={data}
      failure={failure}
      accessFailure={accessFailure}
      retryPage={retryPage}
      pending={pending}
      onPage={(page, kind) =>
        startTransition(async () => {
          await run({ kind: kind ?? "page", page }, () => reload(page));
        })
      }
      onDelete={remove}
    />
  );
}
