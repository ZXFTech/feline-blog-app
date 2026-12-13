import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ChecklistVirtualGrid } from "@/components/Checklist/ChecklistVirtualGrid";
import { actionResult } from "@/lib/server/actionResult";
import type { ChecklistListInput, ChecklistListResult } from "@/types/checklist";

const actions = vi.hoisted(() => ({
  read: vi.fn(),
  remove: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: actions.refresh }) }));
vi.mock("@/db/checklistAction", () => ({
  verifyChecklistDeleteTargets: actions.read,
  softDeleteChecklist: actions.remove,
  softDeleteChecklists: vi.fn(),
  restoreChecklist: vi.fn(),
  restoreChecklists: vi.fn(),
}));
vi.mock("@/components/Checklist/ChecklistListSearch", () => ({
  useChecklistListSearch: () => ({ pending: false }),
}));
vi.mock("@/components/Checklist/ChecklistCard", () => ({
  ChecklistCard: ({ onDelete }: { onDelete: () => void }) => (
    <button onClick={onDelete}>删除清单</button>
  ),
}));
vi.mock("react-virtuoso", () => {
  const List = ({ itemContent }: { itemContent: (index: number) => React.ReactNode }) => (
    <div>{itemContent(0)}</div>
  );
  return { Virtuoso: List, VirtuosoGrid: List };
});

afterEach(() => vi.unstubAllGlobals());

it("keeps the delete error in the open dialog across a new list result", async () => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    disconnect() {}
  });
  const query = { expiry: "expired", confirmation: "all", q: "" } satisfies ChecklistListInput;
  const initial: ChecklistListResult = {
    items: [{
      id: "test-checklist",
      revision: 1,
      name: "测试清单",
      themeColor: "blue",
      expiresAt: "2026-12-12T09:00:00Z",
      expiryState: "expired",
      confirmationState: "unconfirmed",
      itemCount: 1,
      confirmedCount: 0,
    }],
    nextCursor: null,
    asOf: "2026-12-13T09:00:00Z",
    serverNow: "2026-12-13T09:00:00Z",
  };
  const listRead = Promise.withResolvers<ReturnType<typeof actionResult.success<boolean>>>();
  actions.remove.mockRejectedValueOnce(new Error("503"));
  actions.read.mockReturnValueOnce(listRead.promise);
  const { rerender } = render(<ChecklistVirtualGrid initial={initial} query={query} />);

  fireEvent.click(screen.getByRole("button", { name: "删除清单" }));
  const dialog = screen.getByRole("alertdialog", { name: "确认删除清单" });
  const confirm = within(dialog).getByRole("button", { name: "确认删除" });
  fireEvent.click(confirm);
  expect(confirm).toBeDisabled();
  expect(confirm).toHaveAttribute("aria-busy", "true");

  await act(async () => listRead.resolve(actionResult.success(true)));
  expect(within(dialog).getByRole("alert")).toHaveTextContent("未收到删除结果");
  expect(actions.read).toHaveBeenCalledWith([{ id: "test-checklist", revision: 1 }]);
  expect(actions.refresh).not.toHaveBeenCalled();

  rerender(<ChecklistVirtualGrid initial={{ ...initial, items: [...initial.items] }} query={query} />);
  expect(within(dialog).getByRole("alert")).toHaveTextContent("未收到删除结果");
  expect(confirm).toBeEnabled();
});
