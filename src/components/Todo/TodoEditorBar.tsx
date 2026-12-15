"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "@/components/ProMessage";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/input-field";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import TagEditor, { type TagData } from "@/components/TagEditor";
import { TagTodo } from "@/types/todo";
import { addTodo, updateTodo } from "@/db/todoAction";
import { useRouter } from "next/navigation";
import { getOptionTagsById } from "@/db/tagAction";
import { actionMessage } from "@/lib/server/actionResult";

const Modal = dynamic(() => import("@/components/Modal"), { ssr: false });

interface EditorProps {
  visible: boolean;
  todo: TagTodo | null;
  onOk?: () => void;
  onClose?: () => void;
}

const INITIAL_TODO_DATA: TagTodo = {
  content: "",
  finished: false,
};

const EMPTY_TAG_OPTIONS: TagData[] = [];

type TagOptionsResult = { key: string } & (
  | { status: "ready"; options: TagData[] }
  | { status: "failed"; message: string; retryable: boolean }
);

const TodoEditorBar = ({ visible, todo, onOk, onClose }: EditorProps) => {
  const router = useRouter();
  const contentId = useId();
  const savingRef = useRef(false);
  const [loading, setLoading] = useState(false);
  const [validateMessage, setValidateMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [tagOptions, setTagOptions] = useState<TagOptionsResult | null>(null);
  const [tagRetry, setTagRetry] = useState(0);
  const todoId = todo?.id;
  const tagRequestKey = `${todoId ?? "new"}:${tagRetry}`;
  const currentTagOptions = tagOptions?.key === tagRequestKey ? tagOptions : null;
  const tagOptionsLoading = visible && !currentTagOptions;

  useEffect(() => {
    if (!visible) return;
    let active = true;
    getOptionTagsById("todo", todoId)
      .then((result) => {
        if (!active) return;
        setTagOptions(
          result.status === "success"
            ? { key: tagRequestKey, status: "ready", options: result.data }
            : {
                key: tagRequestKey,
                status: "failed",
                message: actionMessage(result),
                retryable: result.status === "temporary_failure",
              }
        );
      })
      .catch(() => {
        if (active) {
          setTagOptions({
            key: tagRequestKey,
            status: "failed",
            message: "暂时无法读取可选标签。",
            retryable: true,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [todoId, tagRequestKey, visible]);

  const [todoData, setTodoData] = useState<TagTodo>({
    content: "",
    finished: false,
  });
  const initialTodoData = useMemo(() => {
    if (!todo) {
      return INITIAL_TODO_DATA;
    }
    return {
      ...todo,
      id: todo?.id,
      content: todo?.content || "",
      finished: todo?.finished || false,
      tags: todo?.tags,
    };
  }, [todo]);

  useEffect(() => {
    setTodoData(initialTodoData);
  }, [initialTodoData]);

  const onDataChange = useCallback((key: keyof TagTodo, value: TagTodo[keyof TagTodo]) => {
    setSaveError("");
    setTodoData((prev) => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const handleClose = () => {
    if (savingRef.current) return;
    setValidateMessage("");
    setSaveError("");
    setTodoData(initialTodoData);
    onClose?.();
  };

  const handleOk = async () => {
    if (savingRef.current) return;
    if (!todoData.content?.trim()) {
      setValidateMessage("请输入待办内容");
      return;
    }
    if (todo && !todo.id) {
      setSaveError("未找到待办");
      return;
    }

    savingRef.current = true;
    setLoading(true);
    setSaveError("");
    try {
      const draft = { content: todoData.content, tags: todoData.tags };
      const result = todo ? await updateTodo({ id: todo.id, ...draft }) : await addTodo(draft);
      if (result.status !== "success") {
        setSaveError(actionMessage(result));
        return;
      }
      toast.success(todo ? "待办已更新" : "待办已添加");
      setTodoData(INITIAL_TODO_DATA);
      onOk?.();
      router.refresh();
    } catch {
      setSaveError("暂时无法保存待办，请重试");
    } finally {
      savingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <Modal
      okLoading={loading}
      visible={visible}
      onClose={handleClose}
      onOk={handleOk}
      title={todo ? "编辑待办" : "新增待办"}
    >
      <fieldset disabled={loading} aria-busy={loading} className="flex min-w-0 flex-col gap-3">
        <label htmlFor={contentId} className="sr-only">
          待办内容
        </label>
        <InputField
          id={contentId}
          aria-invalid={Boolean(validateMessage) || undefined}
          aria-describedby={validateMessage ? `${contentId}-error` : undefined}
          value={todoData?.content || ""}
          autoComplete="off"
          onChange={(value) => {
            setValidateMessage("");
            onDataChange("content", value.target.value);
          }}
        />
        {validateMessage ? (
          <p id={`${contentId}-error`} role="alert" className="text-sm text-destructive">
            {validateMessage}
          </p>
        ) : null}
        <LoadingStatus>{tagOptionsLoading ? "正在读取可选标签…" : ""}</LoadingStatus>
        <div className="space-y-2" aria-busy={tagOptionsLoading || undefined}>
          <TagEditor
            value={todoData.tags || []}
            setValue={(tags) => onDataChange("tags", tags)}
            options={
              currentTagOptions?.status === "ready" ? currentTagOptions.options : EMPTY_TAG_OPTIONS
            }
          />
          {tagOptionsLoading ? (
            <Skeleton className="h-3 w-20" />
          ) : currentTagOptions?.status === "failed" ? (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-sm text-destructive">
                {currentTagOptions.message}
              </p>
              {currentTagOptions.retryable ? (
                <Button size="sm" onClick={() => setTagRetry((attempt) => attempt + 1)}>
                  重试读取标签
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
        {saveError ? (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        ) : null}
      </fieldset>
    </Modal>
  );
};

export default TodoEditorBar;
