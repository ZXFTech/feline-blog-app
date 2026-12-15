import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ChecklistsPage from "@/app/checklists/page";
import SaasChecklistsPage from "@/app/saas/checklists/page";

const mocks = vi.hoisted(() => ({
  getChecklists: vi.fn(),
  requireSaasSession: vi.fn(),
}));

vi.mock("@/db/checklistAction", () => ({
  getChecklists: mocks.getChecklists,
}));

vi.mock("@/app/saas/_lib/session", () => ({
  requireSaasSession: mocks.requireSaasSession,
}));

vi.mock("@/lib/auth/userAuth", () => ({
  canManageBlog: (role: string) => role === "ROOT",
}));

vi.mock("@/components/AppStatus", () => ({
  BusinessMaintenanceState: () => <p role="alert">业务维护中</p>,
}));

vi.mock("@/components/Content", () => ({
  default: ({
    children,
    rightSideBar,
  }: {
    children: React.ReactNode;
    rightSideBar?: React.ReactNode;
  }) => (
    <div>
      {children}
      {rightSideBar}
    </div>
  ),
}));

vi.mock("@/components/Checklist/ChecklistListFilters", () => ({
  ChecklistListFilters: () => <div>清单筛选</div>,
  ChecklistResetFilters: () => <button type="button">重置筛选</button>,
}));

vi.mock("@/components/Checklist/ChecklistListSearch", () => ({
  ChecklistListSearchProvider: ({ children }: { children: React.ReactNode }) => children,
  ChecklistListResults: ({ children }: { children: React.ReactNode }) => children,
}));

describe("ChecklistsPage empty states", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireSaasSession.mockResolvedValue({ status: "success", data: { role: "USER" } });
    mocks.getChecklists.mockResolvedValue({
      status: "success",
      data: {
        items: [],
        nextCursor: null,
        asOf: "2026-09-23T00:00:00.000Z",
        serverNow: "2026-09-23T00:00:00.000Z",
      },
    });
  });

  it("offers to reset an empty expired checklist view", async () => {
    render(
      await ChecklistsPage({
        searchParams: Promise.resolve({ expiry: "expired", confirmation: "confirmed" }),
      })
    );

    expect(screen.getByRole("heading", { name: "没有符合条件的清单" })).toBeVisible();
    expect(screen.getByRole("button", { name: "重置筛选" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "创建清单" })).not.toBeInTheDocument();
  });

  it("keeps only the header action when the default list is empty", async () => {
    render(await ChecklistsPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("heading", { name: "还没有未过期的清单" })).toBeVisible();
    expect(screen.getByRole("link", { name: "新建清单" })).toHaveAttribute(
      "href",
      "/checklists/new"
    );
    expect(screen.queryByRole("link", { name: "创建清单" })).not.toBeInTheDocument();
  });

  it("hides restricted actions and filters during login or permission recovery", async () => {
    mocks.getChecklists.mockResolvedValue({ status: "unauthenticated", message: "请登录" });
    render(await ChecklistsPage({ searchParams: Promise.resolve({}) }));

    expect(screen.getByRole("link", { name: "前往登录" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "新建清单" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "回收站" })).not.toBeInTheDocument();
    expect(screen.queryByText("清单筛选")).not.toBeInTheDocument();
  });

  it("checks the SaaS session before requesting the shared list", async () => {
    mocks.requireSaasSession.mockRejectedValueOnce(new Error("SaaS sign-in redirect"));

    await expect(SaasChecklistsPage({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      "SaaS sign-in redirect"
    );
    expect(mocks.getChecklists).not.toHaveBeenCalled();
  });

  it("retries with the active filters inside the SaaS list", async () => {
    mocks.getChecklists.mockResolvedValueOnce({ status: "temporary_failure", message: "读取失败" });
    const params = { expiry: "expired", confirmation: "confirmed", q: "sample" };

    render(await SaasChecklistsPage({ searchParams: Promise.resolve(params) }));

    expect(mocks.getChecklists).toHaveBeenCalledWith(params);
    expect(screen.getByRole("link", { name: "清单管理" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "重试" })).toHaveAttribute(
      "href",
      "/saas/checklists?expiry=expired&confirmation=confirmed&q=sample"
    );
  });
});
