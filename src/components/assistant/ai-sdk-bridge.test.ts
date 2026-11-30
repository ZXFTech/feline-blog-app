import type { UIMessage } from "ai";
import { describe, expect, it } from "vitest";
import { convertAgentMessage } from "@/components/assistant/ai-sdk-bridge";

function assistantMessage(parts: UIMessage["parts"]): UIMessage {
  return { id: "assistant-1", role: "assistant", parts };
}

describe("AI SDK to assistant-ui message bridge", () => {
  it("preserves text and structured checklist Tool output without exposing reasoning", () => {
    const result = { status: "success", checklist: { id: "c1", title: "出门", scheduledDate: "2026-09-29", items: ["钥匙"] } };
    const converted = convertAgentMessage(assistantMessage([
      { type: "reasoning", text: "private reasoning" },
      { type: "text", text: "已为你处理。" },
      { type: "tool-createChecklistWithItems", toolCallId: "tool-1", state: "output-available", input: {}, output: result },
    ]));

    expect(converted).toEqual({
      id: "assistant-1",
      role: "assistant",
      content: [
        { type: "text", text: "已为你处理。" },
        { type: "tool-call", toolName: "createChecklistWithItems", toolCallId: "tool-1", args: {}, argsText: "{}", result },
      ],
    });
    expect(JSON.stringify(converted)).not.toContain("private reasoning");
  });

  it("keeps an in-flight Tool pending until a result arrives", () => {
    const converted = convertAgentMessage(assistantMessage([
      { type: "tool-createChecklistWithItems", toolCallId: "tool-2", state: "input-available", input: { title: "出门" } },
    ]));

    expect(converted.content).toEqual([{ type: "tool-call", toolName: "createChecklistWithItems", toolCallId: "tool-2", args: {}, argsText: "{}" }]);
  });

  it("maps a failed Tool to an error without exposing provider details", () => {
    const converted = convertAgentMessage(assistantMessage([
      { type: "tool-createChecklistWithItems", toolCallId: "tool-3", state: "output-error", input: {}, errorText: "internal database detail" },
    ]));

    expect(converted.content).toEqual([{
      type: "tool-call", toolName: "createChecklistWithItems", toolCallId: "tool-3", args: {}, argsText: "{}",
      isError: true, result: { status: "error", message: "请先检查清单，再补充信息或重试。" },
    }]);
    expect(JSON.stringify(converted)).not.toContain("internal database detail");
  });
});
