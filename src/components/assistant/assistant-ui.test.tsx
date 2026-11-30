import { AssistantRuntimeProvider, AuiConfig, Tools, useLocalRuntime, type ChatModelAdapter, type ThreadMessageLike } from "@assistant-ui/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import { AssistantThread } from "@/components/assistant/assistant-thread";
import { ChecklistCreatedCard } from "@/components/assistant/tools/checklist-created-card";
import { assistantToolkit } from "@/components/assistant/tools/checklist-tool-ui";

const output = {
  status: "success",
  checklist: {
    id: "checklist-123",
    title: "下周二出门",
    scheduledDate: "2026-10-06",
    items: ["钥匙", "手机", "电解质水"],
  },
};

const initialMessages: ThreadMessageLike[] = [
  { role: "user", content: [{ type: "text", text: "创建清单" }] },
  { role: "assistant", content: [
    { type: "text", text: "**正在处理。**" },
    { type: "reasoning", text: "hidden thought" },
    { type: "tool-call", toolName: "createChecklistWithItems", toolCallId: "tool-1", args: { title: output.checklist.title, scheduledDate: output.checklist.scheduledDate, items: output.checklist.items }, result: output },
  ] },
];

const localModel: ChatModelAdapter = {
  async run() {
    return { content: [{ type: "text", text: "这是本地测试响应。" }] };
  },
};

const config = AuiConfig({ tools: Tools({ toolkit: assistantToolkit }) });

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollTo = () => undefined;
});

function AssistantFixture() {
  const runtime = useLocalRuntime(localModel, { initialMessages });
  return (
    <AssistantRuntimeProvider runtime={runtime} config={config}>
      <AssistantThread />
    </AssistantRuntimeProvider>
  );
}

describe("Workspace Assistant UI", () => {
  it("renders a business card only for confirmed Tool output", () => {
    const { rerender } = render(<ChecklistCreatedCard state="input-available" />);
    expect(screen.getByText("正在创建清单…")).toBeVisible();
    expect(screen.queryByText("清单已创建")).toBeNull();

    rerender(<ChecklistCreatedCard state="output-available" output={output} />);
    expect(screen.getByText("清单已创建")).toBeVisible();
    expect(screen.getByText("下周二出门")).toBeVisible();
    expect(screen.getByText("3 个清单项：")).toBeVisible();
    expect(screen.getByRole("link", { name: "查看清单" })).toHaveAttribute("href", "/checklists/checklist-123");
    for (const item of output.checklist.items) expect(screen.getByText(item)).toBeVisible();
    expect(screen.queryByText(/"status"/)).toBeNull();
  });

  it("keeps Tool failure clear and does not claim success", () => {
    render(<ChecklistCreatedCard state="output-available" output={{ status: "temporary_failure", message: "暂时无法创建清单" }} />);
    expect(screen.getByRole("alert")).toHaveTextContent("创建清单失败");
    expect(screen.getByText("暂时无法创建清单")).toBeVisible();
    expect(screen.queryByText("清单已创建")).toBeNull();
  });

  it("renders assistant-ui parts, hides reasoning, and sends through the composer", async () => {
    render(<AssistantFixture />);
    expect(screen.getByText("正在处理。").tagName).toBe("STRONG");
    expect(screen.getByText("清单已创建")).toBeVisible();
    expect(screen.queryByText("hidden thought")).toBeNull();
    expect(screen.queryByRole("button", { name: /上传|附件|语音|重新生成|刷新|编辑/ })).toBeNull();

    const input = screen.getByRole("textbox", { name: "输入消息" });
    await userEvent.type(input, "再建一份{Enter}");
    expect(await screen.findByText("这是本地测试响应。")).toBeVisible();
    expect(screen.getByText("再建一份")).toBeVisible();
  });
});
