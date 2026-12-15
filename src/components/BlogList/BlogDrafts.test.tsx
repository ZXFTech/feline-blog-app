import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DraftsPage from "@/app/saas/blog/drafts/page";
import { BlogDrafts } from "@/components/BlogList/BlogDrafts";
import { actionResult } from "@/lib/server/actionResult";
import type { DraftListPage, DraftListRow } from "@/types/blog-draft";

const actions = vi.hoisted(() => ({ read: vi.fn(), remove: vi.fn() }));
// Server Actions are the transport boundary. Render the real list and confirmation dialog.
vi.mock("@/db/blogDraftAction", () => ({
  getMyBlogDrafts: actions.read,
  discardBlogDraft: actions.remove,
}));

const row: DraftListRow = {
  id: "7e5fc4b8-01b1-49f7-ab75-3dd1b2f268ee",
  title: "作者的私有草稿",
  blogId: 42,
  revision: 4,
  savedAt: "2026-10-26T00:00:00Z",
};
const page: DraftListPage = { rows: [row], page: 1, pageSize: 20, total: 1 };
const empty: DraftListPage = { rows: [], page: 1, pageSize: 20, total: 0 };
const deleteDraft = /^删除草稿：/;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("spec 0016 private draft management", () => {
  // covers: AC-11. A failed initial read can recover without remounting the page.
  it.each([true, false])(
    "retries the initial page and restores focus if still active (%s)",
    async (keepRetryFocus) => {
      const user = userEvent.setup();
      let complete!: (result: ReturnType<typeof actionResult.success<DraftListPage>>) => void;
      actions.read
        .mockResolvedValueOnce(actionResult.failure("temporary_failure", "unavailable"))
        .mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              complete = resolve;
            })
        );
      render(await DraftsPage({ searchParams: Promise.resolve({ page: "2" }) }));
      const alert = screen.getByRole("alert");
      expect(alert).toHaveTextContent("暂时无法读取草稿，请重试。");
      expect(
        screen.getByRole("table", { name: "待发布草稿" }).closest('[data-slot="table-frame"]')
      ).toContainElement(alert);
      await user.click(screen.getByRole("button", { name: "重新读取草稿" }));
      const newArticle = screen.getByRole("link", { name: "新建文章" });
      if (!keepRetryFocus) newArticle.focus();
      await act(async () => complete(actionResult.success(empty)));

      expect(await screen.findByText("还没有待发布的草稿")).toBeVisible();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(
        keepRetryFocus ? screen.getByRole("heading", { name: "我的草稿" }) : newArticle
      ).toHaveFocus();
      expect(newArticle).toHaveAttribute("href", "/saas/blog/new");
      expect(screen.getByRole("link", { name: "返回博客管理" })).toHaveAttribute(
        "href",
        "/saas/blog"
      );
      expect(actions.read.mock.calls).toEqual([[2], [2]]);
    }
  );

  // covers: AC-9, AC-11. Cancellation is inert and a stale delete cannot remove newer work.
  it("retains a conflicted row and uses the newly loaded revision for a later confirmed deletion", async () => {
    const user = userEvent.setup();
    actions.remove
      .mockResolvedValueOnce(actionResult.failure("conflict", "updated elsewhere"))
      .mockResolvedValueOnce(actionResult.success({ draftId: row.id }));
    actions.read
      .mockResolvedValueOnce(
        actionResult.success({
          ...page,
          rows: [{ ...row, title: "另一设备的新标题", revision: 5 }],
        })
      )
      .mockResolvedValueOnce(actionResult.success(empty));
    render(<BlogDrafts initial={actionResult.success(page)} />);
    expect(screen.getByRole("link", { name: `继续编辑：${row.title}` })).toHaveAttribute(
      "href",
      "/saas/blog/edit/42"
    );
    await user.click(screen.getByRole("button", { name: `删除草稿：${row.title}` }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("已发布文章会继续保留");
    expect(screen.getByRole("alertdialog")).toHaveTextContent(row.title);
    await user.click(screen.getByRole("button", { name: "取消" }));
    await waitFor(() => expect(screen.getByRole("button", { name: deleteDraft })).toHaveFocus());
    expect(actions.remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: deleteDraft }));
    await user.click(screen.getByRole("button", { name: "确认删除" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("草稿已更新，删除已停止。");
    expect(screen.getByRole("heading", { name: row.title })).toBeVisible();
    expect(actions.read).not.toHaveBeenCalled();
    expect(actions.remove).toHaveBeenCalledExactlyOnceWith({
      draftId: row.id,
      expectedRevision: 4,
    });
    await user.click(screen.getByRole("button", { name: "重新读取草稿" }));
    await screen.findByRole("heading", { name: "另一设备的新标题" });
    await user.click(screen.getByRole("button", { name: deleteDraft }));
    await user.click(screen.getByRole("button", { name: "确认删除" }));
    expect(await screen.findByText("还没有待发布的草稿")).toBeVisible();
    expect(actions.remove).toHaveBeenLastCalledWith({ draftId: row.id, expectedRevision: 5 });
  });

  // covers: AC-11. A successful mutation does not imply the following read succeeded.
  it("removes the confirmed deletion despite a failed refresh and accepts the clamped page on retry", async () => {
    const user = userEvent.setup();
    actions.remove.mockResolvedValue(actionResult.success({ draftId: row.id }));
    actions.read
      .mockResolvedValueOnce(actionResult.failure("temporary_failure", "删除后暂时无法重新读取"))
      .mockResolvedValueOnce(
        actionResult.success({
          ...empty,
          total: 20,
          rows: [{ ...row, id: "remaining", title: "其余草稿" }],
        })
      );
    render(<BlogDrafts initial={actionResult.success({ ...page, page: 2, total: 21 })} />);
    await user.click(screen.getByRole("button", { name: deleteDraft }));
    await user.click(screen.getByRole("button", { name: "确认删除" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("草稿已删除，但暂时无法刷新列表。");
    expect(screen.queryByRole("heading", { name: row.title })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "重新读取草稿" }));
    await screen.findByRole("heading", { name: "其余草稿" });
    expect(screen.getByRole("status")).toHaveTextContent("共 20 份待发布草稿，第 1 页");
    expect(screen.queryByRole("heading", { name: row.title })).not.toBeInTheDocument();
    expect(actions.read.mock.calls).toEqual([[2], [2]]);
    expect(actions.remove).toHaveBeenCalledTimes(1);
  });

  it("retries the requested page after navigation fails", async () => {
    const user = userEvent.setup();
    actions.read
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(actionResult.success({ ...page, page: 2, total: 21 }));
    render(<BlogDrafts initial={actionResult.success({ ...page, total: 21 })} />);
    const nav = screen.getByRole("navigation", { name: "草稿分页" });
    expect(nav).toHaveAttribute("data-slot", "pagination");
    const pagination = within(nav);
    expect(pagination.getByRole("button", { name: "第 1 页" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    await user.click(pagination.getByRole("button", { name: "第 2 页" }));
    const retry = await screen.findByRole("button", { name: "重新读取草稿" });
    expect(screen.getByRole("button", { name: deleteDraft })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    await user.click(retry);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("第 2 页"));
    expect(pagination.getByRole("button", { name: "第 2 页" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(actions.read.mock.calls).toEqual([[2], [2]]);
  });

  it("removes private rows when a page request discovers the session expired", async () => {
    const user = userEvent.setup();
    actions.read.mockResolvedValue(actionResult.failure("unauthenticated", "请重新登录"));
    render(<BlogDrafts initial={actionResult.success({ ...page, total: 21 })} />);

    await user.click(screen.getByRole("button", { name: "下一页" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("请重新登录后查看草稿。");
    expect(screen.getByRole("link", { name: "前往登录" })).toHaveAttribute(
      "href",
      "/login?returnTo=%2Fsaas%2Fblog%2Fdrafts%3Fpage%3D2"
    );
    expect(screen.queryByText(row.title)).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "待发布草稿" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^继续编辑：/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "新建文章" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "重新读取草稿" })).not.toBeInTheDocument();
  });

  it("removes private rows and offers account recovery if the deletion is forbidden", async () => {
    const user = userEvent.setup();
    actions.remove.mockResolvedValue(actionResult.failure("forbidden", "无 Blog 权限"));
    render(<BlogDrafts initial={actionResult.success(page)} />);

    await user.click(screen.getByRole("button", { name: deleteDraft }));
    await user.click(screen.getByRole("button", { name: "确认删除" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("当前账号无法查看草稿。");
    expect(screen.getByRole("link", { name: "查看账号" })).toHaveAttribute("href", "/profile");
    expect(screen.queryByText(row.title)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: deleteDraft })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("heading", { name: "我的草稿" })).toHaveFocus());
    await user.tab();
    expect(screen.getByRole("link", { name: "查看账号" })).toHaveFocus();
    expect(actions.read).not.toHaveBeenCalled();
  });

  // covers: AC-11. Transport failure preserves the row and exposes an explicit recovery action.
  it("keeps the draft after a rejected deletion request and reports a safe retry message", async () => {
    const user = userEvent.setup();
    actions.remove.mockRejectedValue(new Error("private transport diagnostic"));
    render(<BlogDrafts initial={actionResult.success(page)} />);
    await user.click(screen.getByRole("button", { name: deleteDraft }));
    await user.click(screen.getByRole("button", { name: "确认删除" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "暂时无法确认删除结果，请重新读取草稿。"
    );
    expect(screen.getByRole("heading", { name: row.title })).toBeVisible();
    expect(screen.getByRole("button", { name: "重新读取草稿" })).toBeEnabled();
    expect(screen.queryByText("private transport diagnostic")).not.toBeInTheDocument();
    expect(actions.remove).toHaveBeenCalledTimes(1);
    expect(actions.read).not.toHaveBeenCalled();
  });

  // covers: AC-11, AC-12. A pending deletion is exclusive and reports its loading state.
  it("disables list actions while one confirmed deletion is pending", async () => {
    const user = userEvent.setup();
    let complete!: (value: ReturnType<typeof actionResult.success<{ draftId: string }>>) => void;
    actions.remove.mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = resolve;
        })
    );
    actions.read.mockResolvedValue(actionResult.success(empty));
    render(<BlogDrafts initial={actionResult.success(page)} />);
    await user.click(screen.getByRole("button", { name: deleteDraft }));
    await user.dblClick(screen.getByRole("button", { name: "确认删除" }));
    expect(screen.getByRole("status")).toHaveTextContent("正在删除草稿…");
    expect(screen.getByRole("status")).toHaveClass("sr-only");
    expect(screen.getByRole("button", { name: deleteDraft })).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    expect(screen.getByRole("button", { name: deleteDraft })).toHaveAttribute("aria-busy", "true");
    expect(actions.remove).toHaveBeenCalledTimes(1);
    await act(async () => {
      complete(actionResult.success({ draftId: row.id }));
    });
    await waitFor(() => expect(screen.getByText("还没有待发布的草稿")).toBeVisible());
  });
});
