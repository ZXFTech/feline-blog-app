import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdjacentBlogs from "@/components/Blog/AdjacentBlogs";
import BlogOperationBar from "@/components/Blog/BlogOperationBar";
import { favoriteBlog, getAdjacentBlogs, likeBlog } from "@/db/blogAction";

vi.mock("@/db/blogAction", () => ({
  favoriteBlog: vi.fn(),
  getAdjacentBlogs: vi.fn(),
  likeBlog: vi.fn(),
}));

describe("public blog interactions", () => {
  beforeEach(() => vi.resetAllMocks());

  it("keeps the server-confirmed counts and prevents duplicate interaction requests", async () => {
    let finish: ((value: Awaited<ReturnType<typeof likeBlog>>) => void) | undefined;
    vi.mocked(likeBlog).mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );

    render(<BlogOperationBar id={1} likes={2} favorite={1} isLiked={false} isFavorite={false} />);
    const like = screen.getByRole("button", { name: "点赞", pressed: false });
    fireEvent.click(like);
    fireEvent.click(like);
    expect(like).toHaveAttribute("aria-busy", "true");
    expect(likeBlog).toHaveBeenCalledExactlyOnceWith(1, true);
    expect(like).toHaveTextContent("2");
    expect(screen.getAllByRole("button")).toHaveLength(2);

    await act(async () => finish?.({ status: "success", data: { enabled: true, count: 4 } }));
    expect(screen.getByRole("button", { name: "点赞", pressed: true })).toHaveTextContent("4");
    expect(screen.getByRole("status")).toHaveTextContent("已点赞");
  });

  it("reports the exact failed action and offers a sign-in path when required", async () => {
    vi.mocked(likeBlog).mockRejectedValueOnce(new Error("private failure"));
    vi.mocked(favoriteBlog).mockResolvedValueOnce({ status: "unauthenticated", message: "请登录" });

    render(<BlogOperationBar id={1} likes={2} favorite={1} isLiked isFavorite={false} />);
    fireEvent.click(screen.getByRole("button", { name: "点赞", pressed: true }));
    expect(await screen.findByRole("alert")).toHaveTextContent("取消点赞失败");
    expect(screen.queryByText("private failure")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "收藏", pressed: false }));
    expect(await screen.findByRole("link", { name: "登录" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("alert")).toHaveTextContent("请登录后收藏。");
  });

  it("keeps loading and request failure separate from the chronological boundary", async () => {
    vi.mocked(getAdjacentBlogs)
      .mockResolvedValueOnce({ status: "temporary_failure", message: "internal failure" })
      .mockResolvedValueOnce({
        status: "success",
        data: { prev: null, next: { title: "后来的文章", id: 8, createdAt: new Date() } },
      });

    render(<AdjacentBlogs id={7} />);
    expect(screen.getByRole("status")).toHaveTextContent("正在读取相邻文章");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();

    expect(await screen.findByRole("alert")).toHaveTextContent("暂时无法读取相邻文章");
    expect(screen.queryByText("没有更早的文章")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "重新读取相邻文章" }));

    expect(await screen.findByRole("link", { name: "较新文章：后来的文章" })).toHaveAttribute(
      "href",
      "/blog/8"
    );
    expect(screen.getByText("没有更早的文章")).toBeVisible();
  });
});
