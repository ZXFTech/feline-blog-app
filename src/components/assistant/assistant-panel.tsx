"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { AssistantModalPrimitive, AssistantRuntimeProvider, AuiConfig, Tools, useExternalStoreRuntime, type AppendMessage } from "@assistant-ui/react";
import { DefaultChatTransport } from "ai";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/assistant-ui/ui/button";
import { convertAgentMessage } from "@/components/assistant/ai-sdk-bridge";
import { AssistantThread } from "@/components/assistant/assistant-thread";
import { AssistantTrigger } from "@/components/assistant/assistant-trigger";
import { assistantThemeStyle } from "@/components/assistant/assistant-theme";
import { createdChecklistFromOutput } from "@/components/assistant/tools/checklist-created-card";
import { assistantToolkit } from "@/components/assistant/tools/checklist-tool-ui";
import { buildAgentRequest } from "@/lib/agent/chat-request";
import { useCtxAuth } from "@/providers/AuthProviders";

const assistantConfig = AuiConfig({ tools: Tools({ toolkit: assistantToolkit }) });

function createTransport() {
  return new DefaultChatTransport({
    api: "/api/agent",
    credentials: "same-origin",
    prepareSendMessagesRequest: ({ messages }) => {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Shanghai";
      return { body: buildAgentRequest(messages, timeZone) };
    },
  });
}

export function AssistantPanel() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const handledToolCalls = useRef(new Set<string>());
  const transport = useMemo(() => createTransport(), []);
  const chat = useChat({ transport });
  const { messages, sendMessage, stop, status, error, clearError } = chat;
  const busy = status === "submitted" || status === "streaming";
  const visibleMessages = useMemo(() => messages.filter((message) => message.role !== "system"), [messages]);
  const onNew = useCallback(async (message: AppendMessage) => {
    const text = message.content.filter((part) => part.type === "text").map((part) => part.text).join("").trim();
    if (!text) return;
    setCancelled(false);
    clearError();
    await sendMessage({ text });
  }, [clearError, sendMessage]);
  const onCancel = useCallback(async () => {
    setCancelled(true);
    await stop();
  }, [stop]);
  const runtime = useExternalStoreRuntime({
    messages: visibleMessages,
    convertMessage: convertAgentMessage,
    isRunning: busy,
    onNew,
    onCancel,
  });

  useEffect(() => {
    for (const message of messages) {
      if (message.role !== "assistant") continue;
      for (const part of message.parts) {
        if (part.type !== "tool-createChecklistWithItems" || part.state !== "output-available") continue;
        if (!createdChecklistFromOutput(part.output) || handledToolCalls.current.has(part.toolCallId)) continue;
        handledToolCalls.current.add(part.toolCallId);
        router.refresh();
      }
    }
  }, [messages, router]);

  return (
    <AssistantRuntimeProvider runtime={runtime} config={assistantConfig}>
      <AssistantModalPrimitive.Root open={open} onOpenChange={setOpen} modal>
        <AssistantModalPrimitive.Trigger asChild>
          <AssistantTrigger />
        </AssistantModalPrimitive.Trigger>
        <AssistantModalPrimitive.Anchor asChild>
          <span className="pointer-events-none fixed right-4 top-4 size-0" aria-hidden />
        </AssistantModalPrimitive.Anchor>
        {open ? <div className="fixed inset-0 z-[1000] bg-black/30" aria-hidden onClick={() => setOpen(false)} /> : null}
        <AssistantModalPrimitive.Content
          side="bottom"
          align="end"
          sideOffset={0}
          role="dialog"
          aria-modal="true"
          aria-labelledby="assistant-title"
          aria-describedby="assistant-description"
          style={assistantThemeStyle}
          className="aui-root aui-modal-content aui-assistant-surface z-[1001] flex h-[min(48rem,calc(100dvh-2rem))] max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_16px_48px_-24px_rgb(0_0_0/0.25)] ring-1 ring-foreground/10"
        >
          <div className="aui-modal-header flex shrink-0 items-start justify-between gap-3 border-b border-foreground/10 px-5 py-4">
            <div>
              <h2 id="assistant-title" className="text-lg font-semibold">工作空间助手</h2>
              <p id="assistant-description" className="text-sm text-muted-foreground">用自然语言创建确认清单</p>
            </div>
            <Button type="button" variant="ghost" size="icon" className="shrink-0 text-muted-foreground hover:text-foreground" aria-label="关闭助手" onClick={() => setOpen(false)}>
              <X aria-hidden className="size-4" />
            </Button>
          </div>
          {error ? (
            <div role="alert" className="mx-5 mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              助手暂时无法完成请求。请先检查清单，再修改消息重试。对话仍可继续。
            </div>
          ) : null}
          {cancelled && !busy ? (
            <p role="status" className="mx-5 mt-3 text-xs text-muted-foreground">已停止生成。如果清单可能已开始创建，请先检查清单再重试。</p>
          ) : null}
          <AssistantThread />
        </AssistantModalPrimitive.Content>
      </AssistantModalPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}

export function AssistantMount({ allowedUserId }: { allowedUserId: string }) {
  const { authEnabled, user } = useCtxAuth();
  if (!authEnabled || user?.id !== allowedUserId) return null;
  return <AssistantPanel key={user.id} />;
}
