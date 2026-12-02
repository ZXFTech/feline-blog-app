import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ChecklistTrashView } from "./ChecklistTrashView";

const actions = vi.hoisted(() => ({ getChecklistTrash: vi.fn(), restoreChecklist: vi.fn() }));
vi.mock("@/db/checklistAction", () => actions);
vi.mock("@/components/ProMessage", () => ({ toast: { success: vi.fn() } }));

const deleted = {
  id: "checklist-1",
  name: "待恢复清单",
  deletedAt: "2026-11-24T09:00:00Z",
  recoverableUntil: "2026-12-24T09:00:00Z",
  revision: 2,
};
const initial = { items: [deleted], nextCursor: "page-2", serverNow: deleted.deletedAt };

describe("checklist trash", () => {
  beforeEach(() => vi.resetAllMocks());

  it("allows retrying pagination after the request throws", async () => {
    actions.getChecklistTrash.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
      status: "success",
      data: { items: [{ ...deleted, id: "checklist-2", name: "下一页的清单" }], nextCursor: null },
    });
    const user = userEvent.setup();
    render(<ChecklistTrashView initial={initial} />);

    await user.click(screen.getByRole("button", { name: "加载更多" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("暂时无法读取清单。");
    await user.click(screen.getByRole("button", { name: "重试加载" }));

    expect(await screen.findByText("下一页的清单")).toBeInTheDocument();
    expect(screen.getByText("待恢复清单")).toBeInTheDocument();
  });

  it("keeps an unsuccessful restore on the affected row", async () => {
    actions.restoreChecklist.mockResolvedValue({ status: "conflict", message: "版本已变化" });
    const user = userEvent.setup();
    render(<ChecklistTrashView initial={initial} />);

    const row = screen.getByRole("listitem");
    await user.click(within(row).getByRole("button", { name: "恢复" }));

    expect(await within(row).findByRole("alert")).toHaveTextContent("版本已变化");
    expect(within(row).getByRole("button", { name: "恢复" })).toBeEnabled();
  });

  it("restarts filtered pagination when its cursor has expired", async () => {
    actions.getChecklistTrash
      .mockResolvedValueOnce({ status: "invalid_input", message: "分页位置已失效，请重新加载" })
      .mockResolvedValueOnce({ status: "success", data: { items: [], nextCursor: null } });
    const user = userEvent.setup();
    render(<ChecklistTrashView initial={initial} query="发布" />);

    await user.click(screen.getByRole("button", { name: "加载更多" }));
    await user.click(await screen.findByRole("button", { name: "重新加载" }));

    expect(actions.getChecklistTrash).toHaveBeenLastCalledWith({ q: "发布", cursor: undefined });
    expect(await screen.findByText("没有符合条件的清单")).toBeInTheDocument();
  });

  it("offers the next page after restoring the only loaded row", async () => {
    actions.restoreChecklist.mockResolvedValue({ status: "success" });
    const user = userEvent.setup();
    render(<ChecklistTrashView initial={initial} />);

    await user.click(screen.getByRole("button", { name: "恢复" }));

    expect(screen.queryByText("待恢复清单")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "加载更多" })).toBeEnabled();
  });
});
