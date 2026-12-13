import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TagPage from "@/app/tag/page";
import { getSortedTags } from "@/db/tagAction";

const { replace, refresh, params } = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  params: new URLSearchParams("show=blogs&orderBy=asc&content=猫"),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/tag",
  useRouter: () => ({ replace, refresh }),
  useSearchParams: () => params,
}));
vi.mock("@/db/tagAction", () => ({ getSortedTags: vi.fn() }));

describe("tag statistics", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses the URL term for search and clears it without losing the current sort and category", async () => {
    vi.mocked(getSortedTags).mockResolvedValueOnce({
      status: "success",
      data: { tags: [], max: 0 },
    });

    render(
      await TagPage({
        searchParams: Promise.resolve({ show: "blogs", orderBy: "asc", content: "猫" }),
      })
    );
    expect(getSortedTags).toHaveBeenCalledExactlyOnceWith("blogs", "asc", "猫");
    expect(screen.getByRole("textbox", { name: "搜索标签名称" })).toHaveValue("猫");
    expect(screen.getByText("没有匹配的标签", { selector: '[role="status"]' })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "清空输入" }));
    expect(replace).toHaveBeenCalledExactlyOnceWith("/tag?show=blogs&orderBy=asc", {
      scroll: false,
    });
  });

  it("keeps read failures in the results area with an explicit retry", async () => {
    vi.mocked(getSortedTags).mockResolvedValueOnce({
      status: "temporary_failure",
      message: "private read details",
    });

    render(await TagPage({ searchParams: Promise.resolve({}) }));
    expect(screen.getByRole("alert")).toHaveTextContent("暂时无法读取标签");
    expect(screen.queryByText("private read details")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(refresh).toHaveBeenCalledOnce();
  });
});
