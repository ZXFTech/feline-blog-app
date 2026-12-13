import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast, Toaster } from ".";

describe("ProMessage", () => {
  afterEach(() => {
    toast.dismiss();
    vi.useRealTimers();
  });

  it("renders a success toast published after the toaster mounts", async () => {
    render(<Toaster />);

    act(() => {
      toast.success("完成提示", { id: "toast-integration-test" });
    });

    expect(await screen.findByText("完成提示")).toBeVisible();
  });

  it("keeps an async action visible and blocks duplicate clicks until it settles", async () => {
    vi.useFakeTimers();
    const pending = Promise.withResolvers<void>();
    const undo = vi.fn(() => pending.promise);
    render(<Toaster closeButton />);
    act(() => {
      toast.success("清单已移入回收站", {
        id: "toast-undo-test",
        duration: 1000,
        action: { label: "撤销", onClick: undo },
      });
    });
    act(() => vi.advanceTimersByTime(0));

    const button = screen.getByRole("button", { name: "撤销" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toBeDisabled();
    expect(undo).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.getByText("清单已移入回收站")).toBeVisible();

    await act(async () => pending.resolve());
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument();
  });
});
