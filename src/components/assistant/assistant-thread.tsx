"use client";

import { Thread } from "@/components/assistant-ui/elements/thread.aui";

function AssistantWelcome() {
  return (
    <div className="aui-thread-welcome-root mb-6 flex flex-col gap-2 px-2">
      <p className="text-2xl font-medium tracking-tight">你好，我是工作空间助手。</p>
      <p className="text-muted-foreground">现在可以帮你创建带清单项的确认清单。</p>
      <p className="text-muted-foreground">例如：创建一个下周二出门的清单，需要钥匙、手机、电解质水。</p>
    </div>
  );
}

// Unknown tools must never expose their raw arguments or results in the UI.
function HiddenToolFallback() {
  return null;
}

export function AssistantThread() {
  return (
    <div className="min-h-0 flex-1">
      <Thread components={{ Welcome: AssistantWelcome, ToolFallback: HiddenToolFallback }} />
    </div>
  );
}
