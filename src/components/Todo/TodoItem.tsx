"use client";

import { useId, useRef, useState } from "react";
import Icon from "../Icon";
import { Button } from "@/components/ui/button";
import { NeuSurface } from "@/components/ui/neu-surface";
import Tag from "../Tag";
import { TagTodo } from "@/types/todo";
import { actionMessage, type ActionResult } from "@/lib/server/actionResult";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export type TodoCompletion = (
  todo: TagTodo
) => void | ActionResult<{ id: number }> | Promise<void | ActionResult<{ id: number }>>;

interface Props {
  todo: TagTodo;
  onTodoClick?: TodoCompletion;
  onTodoUpdate?: (todo: TagTodo) => void;
  onTodoDelete?: (todoId: number) => Promise<ActionResult<{ todoId: number }>>;
  editable?: boolean;
}

function TodoItem({ todo, onTodoClick, onTodoDelete, onTodoUpdate, editable = true }: Props) {
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState("");
  const updateErrorId = useId();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const updatingRef = useRef(false);
  const deletingRef = useRef(false);
  const deleteDisabled = !todo.id || !onTodoDelete;

  async function updateCompletion() {
    if (!editable || !onTodoClick || updatingRef.current) return;
    updatingRef.current = true;
    setUpdateError("");
    try {
      const operation = onTodoClick(todo);
      if (operation) {
        setUpdating(true);
        const result = await operation;
        if (result && result.status !== "success") setUpdateError(actionMessage(result));
      }
    } catch {
      setUpdateError("暂时无法更新待办，请重试");
    } finally {
      updatingRef.current = false;
      setUpdating(false);
    }
  }

  async function confirmDelete() {
    if (!todo.id || !onTodoDelete || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError("");
    try {
      const result = await onTodoDelete(todo.id);
      if (result.status === "success") setDeleteOpen(false);
      else setDeleteError(actionMessage(result));
    } catch {
      setDeleteError("暂时无法删除待办，请重试");
    } finally {
      deletingRef.current = false;
      setDeleting(false);
    }
  }

  return (
    <div className="flex min-w-0 items-start justify-center gap-2">
      <NeuSurface className="m-0! shrink-0 p-1! leading-0" aria-hidden="true">
        {todo.finished ? (
          <Icon className="text-status-success" size="xl" icon="select_check_box" />
        ) : (
          <Icon size="xl" icon="check_box_outline_blank" />
        )}
      </NeuSurface>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Button
          onClick={updateCompletion}
          loading={updating}
          focusableWhenDisabled={updating}
          aria-label={`标记完成：${todo.content}`}
          aria-pressed={todo.finished}
          aria-describedby={updateError ? updateErrorId : undefined}
          className={`m-0! block! h-auto! min-w-0 flex-1 bg-background p-3! text-start text-foreground shadow-neu-raised ${
            !editable ? "cursor-not-allowed!" : ""
          } [&>svg]:mr-2 [&>svg]:inline-block [&>svg]:align-middle [&>svg]:animate-none`}
          disabled={!editable}
        >
          <span className="inline-flex max-w-full min-w-0 flex-wrap items-center gap-2 text-start">
            <span
              className={`${
                todo.finished ? "line-through" : ""
              } min-w-0 text-sm font-semibold wrap-anywhere whitespace-break-spaces`}
            >
              {todo.content}
            </span>
            {todo.tags?.length ? (
              <span className="todo-tags inline-flex max-w-full min-w-0 flex-wrap gap-1">
                {todo.tags.map((tag, index) => (
                  <Tag
                    key={tag.content + index}
                    color={tag.color}
                    className="min-w-0 max-w-full [&>span]:wrap-anywhere [&>span]:whitespace-normal!"
                  >
                    {tag.content}
                  </Tag>
                ))}
              </span>
            ) : null}
          </span>
        </Button>
        {updateError ? (
          <p id={updateErrorId} role="alert" className="text-sm wrap-anywhere text-destructive">
            {updateError}
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 flex-col">
        <Button
          className="m-1! mb-2! h-auto! bg-background p-2! text-foreground shadow-neu-raised"
          materialIcon="edit"
          aria-label={`编辑待办：${todo.content}`}
          onClick={() => onTodoUpdate?.(todo)}
        ></Button>
        <AlertDialog
          open={deleteOpen}
          onOpenChange={(open) => {
            if (deletingRef.current) return;
            setDeleteOpen(open);
            if (!open) setDeleteError("");
          }}
        >
          <AlertDialogTrigger asChild>
            <Button
              className="m-1! h-auto! bg-background p-2! text-foreground shadow-neu-raised"
              materialIcon="delete"
              aria-label={`删除待办：${todo.content}`}
              disabled={deleteDisabled}
            />
          </AlertDialogTrigger>
          <AlertDialogContent aria-busy={deleting}>
            <AlertDialogHeader>
              <AlertDialogTitle>删除待办？</AlertDialogTitle>
              <AlertDialogDescription className="wrap-anywhere">
                「{todo.content}」将从待办列表移除。
              </AlertDialogDescription>
            </AlertDialogHeader>
            {deleteError ? (
              <p role="alert" className="text-sm text-destructive">
                {deleteError}
              </p>
            ) : null}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleting}>取消</AlertDialogCancel>
              <Button
                variant="danger"
                disabled={deleteDisabled}
                loading={deleting}
                className="[&>svg]:animate-none"
                onClick={confirmDelete}
              >
                删除
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}

export default TodoItem;
