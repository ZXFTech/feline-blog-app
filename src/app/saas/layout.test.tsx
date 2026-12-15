import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import SaasLayout from "@/app/saas/layout";
import SaasPage from "@/app/saas/page";
import { requireAuth, type CurrentUser } from "@/lib/auth/userAuth";

function signedInUser(role: CurrentUser["role"]): CurrentUser {
  return {
    id: "member-1",
    username: "member",
    email: "member@example.test",
    role,
    avatar: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    authMode: "sdk",
  };
}

const request = vi.hoisted(() => ({ pathname: "/saas", search: "" }));
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({
      "x-feline-pathname": request.pathname,
      "x-feline-saas-search": request.search,
    }),
}));
vi.mock("next/navigation", () => ({
  redirect: (target: string) => {
    throw new Error(target);
  },
}));
vi.mock("@/lib/auth/userAuth", () => ({
  requireAuth: vi.fn(),
  canManageBlog: (role: CurrentUser["role"]) => role === "ROOT",
}));
vi.mock("@/components/AppStatus", () => ({
  BusinessMaintenanceState: () => <main>业务维护中</main>,
}));

describe("SaaS session boundary", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    request.pathname = "/saas";
    request.search = "";
  });

  it("requires login before redirecting from the root", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ status: "unauthenticated", message: "请登录" });
    await expect(SaasPage()).rejects.toThrow("/login?returnTo=%2Fsaas");
  });

  it.each([
    ["ROOT", "/saas/blog"],
    ["USER", "/saas/checklists"],
  ] as const)("opens an available management section for %s", async (role, destination) => {
    vi.mocked(requireAuth).mockResolvedValue({ status: "success", data: signedInUser(role) });
    await expect(SaasPage()).rejects.toThrow(destination);
  });

  it.each([
    [
      "/saas/checklists",
      "?expiry=expired&confirmation=partial&q=sample&cursor=stale&next=https://outside.example",
      "/saas/checklists?expiry=expired&confirmation=partial&q=sample",
    ],
    [
      "/saas/todo",
      "?content=sample&orderBy=asc&finished=false&next=https://outside.example",
      "/saas/todo?content=sample&orderBy=asc&finished=false",
    ],
  ])("returns after signing in to %s with its filters", async (pathname, search, expected) => {
    vi.mocked(requireAuth).mockResolvedValue({ status: "unauthenticated", message: "请登录" });
    request.pathname = pathname;
    request.search = search;
    await expect(SaasLayout({ children: <div>后台</div> })).rejects.toThrow(
      `/login?${new URLSearchParams({ returnTo: expected })}`
    );
  });

  it("preserves only the local management query when requesting login", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ status: "unauthenticated", message: "请登录" });
    request.pathname = "/saas/blog/drafts";
    request.search = "?page=2&next=https://outside.example";
    await expect(SaasLayout({ children: <div>后台</div> })).rejects.toThrow(
      "/login?returnTo=%2Fsaas%2Fblog%2Fdrafts%3Fpage%3D2"
    );
  });

  it("preserves the article title filter in the management login target", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ status: "unauthenticated", message: "请登录" });
    request.pathname = "/saas/blog";
    request.search = "?page=2&q=sample&next=https://outside.example";

    await expect(SaasLayout({ children: <div>后台</div> })).rejects.toThrow(
      "/login?returnTo=%2Fsaas%2Fblog%3Fpage%3D2%26q%3Dsample"
    );
  });

  it("shows maintenance when the session cannot be verified", async () => {
    vi.mocked(requireAuth).mockResolvedValue({ status: "temporary_failure", message: "连接失败" });
    render(await SaasLayout({ children: <div>后台</div> }));
    expect(screen.getByRole("main")).toHaveTextContent("业务维护中");
    expect(screen.queryByText("后台")).not.toBeInTheDocument();
  });
});
