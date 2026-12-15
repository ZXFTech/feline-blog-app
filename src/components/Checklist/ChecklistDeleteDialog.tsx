"use client";

import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface ChecklistDeleteDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  onConfirm: () => Promise<string | void>;
  onClose: () => void;
  returnFocus?: () => void;
}

export function ChecklistDeleteDialog({
  open,
  title,
  children,
  confirmLabel = "确认删除",
  confirmDisabled = false,
  onConfirm,
  onClose,
  returnFocus,
}: ChecklistDeleteDialogProps) {
  const pendingRef = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const close = () => {
    setError("");
    onClose();
  };

  const confirm = async () => {
    if (pendingRef.current || confirmDisabled) return;
    pendingRef.current = true;
    setPending(true);
    setError("");
    try {
      const failure = await onConfirm();
      if (failure) setError(failure);
      else close();
    } catch {
      setError("暂时无法确认删除结果，请核对后重试。");
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !pendingRef.current) close();
      }}
    >
      <AlertDialogContent
        aria-busy={pending}
        onCloseAutoFocus={
          returnFocus
            ? (event) => {
                event.preventDefault();
                returnFocus();
              }
            : undefined
        }
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{children}</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>取消</AlertDialogCancel>
          <Button
            type="button"
            variant="danger"
            disabled={confirmDisabled}
            loading={pending}
            onClick={confirm}
          >
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
