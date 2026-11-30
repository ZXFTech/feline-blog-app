import type { UIMessage } from "ai";
import type { TextMessagePart, ThreadMessageLike, ToolCallMessagePart } from "@assistant-ui/react";

/** Keep the AI SDK message stream as the source of truth for the assistant-ui view. */
export function convertAgentMessage(message: UIMessage): ThreadMessageLike {
  const content: Array<TextMessagePart | ToolCallMessagePart> = [];

  for (const part of message.parts) {
    if (part.type === "text") {
      content.push({ type: "text", text: part.text });
      continue;
    }

    if (message.role !== "assistant" || part.type !== "tool-createChecklistWithItems") continue;

    const toolCall: ToolCallMessagePart = {
      type: "tool-call",
      toolName: "createChecklistWithItems",
      toolCallId: part.toolCallId,
      // The business card does not expose model arguments; the server validates them.
      args: {},
      argsText: "{}",
      ...(part.state === "output-available" ? { result: part.output } : {}),
      ...(part.state === "output-error" || part.state === "output-denied"
        ? { isError: true, result: { status: "error", message: "请先检查清单，再补充信息或重试。" } }
        : {}),
    };
    content.push(toolCall);
  }

  return { id: message.id, role: message.role, content };
}
