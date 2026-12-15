import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TodoItem from "./TodoItem";

const todo = {
  id: 7,
  content: "整理 Todo 列表",
  finished: false,
  tags: [{ id: 3, content: "布局", color: "var(--primary)" }],
};

describe("TodoItem", () => {
  it("keeps the legacy list row proportions with the current theme tokens", () => {
    render(<TodoItem todo={todo} />);

    const contentButton = screen.getByRole("button", {
      name: "标记完成：整理 Todo 列表",
      pressed: false,
    });
    const statusIcon = screen.getByText("check_box_outline_blank");
    const editButton = screen.getByRole("button", { name: "编辑待办：整理 Todo 列表" });
    const deleteButton = screen.getByRole("button", { name: "删除待办：整理 Todo 列表" });

    expect(contentButton).toHaveClass(
      "block!",
      "h-auto!",
      "min-w-0",
      "flex-1",
      "bg-background",
      "shadow-neu-raised"
    );
    expect(contentButton.firstElementChild).toHaveClass("gap-2");
    expect(statusIcon).toHaveStyle({ fontSize: "24px" });
    expect(editButton).toHaveClass("m-1!", "h-auto!", "shadow-neu-raised");
    expect(deleteButton).toHaveClass("m-1!", "h-auto!", "shadow-neu-raised");
  });

  it("deletes only after confirmation and keeps the dialog open when a request fails", async () => {
    const onTodoClick = vi.fn();
    const onTodoUpdate = vi.fn();
    const onTodoDelete = vi
      .fn()
      .mockResolvedValueOnce({ status: "temporary_failure", message: "暂时无法删除待办" })
      .mockResolvedValueOnce({ status: "success", data: { todoId: 7 } });

    render(
      <TodoItem
        todo={todo}
        onTodoClick={onTodoClick}
        onTodoUpdate={onTodoUpdate}
        onTodoDelete={onTodoDelete}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "标记完成：整理 Todo 列表" }));
    fireEvent.click(screen.getByRole("button", { name: "编辑待办：整理 Todo 列表" }));
    fireEvent.click(screen.getByRole("button", { name: "删除待办：整理 Todo 列表" }));

    expect(onTodoClick).toHaveBeenCalledWith(todo);
    expect(onTodoUpdate).toHaveBeenCalledWith(todo);
    expect(onTodoDelete).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog", { name: "删除待办？" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "删除" }));
    expect(onTodoDelete).toHaveBeenCalledWith(7);
    expect(await screen.findByRole("alert")).toHaveTextContent("暂时无法删除待办");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "删除" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  it("blocks an open delete confirmation while the row's delete action is unavailable", () => {
    const onTodoDelete = vi.fn();
    const { rerender } = render(<TodoItem todo={todo} onTodoDelete={onTodoDelete} />);
    const deleteButton = screen.getByRole("button", { name: "删除待办：整理 Todo 列表" });

    fireEvent.click(deleteButton);
    const confirmButton = screen.getByRole("button", { name: "删除" });

    rerender(<TodoItem todo={todo} />);

    expect(deleteButton).toBeDisabled();
    expect(confirmButton).toBeDisabled();
    fireEvent.click(confirmButton);
    expect(onTodoDelete).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "取消" })).toBeEnabled();

    rerender(<TodoItem todo={todo} onTodoDelete={onTodoDelete} />);

    expect(deleteButton).toBeEnabled();
    expect(confirmButton).toBeEnabled();
  });

  it("keeps the action name and prevents repeated completion while saving", async () => {
    let resolveUpdate!: () => void;
    const onTodoClick = vi.fn().mockReturnValue(
      new Promise<void>((resolve) => {
        resolveUpdate = resolve;
      })
    );
    render(<TodoItem todo={todo} onTodoClick={onTodoClick} />);
    const action = screen.getByRole("button", { name: "标记完成：整理 Todo 列表" });

    fireEvent.click(action);
    expect(action).toHaveAttribute("aria-busy", "true");
    fireEvent.click(action);
    expect(onTodoClick).toHaveBeenCalledOnce();

    await act(async () => resolveUpdate());
    expect(action).not.toHaveAttribute("aria-busy", "true");
  });
});
