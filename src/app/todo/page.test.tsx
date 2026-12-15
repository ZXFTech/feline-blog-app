import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TodoLoading from "./loading";
import TodoPage from "./page";

const actions = vi.hoisted(() => ({ getTodoList: vi.fn() }));
vi.mock("@/db/todoAction", () => actions);
vi.mock("./TodoList", () => ({ default: () => null }));

describe("todo access and read recovery", () => {
  beforeEach(() => vi.resetAllMocks());

  it("uses a static skeleton with a screen-reader-only status and no interactive placeholders", () => {
    const { container } = render(<TodoLoading />);

    expect(screen.getByRole("heading", { name: "待办" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveClass("sr-only");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(container.querySelector('[aria-busy="true"] [aria-hidden="true"]')).toBeInTheDocument();
  });

  it("offers sign-in with the return path for an anonymous visit", async () => {
    actions.getTodoList.mockResolvedValue({ status: "unauthenticated", message: "请登录" });
    render(await TodoPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("link", { name: "前往登录" })).toHaveAttribute(
      "href",
      "/login?returnTo=%2Ftodo"
    );
  });

  it("preserves filters when retrying after a temporary read failure", async () => {
    actions.getTodoList.mockResolvedValue({
      status: "temporary_failure",
      message: "暂时无法读取待办",
    });
    render(
      await TodoPage({ searchParams: Promise.resolve({ content: "发布", finished: "false" }) })
    );

    expect(screen.getByRole("alert")).toHaveTextContent("暂时无法读取待办");
    const retry = screen.getByRole<HTMLButtonElement>("button", { name: "重试" });
    expect(retry.form).toHaveAttribute("action", "/todo");
    expect(retry.form && new FormData(retry.form).get("content")).toBe("发布");
    expect(retry.form && new FormData(retry.form).get("finished")).toBe("false");
  });

  it("offers a reset instead of retrying invalid filters", async () => {
    actions.getTodoList.mockResolvedValue({
      status: "invalid_input",
      message: "排序参数无效",
    });
    render(await TodoPage({ searchParams: Promise.resolve({ orderBy: "asc" }) }));

    expect(screen.getByRole("alert")).toHaveTextContent("排序参数无效");
    expect(screen.getByRole("link", { name: "重置筛选" })).toHaveAttribute("href", "/todo");
    expect(screen.queryByRole("button", { name: "重试" })).not.toBeInTheDocument();
  });
});
