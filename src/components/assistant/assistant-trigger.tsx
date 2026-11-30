"use client";

import type { ComponentPropsWithRef } from "react";
import { Bot } from "lucide-react";
import { Button } from "@/components/assistant-ui/ui/button";
import { assistantThemeStyle } from "@/components/assistant/assistant-theme";

export function AssistantTrigger({ className = "", ...props }: ComponentPropsWithRef<"button">) {
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      style={{ ...assistantThemeStyle, background: undefined, color: undefined }}
      className={`aui-modal-button fixed right-5 bottom-5 z-[998] min-h-12 gap-2 rounded-full border-border bg-background px-4 text-foreground shadow-[0_8px_30px_-12px_rgb(0_0_0/0.35)] hover:bg-muted ${className}`}
      aria-label="打开工作空间助手"
      aria-haspopup="dialog"
      {...props}
    >
      <Bot aria-hidden className="size-5" />
      <span>助手</span>
    </Button>
  );
}
