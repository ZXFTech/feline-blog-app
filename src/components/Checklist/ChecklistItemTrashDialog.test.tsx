import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ChecklistItemTrashDialog } from "@/components/Checklist/ChecklistItemTrashDialog";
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
    () => new Promise((resolve) => {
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
  await act(async () => finish({ items: [deletedItem], nextCursor: "two", serverNow: deletedItem.deletedAt }));

  const loadMore = screen.getByRole("button", { name: "加载更多" });
  fireEvent.click(loadMore);

  expect(screen.getByText(deletedItem.detail)).toBeVisible();
  expect(loadMore).toBeDisabled();
  expect(loadMore).toHaveAttribute("aria-busy", "true");

  await act(async () => finish({
    items: [{ ...deletedItem, id: "item-2", detail: "下一页记录" }],
    nextCursor: null,
    serverNow: deletedItem.deletedAt,
  }));
  expect(screen.getByText("下一页记录")).toBeVisible();
});
