import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SaasTodoPage from "@/app/saas/todo/page";
import { getTodoList } from "@/db/todoAction";
import { requireAuth } from "@/lib/auth/userAuth";

vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({
      "x-feline-pathname": "/saas/todo",
      "x-feline-saas-search": "?finished=false&unrelated=ignored",
    }),
}));
vi.mock("next/navigation", () => ({
  redirect: (href: string) => {
    throw new Error(href);
  },
}));
vi.mock("@/lib/auth/userAuth", () => ({ requireAuth: vi.fn(), canManageBlog: () => false }));
vi.mock("@/db/todoAction", () => ({ getTodoList: vi.fn() }));
vi.mock("@/app/todo/TodoList", () => ({ default: () => <p>待办列表</p> }));

const member = {
  status: "success" as const,
  data: {
    id: "member",
    username: "member",
    email: "member@example.test",
    avatar: null,
    role: "USER" as const,
    authMode: "sdk" as const,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  },
};

describe("SaaS todo list", () => {
  beforeEach(() => vi.resetAllMocks());

  it("requires login and keeps the status filter in the return URL", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ status: "unauthenticated", message: "请登录" });

    await expect(
      SaasTodoPage({ searchParams: Promise.resolve({ finished: "false" }) })
    ).rejects.toThrow("/login?returnTo=%2Fsaas%2Ftodo%3Ffinished%3Dfalse");
    expect(getTodoList).not.toHaveBeenCalled();
  });

  it("uses the usual todo reader for a signed-in member", async () => {
    vi.mocked(requireAuth).mockResolvedValue(member);
    vi.mocked(getTodoList).mockResolvedValue({
      status: "success",
      data: { todoList: [], total: 0, finished: 0 },
    });

    render(
      await SaasTodoPage({
        searchParams: Promise.resolve({ orderBy: "asc", finished: "false", content: "发布" }),
      })
    );

    expect(screen.getByText("待办列表")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "待办" })).toHaveAttribute("aria-current", "page");
    expect(getTodoList).toHaveBeenCalledWith({ orderBy: "asc", finished: false, content: "发布" });
  });

  it("keeps retry links and filters in the SaaS list", async () => {
    vi.mocked(requireAuth).mockResolvedValue(member);
    vi.mocked(getTodoList).mockResolvedValue({
      status: "temporary_failure",
      message: "暂时无法读取待办",
    });

    render(
      await SaasTodoPage({ searchParams: Promise.resolve({ content: "发布", finished: "false" }) })
    );

    const retry = screen.getByRole<HTMLButtonElement>("button", { name: "重试" });
    expect(retry.form).toHaveAttribute("action", "/saas/todo");
    expect(retry.form && Object.fromEntries(new FormData(retry.form))).toEqual({
      content: "发布",
      finished: "false",
    });
  });
});
