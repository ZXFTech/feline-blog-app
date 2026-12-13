"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/ProMessage";
import { ChecklistForm, type ChecklistFormValues } from "@/components/Checklist/ChecklistForm";
import { Button } from "@/components/ui/button";
import { StyledLink } from "@/components/ui/styled-link";
import {
  createChecklist,
  getChecklistForEdit,
  restoreChecklistItems,
  updateChecklist,
} from "@/db/checklistAction";
import type { ChecklistDetail, UpdateChecklistInput } from "@/types/checklist";

interface ChecklistFormScreenProps {
  detail?: ChecklistDetail;
  createRequestId?: string;
}

type SaveReview =
  | { status: "checking" | "unavailable" | "retrying"; input: UpdateChecklistInput }
  | { status: "unchanged" | "conflict" | "confirmed" };

function localDateTime(iso: string) {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function matchesSubmittedChecklist(detail: ChecklistDetail, input: UpdateChecklistInput) {
  if (
    detail.name !== input.name.trim().normalize("NFC") ||
    detail.themeColor !== input.themeColor ||
    localDateTime(detail.expiresAt) !== input.localDateTime ||
    detail.items.length !== input.items.length
  ) {
    return false;
  }

  const existing = new Map(input.items.flatMap((item) => (item.id ? [[item.id, item] as const] : [])));
  const added = input.items.filter((item) => !item.id);
  let nextAdded = 0;
  let matchedExisting = 0;
  for (const stored of detail.items) {
    const original = existing.get(stored.id);
    if (original) matchedExisting += 1;
    const submitted = original ?? added[nextAdded++];
    if (submitted?.detail.trim().normalize("NFC") !== stored.detail) return false;
  }
  return matchedExisting === existing.size;
}

export function ChecklistFormScreen({ detail, createRequestId }: ChecklistFormScreenProps) {
  const router = useRouter();
  const [saveReview, setSaveReview] = useState<SaveReview | null>(null);
  const checkingSave = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const verifySave = async (input: UpdateChecklistInput, retry = false) => {
    if (checkingSave.current) return;
    checkingSave.current = true;
    setSaveReview({ status: retry ? "retrying" : "checking", input });
    try {
      const result = await getChecklistForEdit(input.id);
      if (!mounted.current) return;
      if (result.status !== "success") {
        setSaveReview({ status: "unavailable", input });
        return;
      }
      const matches = matchesSubmittedChecklist(result.data, input);
      if (matches && !retry) {
        setSaveReview({ status: "confirmed" });
        toast.success("已确认清单内容");
        router.push(`/checklists/${input.id}`);
        router.refresh();
        return;
      }
      if (result.data.revision === input.revision) {
        setSaveReview({ status: "unchanged" });
        return;
      }
      setSaveReview({ status: matches ? "confirmed" : "conflict" });
    } catch {
      if (mounted.current) setSaveReview({ status: "unavailable", input });
    } finally {
      checkingSave.current = false;
    }
  };

  const saveBlocked = saveReview !== null && saveReview.status !== "unchanged";
  const initialValues: ChecklistFormValues = detail
    ? {
        name: detail.name,
        themeColor: detail.themeColor,
        expiresAt: { kind: "datetime", localDateTime: localDateTime(detail.expiresAt) },
        items: detail.items.map((item) => ({
          kind: "existing",
          itemId: item.id,
          expectedRevision: item.revision,
          clientKey: item.id,
          detail: item.detail,
        })),
      }
    : {
        name: "",
        themeColor: "#20c997",
        expiresAt: { kind: "datetime", localDateTime: "" },
        items: [],
      };

  const submit = async (values: ChecklistFormValues) => {
    if (saveBlocked || checkingSave.current) return;
    setSaveReview(null);
    if (!values.items.length) throw new Error("清单至少需要一个项目");
    const common = {
      name: values.name,
      themeColor: values.themeColor,
      localDateTime: values.expiresAt.localDateTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      items: values.items.map((item) => ({
        ...(item.itemId ? { id: item.itemId } : {}),
        ...(item.expectedRevision ? { revision: item.expectedRevision } : {}),
        detail: item.detail,
      })),
    };
    if (detail) {
      const input = { ...common, id: detail.id, revision: detail.revision };
      let result: Awaited<ReturnType<typeof updateChecklist>>;
      try {
        result = await updateChecklist(input);
      } catch {
        await verifySave(input);
        return;
      }
      if (!result || result.status !== "success") throw new Error(result?.message ?? "更新失败");
      if (result.data.deletedItems.length) {
        const deletion = result.data;
        toast.success(`已删除 ${deletion.deletedItems.length} 个项目`, {
          duration: Math.max(
            0,
            new Date(deletion.undoVisibleUntil!).getTime() - new Date(deletion.serverNow).getTime()
          ),
          action: {
            label: "撤销",
            onClick: async () => {
              try {
                const restored = await restoreChecklistItems({
                  checklistId: detail.id,
                  items: deletion.deletedItems.map((item) => ({
                    itemId: item.id,
                    itemRevision: item.revision,
                  })),
                  parentRevision: deletion.detail.revision,
                });
                if (restored.status === "success") router.refresh();
                else toast.error(restored.message);
              } catch {
                router.refresh();
                toast.error("恢复结果未知，正在重新读取清单");
              }
            },
          },
        });
      }
      toast.success("清单已更新");
      router.push(`/checklists/${detail.id}`);
      router.refresh();
      return;
    }
    if (!createRequestId) throw new Error("创建请求标识缺失，请刷新页面后重试");
    let result: Awaited<ReturnType<typeof createChecklist>>;
    try {
      result = await createChecklist({ ...common, createRequestId });
    } catch {
      result = await createChecklist({ ...common, createRequestId });
    }
    if (result.status !== "success") throw new Error(result.message);
    toast.success("清单已创建");
    router.replace(`/checklists/${result.data.id}`);
    router.refresh();
  };

  let saveFeedback;
  if (saveReview?.status === "unavailable" || saveReview?.status === "retrying") {
    const { input } = saveReview;
    saveFeedback = (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-destructive">
          暂时无法核对保存结果，核对后才能再次保存。
        </p>
        <Button
          type="button"
          size="sm"
          loading={saveReview.status === "retrying"}
          onClick={() => void verifySave(input, true)}
        >
          重新核对
        </Button>
      </div>
    );
  } else if (saveReview?.status === "unchanged") {
    saveFeedback = (
      <p role="alert" className="text-sm text-destructive">
        已核对，清单仍为保存前的版本。可以重新保存。
      </p>
    );
  } else if ((saveReview?.status === "conflict" || saveReview?.status === "confirmed") && detail) {
    saveFeedback = (
      <div className="flex flex-wrap items-center gap-3">
        {saveReview.status === "conflict" ? (
          <p role="alert" className="text-sm text-destructive">
            清单已有更新。当前输入已保留，请在新版清单中重新编辑。
          </p>
        ) : (
          <p role="status" className="text-sm">
            已核对，清单内容与上次提交一致。当前输入已保留。
          </p>
        )}
        <StyledLink href={`/checklists/${detail.id}/edit`} size="sm" target="_blank" rel="noopener">
          打开新版清单
        </StyledLink>
      </div>
    );
  }

  return (
    <ChecklistForm
      fillHeight
      mode={detail ? "edit" : "create"}
      initialValues={initialValues}
      onSubmit={submit}
      onCancel={() => router.back()}
      deadlineRequired
      requireItem
      saveBlocked={saveBlocked}
      saveFeedback={saveFeedback}
    />
  );
}
