import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BlogManagementPage from "@/app/saas/blog/page";
import { requireSaasSession } from "@/app/saas/_lib/session";
import { BlogManagementList } from "@/components/BlogList/BlogManagementList";
import { getMyBlogList } from "@/db/blogAction";
import type { CurrentUser } from "@/lib/auth/userAuth";

const { push, refresh, navigation } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  navigation: { query: "" },
}));

vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(`NEXT_REDIRECT:${href}`);
  },
  useRouter: () => ({ push, refresh }),
  usePathname: () => "/saas/blog",
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
vi.mock("@/db/blogAction", () => ({ getMyBlogList: vi.fn() }));
vi.mock("@/app/saas/_lib/session", () => ({ requireSaasSession: vi.fn() }));
vi.mock("@/lib/auth/userAuth", () => ({
  canManageBlog: (role: CurrentUser["role"]) => role === "ROOT",
}));

const author: CurrentUser = {
  id: "author-1",
  username: "author",
  email: "author@example.test",
  role: "ROOT",
  avatar: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  authMode: "sdk",
};

const canEditPage = {
  rows: [{ id: 12, title: "示例文章", updatedAt: new Date("2026-12-01T01:00:00Z") }],
  total: 21,
  page: 1,
  pageSize: 20,
};

describe("blog management page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireSaasSession).mockResolvedValue({ status: "success", data: author });
    navigation.query = "";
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

  it("shows article, edit and draft links and uses the ForAI pagination controls", async () => {
    vi.mocked(getMyBlogList).mockResolvedValueOnce({ status: "success", data: canEditPage });

    render(await BlogManagementPage({ searchParams: Promise.resolve({}) }));

    expect(getMyBlogList).toHaveBeenCalledWith(1, "");
    expect(screen.getByRole("heading", { name: "博客管理" })).toBeVisible();
    expect(screen.getByRole("link", { name: "博客管理" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "清单管理" })).toHaveAttribute(
      "href",
      "/saas/checklists"
    );
    expect(screen.getByRole("link", { name: "待办" })).toHaveAttribute("href", "/saas/todo");
    expect(screen.getByRole("link", { name: "示例文章" })).toHaveAttribute("href", "/blog/12");
    expect(screen.getByRole("link", { name: "新建文章" })).toHaveAttribute(
      "href",
      "/saas/blog/new"
    );
    expect(screen.getByRole("link", { name: "我的草稿" })).toHaveAttribute(
      "href",
      "/saas/blog/drafts"
    );
    expect(screen.getByRole("link", { name: "编辑 示例文章" })).toHaveAttribute(
      "href",
      "/saas/blog/edit/12"
    );
    expect(screen.getByRole("navigation", { name: "文章分页" })).toHaveAttribute(
      "data-slot",
      "pagination"
    );
    expect(screen.getByRole("button", { name: "上一页" })).toHaveAttribute("aria-disabled", "true");
    const currentPage = screen.getByRole("button", { name: "第 1 页" });
    expect(currentPage).toHaveAttribute("aria-current", "page");
    fireEvent.click(currentPage);
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "下一页" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/saas/blog?page=2", { scroll: false });
  });

  it("passes the applied article title to the query and retains it in pagination", async () => {
    navigation.query = "q=sample";
    vi.mocked(getMyBlogList).mockResolvedValueOnce({ status: "success", data: canEditPage });

    render(await BlogManagementPage({ searchParams: Promise.resolve({ q: " sample " }) }));

    expect(getMyBlogList).toHaveBeenCalledWith(1, "sample");
    const table = screen.getByRole("table", { name: "已发布文章" });
    expect(table).toBeVisible();
    expect(table.closest('[data-slot="table-frame"]')).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "已发布文章表格滚动区域" })).toContainElement(table);
    expect(screen.getByRole("button", { name: "查询" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "第 2 页" }));
    expect(push).toHaveBeenCalledExactlyOnceWith("/saas/blog?page=2&q=sample", { scroll: false });
  });

  it("keeps Album pagination in the local preview callback", () => {
    const onNavigate = vi.fn();

    render(
      <BlogManagementList
        data={{ ...canEditPage, page: 2 }}
        search="sample"
        onNavigate={onNavigate}
      />
    );

    expect(screen.getByRole("button", { name: "下一页" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(screen.getByRole("button", { name: "上一页" }));
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith("/saas/blog?q=sample");
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps the title filter when correcting an out-of-range page", async () => {
    vi.mocked(getMyBlogList).mockResolvedValueOnce({ status: "success", data: canEditPage });

    await expect(
      BlogManagementPage({ searchParams: Promise.resolve({ q: " sample ", page: "99" }) })
    ).rejects.toThrow("NEXT_REDIRECT:/saas/blog?q=sample");
  });

  it("keeps the table header when no articles match the title filter", async () => {
    navigation.query = "q=sample";
    vi.mocked(getMyBlogList).mockResolvedValueOnce({
      status: "success",
      data: { rows: [], total: 0, page: 1, pageSize: 20 },
    });

    render(await BlogManagementPage({ searchParams: Promise.resolve({ q: "sample" }) }));

    expect(screen.getByRole("columnheader", { name: "文章标题" })).toBeVisible();
    expect(screen.getByText("没有符合标题筛选的文章。")).toBeVisible();
    expect(screen.queryByText("暂无已发布文章。")).not.toBeInTheDocument();
  });

  it("retains the requested page when redirecting an anonymous visitor", async () => {
    vi.mocked(getMyBlogList).mockResolvedValueOnce({
      status: "unauthenticated",
      message: "请先登录",
    });

    await expect(
      BlogManagementPage({ searchParams: Promise.resolve({ page: "2", q: "sample" }) })
    ).rejects.toThrow("NEXT_REDIRECT:/login?returnTo=%2Fsaas%2Fblog%3Fpage%3D2%26q%3Dsample");
  });

  it("hides management actions when the user lacks blog author permissions", async () => {
    vi.mocked(requireSaasSession).mockResolvedValue({
      status: "success",
      data: { ...author, role: "USER" },
    });
    vi.mocked(getMyBlogList).mockResolvedValueOnce({ status: "forbidden", message: "没有权限" });

    render(await BlogManagementPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("heading", { name: "博客管理" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("当前账号没有博客作者权限");
    expect(screen.getByRole("link", { name: "查看账号" })).toHaveAttribute("href", "/profile");
    expect(screen.queryByRole("button", { name: "重试" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "新建文章" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "博客管理" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "清单管理" })).toHaveAttribute(
      "href",
      "/saas/checklists"
    );
  });

  it("shows a local retry if the list request fails", async () => {
    vi.mocked(getMyBlogList).mockResolvedValueOnce({
      status: "temporary_failure",
      message: "private database detail",
    });

    render(await BlogManagementPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("alert")).toHaveTextContent("暂时无法读取文章列表。");
    expect(screen.queryByText("private database detail")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(refresh).toHaveBeenCalledOnce();
  });
});
