"use client";

import { useId, useMemo, useRef, useState, type FormEvent } from "react";
import { toast } from "@/components/ProMessage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { savePrompt } from "@/db/promptAction";
import type { ActionFailure } from "@/lib/server/actionResult";

type Prompt = { id: string; content: string };
type MidjourneyEntry = { id?: unknown; prompt?: { decodedPrompt?: { content?: unknown }[] } };
type ParsedPrompts = { prompts: Prompt[]; skipped: number; error: string | null };

function parsePrompts(value: string): ParsedPrompts {
  if (!value.trim()) return { prompts: [], skipped: 0, error: null };

  let entries: unknown;
  try {
    entries = JSON.parse(value);
  } catch {
    return { prompts: [], skipped: 0, error: "请输入有效的 JSON。" };
  }
  if (!Array.isArray(entries)) {
    return { prompts: [], skipped: 0, error: "请输入 Midjourney 记录数组。" };
  }

  const prompts: Prompt[] = [];
  for (const entry of entries as (MidjourneyEntry | null)[]) {
    const id = entry?.id;
    const content = entry?.prompt?.decodedPrompt?.[0]?.content;
    if (typeof id !== "string" || !id.trim() || typeof content !== "string") {
      return { prompts: [], skipped: 0, error: "记录需要包含来源 ID 和提示词内容。" };
    }
    if (content.length > 150) prompts.push({ id, content });
  }
  return { prompts, skipped: entries.length - prompts.length, error: null };
}

export function Formatter({ saveAccess }: { saveAccess: ActionFailure | null }) {
  const inputId = useId();
  const markId = useId();
  const textRef = useRef<HTMLTextAreaElement>(null);
  const savingRef = useRef(false);
  const [value, setValue] = useState("");
  const [mark, setMark] = useState("");
  const [markTouched, setMarkTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const { prompts, skipped, error } = useMemo(() => parsePrompts(value), [value]);
  const category = mark.trim();
  const markError = markTouched && !category;
  const canSave = !saveAccess && !error && prompts.length > 0 && !!category;

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError("");
    try {
      const result = await savePrompt(
        prompts.map((prompt) => ({ ...prompt, mark: category })),
        "midjourney"
      );
      if (result.status === "success") toast.success(`已保存 ${result.data.count} 条提示词`);
      else setSaveError(result.message);
    } catch {
      setSaveError("暂时无法保存提示词，请重试。");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <main className="p-[var(--spacing-panel-inset-default)]">
      <div className="flex min-w-0 flex-col gap-[var(--spacing-panel-gap-default)] p-[var(--spacing-panel-inset-default)]">
        <h1 className="text-xl font-semibold">提示词格式化</h1>
        <form onSubmit={handleSave} aria-busy={saving} className="flex min-w-0 flex-col gap-3">
          <div>
            <label htmlFor={inputId}>Midjourney JSON</label>
            <Textarea
              ref={textRef}
              id={inputId}
              className="max-h-100 min-h-48 resize-y"
              value={value}
              disabled={saving}
              aria-invalid={!!error || undefined}
              aria-describedby={error ? `${inputId}-error` : undefined}
              onChange={(event) => {
                setValue(event.target.value);
                setSaveError("");
              }}
            />
            {error ? (
              <p id={`${inputId}-error`} role="alert">
                {error}
              </p>
            ) : null}
          </div>
          {!saveAccess ? (
            <div>
              <label htmlFor={markId}>类别标记</label>
              <Input
                id={markId}
                value={mark}
                required
                maxLength={191}
                disabled={saving}
                aria-invalid={markError || undefined}
                aria-describedby={markError ? `${markId}-error` : undefined}
                onBlur={() => setMarkTouched(true)}
                onChange={(event) => {
                  setMark(event.target.value);
                  setSaveError("");
                }}
              />
              {markError ? <p id={`${markId}-error`}>请填写类别标记。</p> : null}
            </div>
          ) : null}
          <div className="flex flex-wrap gap-3">
            {!saveAccess ? (
              <Button type="submit" variant="primary" loading={saving} disabled={!canSave}>
                保存
              </Button>
            ) : null}
            <Button
              type="button"
              disabled={saving}
              onClick={() => {
                setValue("");
                setSaveError("");
                textRef.current?.focus();
              }}
            >
              清空
            </Button>
          </div>
          {saveAccess ? (
            <p role="status">
              {saveAccess.status === "forbidden" ? "当前账号无权保存提示词。" : saveAccess.message}
              {saveAccess.status === "unauthenticated" ? (
                <>
                  {" "}
                  <a href="/login" className="underline">
                    前往登录
                  </a>
                </>
              ) : null}
            </p>
          ) : null}
          {saveError ? <p role="alert">{saveError}</p> : null}
        </form>
        <section aria-labelledby={`${inputId}-results`}>
          <h2 id={`${inputId}-results`} className="font-semibold">
            列表
          </h2>
          <p role="status">
            {error ? null : !value.trim() ? (
              "粘贴 JSON 后可查看提示词。"
            ) : (
              <>
                {prompts.length
                  ? `找到 ${prompts.length} 条提示词。`
                  : "没有超过 150 个字符的提示词。"}
                {skipped ? `已跳过 ${skipped} 条不超过 150 个字符的记录。` : null}
              </>
            )}
          </p>
          {prompts.length ? (
            <ul className="mt-2 space-y-2">
              {prompts.map((item, index) => (
                <li key={`${item.id}-${index}`} className="wrap-anywhere">
                  <div>ID {item.id}</div>
                  <p>{item.content}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </main>
  );
}
