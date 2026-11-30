import type { UIMessage } from "ai";
import { describe, expect, it } from "vitest";
import { buildAgentRequest } from "@/lib/agent/chat-request";

describe("Assistant chat request", () => {
  it("sends the latest user text and bounded user history without Tool payloads", () => {
    const messages: UIMessage[] = [
      { id: "1", role: "user", parts: [{ type: "text", text: "先创建清单" }] },
      { id: "2", role: "assistant", parts: [
        { type: "text", text: "已经创建" },
        { type: "tool-createChecklistWithItems", toolCallId: "call-1", state: "output-available", input: {}, output: { secret: "do not forward" } },
      ] },
      { id: "3", role: "user", parts: [{ type: "text", text: "下周二出门" }] },
    ];
    expect(buildAgentRequest(messages, "Asia/Shanghai")).toEqual({
      message: "下周二出门",
      timeZone: "Asia/Shanghai",
      history: [{ role: "user", content: "先创建清单" }],
    });
  });
});
