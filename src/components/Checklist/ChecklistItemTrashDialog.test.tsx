import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ChecklistItemTrashDialog } from "@/components/Checklist/ChecklistItemTrashDialog";
import { actionResult, type ActionResult } from "@/lib/server/actionResult";
import type { ChecklistItemTrashItem, ChecklistItemTrashResult } from "@/types/checklist";

const actions = vi.hoisted(() => ({
  getChecklistItemTrash: vi.fn(),
  restoreChecklistItem: vi.fn(),
}));

vi.mock("@/db/checklistAction", () => actions);

it("uses static rows on first read and preserves loaded rows while paginating", async () => {
  const deletedItem: ChecklistItemTrashItem = {
    id: "item-1",
    checklistId: "checklist-1",
    parentRevision: 3,
    detail: "第一条记录",
    deletedAt: "2026-11-24T09:00:00Z",
    recoverableUntil: "2026-12-24T09:00:00Z",
    revision: 2,
  };
  let finish: (data: ChecklistItemTrashResult) => void = () => {};
  actions.getChecklistItemTrash.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = (data) => resolve({ status: "success", data });
      })
  );
  render(
    <ChecklistItemTrashDialog
      checklistId={deletedItem.checklistId}
      open
      onOpenChange={vi.fn()}
      onRestored={vi.fn()}
    />
  );

  expect(screen.getByRole("status")).toHaveClass("sr-only");
  expect(screen.getByRole("dialog").querySelector('[data-slot="skeleton"]')).toBeVisible();
  await act(async () =>
    finish({ items: [deletedItem], nextCursor: "two", serverNow: deletedItem.deletedAt })
  );

  const loadMore = screen.getByRole("button", { name: "加载更多" });
  fireEvent.click(loadMore);

  expect(screen.getByText(deletedItem.detail)).toBeVisible();
  expect(loadMore).toBeDisabled();
  expect(loadMore).toHaveAttribute("aria-busy", "true");

  await act(async () =>
    finish({
      items: [{ ...deletedItem, id: "item-2", detail: "下一页记录" }],
      nextCursor: null,
      serverNow: deletedItem.deletedAt,
    })
  );
  expect(screen.getByText("下一页记录")).toBeVisible();
});

it("retains rows and blocks restores until an unknown restore result can be verified", async () => {
  const item: ChecklistItemTrashItem = {
    id: "item-1",
    checklistId: "checklist-1",
    parentRevision: 3,
    detail: "待核对项目",
    deletedAt: "2026-11-24T09:00:00Z",
    recoverableUntil: "2026-12-24T09:00:00Z",
    revision: 2,
  };
  const page = { items: [item], nextCursor: null, serverNow: item.deletedAt };
  const verification = Promise.withResolvers<ActionResult<ChecklistItemTrashResult>>();
  const retry = Promise.withResolvers<ActionResult<ChecklistItemTrashResult>>();
  actions.getChecklistItemTrash.mockReset()
    .mockResolvedValueOnce(actionResult.success(page))
    .mockReturnValueOnce(verification.promise)
    .mockReturnValueOnce(retry.promise);
  actions.restoreChecklistItem.mockReset().mockRejectedValueOnce(new Error("transport failure"));

  render(
    <ChecklistItemTrashDialog
      checklistId={item.checklistId}
      open
      onOpenChange={vi.fn()}
      onRestored={vi.fn()}
    />
  );

  const restore = await screen.findByRole("button", { name: "恢复" });
  await act(async () => fireEvent.click(restore));
  expect(restore).toHaveAttribute("aria-busy", "true");
  expect(screen.getByText(item.detail)).toBeVisible();

  await act(async () =>
    verification.resolve(actionResult.failure("temporary_failure", "暂时无法读取已删除项目"))
  );
  const error = screen.getByRole("alert");
  expect(error).toHaveTextContent("暂时无法核对恢复结果");
  expect(screen.queryByText(/已重新读取回收站/)).not.toBeInTheDocument();
  expect(screen.getByText(item.detail)).toBeVisible();
  expect(restore).toBeDisabled();
  fireEvent.click(restore);
  expect(actions.restoreChecklistItem).toHaveBeenCalledTimes(1);

  const retryButton = screen.getByRole("button", { name: "重试" });
  fireEvent.click(retryButton);
  expect(retryButton).toHaveAttribute("aria-busy", "true");
  expect(error).toBeVisible();
  expect(restore).toBeDisabled();

  await act(async () => retry.resolve(actionResult.success(page)));
  expect(screen.getByText("已核对，项目仍在回收站，可以重新恢复。")).toBeVisible();
  expect(restore).toBeEnabled();
});
