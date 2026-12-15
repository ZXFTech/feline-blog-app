import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import TodoEditorBar from "./TodoEditorBar";

const mocks = vi.hoisted(() => ({
  updateTodo: vi.fn(),
  refresh: vi.fn(),
  success: vi.fn(),
}));

vi.mock("@/db/todoAction", () => ({ addTodo: vi.fn(), updateTodo: mocks.updateTodo }));
vi.mock("@/db/tagAction", () => ({
  getOptionTagsById: vi.fn().mockResolvedValue({ status: "success", data: [] }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/components/ProMessage", () => ({ toast: { success: mocks.success } }));

it("preserves the edited text and tags until saving succeeds", async () => {
  const tags = [{ id: 3, content: "布局", color: "var(--primary)" }];
  mocks.updateTodo
    .mockResolvedValueOnce({ status: "temporary_failure", message: "稍后重试" })
    .mockResolvedValueOnce({ status: "success", data: {} });
  const onOk = vi.fn();
  const user = userEvent.setup();
  render(<TodoEditorBar visible todo={{ id: 7, content: "旧标题", finished: false, tags }} onOk={onOk} />);
  expect(await screen.findByText("编辑待办")).toBeInTheDocument();

  const input = screen.getByRole("textbox", { name: "待办内容" });
  await user.clear(input);
  await user.type(input, "新标题");
  await user.click(screen.getByRole("button", { name: "确定" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("稍后重试");
  expect(input).toHaveValue("新标题");
  expect(onOk).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();

  await user.click(screen.getByRole("button", { name: "确定" }));
  await waitFor(() => expect(onOk).toHaveBeenCalledOnce());
  expect(mocks.updateTodo).toHaveBeenNthCalledWith(2, { id: 7, content: "新标题", tags });
  expect(mocks.success).toHaveBeenCalledWith("待办已更新");
  expect(mocks.refresh).toHaveBeenCalledOnce();
});
