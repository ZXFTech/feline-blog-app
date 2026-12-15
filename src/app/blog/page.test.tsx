import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import BlogPage from "@/app/blog/page";
import { getBlogList } from "@/db/blogAction";
import { hasBlogRoles } from "@/lib/auth/userAuth";

const { replace, params } = vi.hoisted(() => ({
  replace: vi.fn(),
  params: new URLSearchParams("orderBy=asc&content=猫&page=2"),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/blog",
  useRouter: () => ({ replace }),
  useSearchParams: () => params,
}));
vi.mock("@/db/blogAction", () => ({ getBlogList: vi.fn() }));
vi.mock("@/lib/auth/userAuth", () => ({ hasBlogRoles: vi.fn() }));

it("keeps applied search and sort on pagination links and resets the page when search clears", async () => {
  vi.mocked(getBlogList).mockResolvedValue({
    status: "success",
    data: { blogs: [], pageBean: { pageNum: 2, pageSize: 20 }, total: 41 },
  });
  vi.mocked(hasBlogRoles).mockResolvedValue({ status: "unauthenticated", message: "请登录" });

  render(
    await BlogPage({ searchParams: Promise.resolve({ orderBy: "asc", content: "猫", page: "2" }) })
  );

  expect(getBlogList).toHaveBeenCalledExactlyOnceWith(2, 20, { orderBy: "asc", content: "猫" });
  const pagination = within(screen.getByRole("navigation", { name: "文章分页" }));
  expect(pagination.getByRole("link", { name: "上一页" })).toHaveAttribute(
    "href",
    "/blog?orderBy=asc&content=%E7%8C%AB"
  );
  expect(pagination.getByRole("link", { name: "下一页" })).toHaveAttribute(
    "href",
    "/blog?orderBy=asc&content=%E7%8C%AB&page=3"
  );
  fireEvent.click(screen.getByRole("button", { name: "清空输入" }));
  expect(replace).toHaveBeenCalledExactlyOnceWith("/blog?orderBy=asc", { scroll: false });
});
