import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { actionResult, type ActionResult } from "@/lib/server/actionResult";
import TodoList from "./TodoList";

const mocks = vi.hoisted(() => ({
  updateTodo: vi.fn(),
  refresh: vi.fn(),
  unlock: vi.fn(),
  play: vi.fn(),
}));

vi.mock("@/db/todoAction", () => ({ deleteTodo: vi.fn(), updateTodo: mocks.updateTodo }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));
vi.mock("@/hooks/use-list-search", () => ({
  SEARCH_DEBOUNCE_MS: 600,
  useListSearch: () => ({ pending: false }),
}));
vi.mock("@/hooks/useSoundManager", () => ({
  useSoundManager: () => ({ unlock: mocks.unlock, play: mocks.play }),
}));
vi.mock("@/components/Todo/TodoOperationBar", () => ({ TodoOperationBar: () => null }));
vi.mock("@/components/Todo/TodoEditorBar", () => ({ default: () => null }));

it("reports completion failures beside the task and only plays and refreshes after success", async () => {
  const completion = Promise.withResolvers<ActionResult<{ id: number }>>();
  mocks.updateTodo.mockReturnValueOnce(completion.promise);
  render(
    <TodoList
      todoList={{
        "2026-12-13": [{ id: 7, content: "整理清单", finished: false, tags: [] }],
      }}
      filtered={false}
    />
  );
  const button = screen.getByRole("button", { name: "标记完成：整理清单" });
  fireEvent.click(button);
  expect(mocks.unlock).toHaveBeenCalledOnce();
  await waitFor(() => expect(mocks.updateTodo).toHaveBeenCalledWith({ id: 7, finished: true }));
  expect(mocks.play).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();

  await act(async () =>
    completion.resolve(actionResult.failure("temporary_failure", "待办未更新"))
  );
  expect(screen.getByRole("alert")).toHaveTextContent("待办未更新");
  expect(button).toHaveAttribute("aria-pressed", "false");
  expect(mocks.play).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();

  mocks.updateTodo.mockResolvedValueOnce(actionResult.success({ id: 7 }));
  fireEvent.click(button);
  await waitFor(() => expect(mocks.play).toHaveBeenCalledWith("notify"));
  expect(mocks.refresh).toHaveBeenCalledOnce();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
