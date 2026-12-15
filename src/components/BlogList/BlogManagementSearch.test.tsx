import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BlogManagementSearch } from "@/components/BlogList/BlogManagementSearch";
import { SEARCH_DEBOUNCE_MS } from "@/hooks/use-list-search";

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn() },
  params: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/saas/blog",
  useRouter: () => navigation.router,
  useSearchParams: () => navigation.params,
}));

describe("blog management title search", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    navigation.router.replace.mockClear();
    navigation.params = new URLSearchParams({ page: "2", q: "旧标题" });
  });

  afterEach(() => vi.useRealTimers());

  it("submits the current title immediately and restarts pagination", () => {
    render(<BlogManagementSearch />);

    fireEvent.change(screen.getByRole("searchbox", { name: "标题" }), {
      target: { value: " 新标题 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "查询" }));
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS));

    expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith(
      "/saas/blog?q=%E6%96%B0%E6%A0%87%E9%A2%98",
      { scroll: false }
    );
  });

  it("clears the previous query and page without applying an input waiting to debounce", () => {
    render(<BlogManagementSearch />);

    const searchInput = screen.getByRole("searchbox", { name: "标题" });
    fireEvent.change(searchInput, {
      target: { value: "尚未提交" },
    });
    fireEvent.click(screen.getByRole("button", { name: "清空输入" }));
    act(() => vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS));

    expect(searchInput).toHaveValue("");
    expect(searchInput).toHaveFocus();
    expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith("/saas/blog", {
      scroll: false,
    });
  });

  it("returns to page one when explicitly querying the currently applied title", () => {
    render(<BlogManagementSearch />);

    fireEvent.submit(screen.getByRole("form", { name: "文章筛选" }));

    expect(navigation.router.replace).toHaveBeenCalledExactlyOnceWith(
      "/saas/blog?q=%E6%97%A7%E6%A0%87%E9%A2%98",
      { scroll: false }
    );
  });
});
