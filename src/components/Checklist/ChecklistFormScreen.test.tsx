import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ChecklistFormScreen } from "@/components/Checklist/ChecklistFormScreen";
import { actionResult, type ActionResult } from "@/lib/server/actionResult";
import type { ChecklistDetail } from "@/types/checklist";

const actions = vi.hoisted(() => ({
  createChecklist: vi.fn(),
  getChecklistForEdit: vi.fn(),
  restoreChecklistItems: vi.fn(),
  updateChecklist: vi.fn(),
}));
const router = vi.hoisted(() => ({ back: vi.fn(), push: vi.fn(), refresh: vi.fn() }));

vi.mock("@/db/checklistAction", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/components/ProMessage", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const detail: ChecklistDetail = {
  id: "checklist-1",
  name: "原清单",
  revision: 3,
  themeColor: "#20c997",
  expiresAt: "2099-12-24T09:00:00Z",
  expiryState: "active",
  confirmationState: "unconfirmed",
  itemCount: 1,
  confirmedCount: 0,
  items: [{ id: "item-1", detail: "检查资料", revision: 1, createdOrder: 1, confirmedAt: null }],
  serverNow: "2026-11-24T09:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();
  actions.updateChecklist.mockRejectedValueOnce(new Error("transport failure"));
});

it("keeps the draft and blocks a new save while the previous result cannot be verified", async () => {
  const firstRead = Promise.withResolvers<ActionResult<ChecklistDetail>>();
  const retryRead = Promise.withResolvers<ActionResult<ChecklistDetail>>();
  actions.getChecklistForEdit.mockReturnValueOnce(firstRead.promise).mockReturnValueOnce(retryRead.promise);
  render(<ChecklistFormScreen detail={detail} />);

  const name = screen.getByRole("textbox", { name: "清单名" });
  const save = screen.getByRole("button", { name: "保存" });
  fireEvent.change(name, { target: { value: "未确认的改动" } });
  fireEvent.click(save);
  await waitFor(() => expect(actions.getChecklistForEdit).toHaveBeenCalledTimes(1));
  expect(save).toHaveAttribute("aria-busy", "true");

  await act(async () => firstRead.resolve(actionResult.failure("temporary_failure", "读取失败")));
  expect(screen.getByRole("alert")).toHaveTextContent("暂时无法核对保存结果");
  expect(name).toHaveValue("未确认的改动");
  expect(save).toBeDisabled();
  await act(async () => fireEvent.submit(save.closest("form")!));
  expect(actions.updateChecklist).toHaveBeenCalledTimes(1);

  const retry = screen.getByRole("button", { name: "重新核对" });
  fireEvent.click(retry);
  expect(retry).toHaveAttribute("aria-busy", "true");
  expect(screen.getByRole("alert")).toHaveTextContent("暂时无法核对保存结果");
  expect(save).toBeDisabled();

  await act(async () => retryRead.resolve(actionResult.success(detail)));
  expect(screen.getByRole("alert")).toHaveTextContent("清单仍为保存前的版本");
  expect(save).toBeEnabled();
  expect(name).toHaveValue("未确认的改动");
});

it("keeps the original draft when verification detects a concurrently changed checklist", async () => {
  actions.getChecklistForEdit.mockResolvedValueOnce(
    actionResult.success({ ...detail, name: "另一处已保存的版本", revision: detail.revision + 1 })
  );
  render(<ChecklistFormScreen detail={detail} />);

  const name = screen.getByRole("textbox", { name: "清单名" });
  const save = screen.getByRole("button", { name: "保存" });
  fireEvent.change(name, { target: { value: "我的改动" } });
  fireEvent.click(save);

  expect(await screen.findByRole("alert")).toHaveTextContent("清单已有更新");
  expect(name).toHaveValue("我的改动");
  expect(save).toBeDisabled();
  expect(screen.getByRole("link", { name: "打开新版清单" })).toHaveAttribute(
    "href",
    "/checklists/checklist-1/edit"
  );
  expect(router.push).not.toHaveBeenCalled();
});
