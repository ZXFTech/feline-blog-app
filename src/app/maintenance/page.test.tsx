import { render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import AuthProviders, { type CtxUser } from "@/providers/AuthProviders";
import Maintenance from "./page";

const ready = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/sdk/business", () => ({ assertBusinessReady: ready }));
vi.mock("next/navigation", () => ({ usePathname: () => "/maintenance" }));

const activeUser: CtxUser = {
  id: "user-1",
  username: "猫猫",
  email: "cat@example.com",
  role: "USER",
};

beforeEach(() => {
  ready.mockReset();
});

it("shows that the site is available and links home when business is ready", async () => {
  ready.mockResolvedValue(undefined);
  render(await Maintenance());

  expect(screen.getByRole("heading", { name: "业务可用" })).toBeVisible();
  expect(screen.getByRole("link", { name: "返回首页" })).toHaveAttribute("href", "/");
});

it.each(["INITIALIZATION_PENDING", "private driver error"])(
  "shows the login recovery to anonymous visitors when the readiness check rejects with %s",
  async (error) => {
    ready.mockRejectedValue(new Error(error));
    render(<AuthProviders initialUser={null}>{await Maintenance()}</AuthProviders>);

    expect(screen.getByRole("heading", { name: "业务维护中" })).toBeVisible();
    expect(screen.queryByText(error)).not.toBeInTheDocument();
    const actions = within(screen.getByRole("navigation", { name: "账号操作" }));
    expect(actions.getByRole("link", { name: "前往登录" })).toHaveAttribute("href", "/login");
    expect(actions.queryByRole("link", { name: "检查账号状态" })).not.toBeInTheDocument();
  }
);

it.each([false, true])(
  "only offers account recovery when identity is available (%s)",
  async (unavailable) => {
    ready.mockRejectedValue(new Error("INITIALIZATION_PENDING"));
    render(
      <AuthProviders initialUser={activeUser} initialUnavailable={unavailable}>
        {await Maintenance()}
      </AuthProviders>
    );
    const entry = screen.queryByRole("link", { name: "检查账号状态" });
    if (unavailable) expect(entry).not.toBeInTheDocument();
    else expect(entry).toHaveAttribute("href", "/profile");
  }
);
