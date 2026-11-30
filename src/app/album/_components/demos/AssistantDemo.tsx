"use client";

import { useState } from "react";
import { AssistantModalPrimitive, AssistantRuntimeProvider, AuiConfig, Tools, useLocalRuntime, type ChatModelAdapter, type ThreadMessageLike } from "@assistant-ui/react";
import { X } from "lucide-react";
import { Button } from "@/components/assistant-ui/ui/button";
import type { DemoProps } from "@/app/album/_components/catalog";
import { ComponentDemoGroup, DemoSection } from "@/app/album/_components/demos/DemoSection";
import { AssistantThread } from "@/components/assistant/assistant-thread";
import { assistantThemeStyle } from "@/components/assistant/assistant-theme";
import { ChecklistCreatedCard } from "@/components/assistant/tools/checklist-created-card";
import { assistantDemoToolkit } from "@/components/assistant/tools/checklist-tool-ui";

const sampleChecklist = {
  status: "success",
  checklist: {
    id: "album-sample",
    title: "下周二出门",
    scheduledDate: "2026-10-06",
    items: ["钥匙", "手机", "电解质水"],
  },
};

const initialMessages: ThreadMessageLike[] = [
  { role: "user", content: [{ type: "text", text: "创建一个下周二出门的清单，需要钥匙、手机、电解质水。" }] },
  { role: "assistant", content: [
    { type: "text", text: "我来创建这份清单。" },
    { type: "tool-call", toolCallId: "album-tool", toolName: "createChecklistWithItems", args: { title: "下周二出门", scheduledDate: "2026-10-06", items: sampleChecklist.checklist.items }, result: sampleChecklist },
  ] },
];

const demoModel: ChatModelAdapter = {
  async run() {
    return { content: [{ type: "text", text: "这是本地界面演示，不会创建真实清单。" }] };
  },
};

const demoConfig = AuiConfig({ tools: Tools({ toolkit: assistantDemoToolkit }) });

export default function AssistantDemo({ compact = false }: DemoProps) {
  const [open, setOpen] = useState(false);
  const runtime = useLocalRuntime(demoModel, { initialMessages });

  if (compact) return <div className="aui-assistant-surface rounded-xl p-4" style={assistantThemeStyle}><ChecklistCreatedCard state="output-available" output={sampleChecklist} demo /></div>;

  return (
    <AssistantRuntimeProvider runtime={runtime} config={demoConfig}>
      <ComponentDemoGroup title="工作空间助手" description="本地演示不会发送网络请求，也不会写入清单。">
        <DemoSection title="Tool 状态">
          <div className="aui-assistant-surface grid w-full gap-4 rounded-xl p-4 md:grid-cols-3" style={assistantThemeStyle}>
            <ChecklistCreatedCard state="input-available" />
            <ChecklistCreatedCard state="output-available" output={sampleChecklist} demo />
            <ChecklistCreatedCard state="output-error" />
          </div>
        </DemoSection>
        <DemoSection title="抽屉与对话">
          <AssistantModalPrimitive.Root open={open} onOpenChange={setOpen} modal>
            <AssistantModalPrimitive.Trigger asChild>
              <Button type="button" variant="outline" style={{ ...assistantThemeStyle, background: undefined, color: undefined }}>打开助手演示</Button>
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
              aria-labelledby="assistant-demo-title"
              aria-describedby="assistant-demo-description"
              style={assistantThemeStyle}
              className="aui-root aui-modal-content aui-assistant-surface z-[1001] flex h-[min(48rem,calc(100dvh-2rem))] max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_16px_48px_-24px_rgb(0_0_0/0.25)] ring-1 ring-foreground/10"
            >
              <div className="aui-modal-header flex items-start justify-between gap-3 border-b border-foreground/10 px-5 py-4">
                <div>
                  <h2 id="assistant-demo-title" className="text-lg font-semibold">工作空间助手 · 演示</h2>
                  <p id="assistant-demo-description" className="text-sm text-muted-foreground">本地样例，不会创建真实清单</p>
                </div>
                <Button type="button" variant="ghost" size="icon" className="shrink-0 text-muted-foreground hover:text-foreground" aria-label="关闭助手演示" onClick={() => setOpen(false)}><X aria-hidden className="size-4" /></Button>
              </div>
              <AssistantThread />
            </AssistantModalPrimitive.Content>
          </AssistantModalPrimitive.Root>
        </DemoSection>
      </ComponentDemoGroup>
    </AssistantRuntimeProvider>
  );
}
