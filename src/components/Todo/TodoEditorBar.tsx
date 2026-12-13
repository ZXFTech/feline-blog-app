"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { toast as message } from "../ProMessage";
import { Button } from "@/components/ui/button";
import { InputField } from "@/components/ui/input-field";
import { LoadingStatus, Skeleton } from "@/components/ui/skeleton";
import TagEditor, { TagData } from "../TagEditor";
import { TagTodo } from "@/types/todo";
import { addTodo, updateTodo } from "@/db/todoAction";
import { Tag } from "../../../generated/prisma-postgres/client";
import { useRouter } from "next/navigation";
import { getOptionTagsById } from "@/db/tagAction";
import { actionMessage } from "@/lib/server/actionResult";
import { cn } from "@/lib/utils";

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
  const [loading, setLoading] = useState(false);
  const [validateMessage, setValidateMessage] = useState("");
  const [tagOptions, setTagOptions] = useState<TagOptionsResult | null>(null);
  const [tagRetry, setTagRetry] = useState(0);
  const todoId = todo?.id;
  const tagRequestKey = `${todoId ?? "new"}:${tagRetry}`;
  const currentTagOptions = tagOptions?.key === tagRequestKey ? tagOptions : null;
  const tagOptionsLoading = visible && !currentTagOptions;
  const [shake, setShake] = useState(false);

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

  const resetStatus = useCallback(() => {
    setShake(false);
    setValidateMessage("");
    setTodoData(initialTodoData);
    setLoading(false);
  }, [setShake, setValidateMessage, setTodoData, setLoading, initialTodoData]);

  useEffect(() => {
    setTodoData(initialTodoData);
  }, [initialTodoData]);

  const onDataChange = useCallback((key: keyof TagTodo, value: TagTodo[keyof TagTodo]) => {
    setTodoData((prev) => ({
      ...prev,
      [key]: value,
    }));
  }, []);

  const handleClose = useCallback(() => {
    setTodoData(INITIAL_TODO_DATA);
    resetStatus();
    onClose?.();
  }, [onClose, resetStatus]);

  const handleTodo = useCallback(async () => {
    setLoading(true);
    try {
      if (todo) {
        if (!todo?.id) {
          throw new Error("未找到 todo");
        }
        const result = await updateTodo({
          id: todo.id,
          content: todoData.content,
          tags: todoData.tags as Tag[],
        });
        if (result.status !== "success") throw new Error(result.message);
      } else {
        const result = await addTodo({ content: todoData.content, tags: todoData.tags });
        if (result.status !== "success") throw new Error(result.message);
      }
      message.success("添加成功!");
    } catch (error) {
      message.error("添加失败," + error);
    } finally {
      setShake(false);
      setLoading(false);
      router.refresh();
    }
  }, [todoData, router, todo]);

  const handleOk = async () => {
    if (!todoData.content?.trim()) {
      setValidateMessage("todo 内容不能为空");
      setShake(false);
      requestAnimationFrame(() => setShake(true));
      return;
    }
    if (validateMessage) setValidateMessage("");

    await handleTodo();

    setTodoData(INITIAL_TODO_DATA);
    if (onOk) {
      onOk();
    }
  };

  return (
    <Modal
      okLoading={loading}
      visible={visible}
      onClose={handleClose}
      onOk={handleOk}
      title="新增 Todo"
    >
      <div className=" mb-4">
        <InputField
          disabled={loading}
          className={cn("w-full mb-1", {
            "input-shake": shake,
            "border-red-700!": validateMessage,
          })}
          value={todoData?.content || ""}
          autoComplete="off"
          onChange={(value) => {
            setValidateMessage("");
            onDataChange("content", value.target.value);
          }}
        />
        {validateMessage && <span className="text-red-700 text-sm">{validateMessage}</span>}
      </div>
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
    </Modal>
  );
};

export default TodoEditorBar;
