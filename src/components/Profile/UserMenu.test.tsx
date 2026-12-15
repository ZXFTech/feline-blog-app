import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UserMenu } from "./UserMenu";

const { logout, retry, useAuth } = vi.hoisted(() => ({
  logout: vi.fn(),
  retry: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth,
}));

describe("UserMenu", () => {
  beforeEach(() => {
    logout.mockReset();
    retry.mockReset();
    useAuth.mockReset();
  });

  it("exits the current user when the username button is clicked", async () => {
    useAuth.mockReturnValue({ logout, user: { username: "猫猫" } });
    const user = userEvent.setup();

    render(<UserMenu />);
    await user.click(screen.getByRole("button", { name: /猫猫/ }));

    expect(logout).toHaveBeenCalledOnce();
  });

  it("shows the login link when there is no current user", () => {
    useAuth.mockReturnValue({ logout, user: null });

    const { rerender } = render(<UserMenu />);

    expect(screen.getByRole("link", { name: "登录" })).toHaveAttribute("href", "/login");
    rerender(<UserMenu currentPath="/login" />);
    expect(screen.queryByRole("link", { name: "登录" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "账号与安全" })).not.toBeInTheDocument();
  });

  it("leaves sign-out to the shared account flow on account pages", () => {
    useAuth.mockReturnValue({ logout, user: { username: "猫猫" } });
    const { rerender } = render(<UserMenu showSignOut={false} />);
    expect(screen.getByRole("link", { name: "账号与安全" })).toHaveAttribute("href", "/profile");
    expect(screen.queryByRole("button", { name: /退出/ })).not.toBeInTheDocument();

    rerender(<UserMenu showSignOut={false} currentPath="/profile" />);
    expect(screen.queryByRole("link", { name: "账号与安全" })).not.toBeInTheDocument();

    useAuth.mockReturnValue({ logout, user: null, authUnavailable: true, canSignOut: true });
    rerender(<UserMenu showSignOut={false} currentPath="/login" />);
    expect(screen.queryByRole("link", { name: "检查账号状态" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /退出|重新核验/ })).not.toBeInTheDocument();
  });

  it("shows the account link on the public showcase only for a known session", () => {
    useAuth.mockReturnValue({
      authEnabled: false,
      logout,
      user: null,
    });
    const { rerender } = render(<UserMenu currentPath="/album" />);
    expect(screen.queryByRole("link", { name: "账号与安全" })).not.toBeInTheDocument();
    expect(screen.queryByText("登录")).not.toBeInTheDocument();

    rerender(<UserMenu currentPath="/album" hasVerifiedSession />);
    expect(screen.getByRole("link", { name: "账号与安全" })).toHaveAttribute("href", "/profile");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("offers actual retry and logout actions during an identity outage", async () => {
    useAuth.mockReturnValue({ logout, retry, user: null, authUnavailable: true, canSignOut: true });
    render(<UserMenu />);
    await userEvent.click(screen.getByRole("button", { name: "重新核验" }));
    expect(retry).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "退出当前平台" }));
    expect(logout).toHaveBeenCalledOnce();
    expect(screen.queryByRole("link", { name: "重试或本地退出" })).not.toBeInTheDocument();
  });

  it("does not claim logout success or retry signout when confirmation fails", async () => {
    logout.mockRejectedValue(Error("SIGN_OUT_UNCONFIRMED"));
    useAuth.mockReturnValue({ logout, retry, user: null, authUnavailable: true, canSignOut: true });
    const { rerender } = render(<UserMenu />);
    await userEvent.click(screen.getByRole("button", { name: "退出当前平台" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("退出尚未确认");
    expect(logout).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "重新核验" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(logout).toHaveBeenCalledOnce();

    rerender(<UserMenu currentPath="/login" showSignOut={false} />);
    expect(screen.getByRole("link", { name: "检查会话状态" })).toHaveAttribute(
      "href",
      "/auth/error?code=SIGN_OUT_UNCONFIRMED"
    );
  });

  it("hands focus from failed logout to recovery and then to the verified sign-in state", async () => {
    const signedIn = { logout, retry, user: { username: "猫猫" }, canSignOut: true };
    useAuth.mockReturnValue(signedIn);
    logout.mockRejectedValueOnce(Error("SIGN_OUT_UNCONFIRMED"));
    const { rerender } = render(<UserMenu compact />);
    const user = userEvent.setup();

    const logoutButton = screen.getByRole("button", { name: /退出当前平台/ });
    expect(logoutButton.querySelector(".lucide-log-out")).toBeInTheDocument();
    logoutButton.focus();
    await user.keyboard("{Enter}");
    const failure = screen.getByRole("button", { name: "退出未确认" });
    expect(failure).toBeVisible();
    expect(failure).toHaveFocus();
    expect(screen.getByRole("alert")).toHaveTextContent("退出尚未确认");

    await user.keyboard("{Enter}");
    const recheckButton = await screen.findByRole("button", { name: "重新核验" });
    recheckButton.focus();
    await user.keyboard("{Enter}");
    useAuth.mockReturnValue({ ...signedIn, authUnavailable: true, authLoading: true });
    rerender(<UserMenu compact />);
    expect(recheckButton).toHaveAttribute("aria-disabled", "true");
    expect(recheckButton).toHaveAttribute("aria-busy", "true");
    expect(recheckButton).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "退出当前平台" })).toBeDisabled();
    expect(failure).toBeVisible();

    useAuth.mockReturnValue({ ...signedIn, authUnavailable: true, authLoading: false });
    rerender(<UserMenu compact />);
    expect(failure).toBeVisible();
    expect(recheckButton).toBeEnabled();

    useAuth.mockReturnValue({ ...signedIn, user: null });
    act(() => retry.mock.calls[0][0]());
    expect(screen.getByRole("link", { name: "登录" })).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears an unconfirmed logout and restores focus after a direct retry succeeds", async () => {
    const signedIn = { logout, retry, user: { username: "猫猫" }, canSignOut: true };
    useAuth.mockReturnValue(signedIn);
    logout.mockRejectedValueOnce(Error("SIGN_OUT_UNCONFIRMED"));
    const user = userEvent.setup();
    render(<UserMenu compact />);

    await user.click(screen.getByRole("button", { name: /退出当前平台/ }));
    await user.click(screen.getByRole("button", { name: "退出未确认" }));

    logout.mockImplementationOnce(async () => useAuth.mockReturnValue({ ...signedIn, user: null }));
    const retrySignOut = await screen.findByRole("button", { name: "退出当前平台" });
    retrySignOut.focus();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("link", { name: "登录" })).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps focus in the page when the user leaves the sign-out button during the request", async () => {
    let rejectLogout!: (error: Error) => void;
    logout.mockImplementationOnce(
      () =>
        new Promise<void>((_, reject) => {
          rejectLogout = reject;
        })
    );
    useAuth.mockReturnValue({ logout, retry, user: { username: "猫猫" }, canSignOut: true });
    const user = userEvent.setup();
    render(
      <>
        <UserMenu compact />
        <button>页面操作</button>
      </>
    );

    const signOut = screen.getByRole("button", { name: /退出当前平台/ });
    signOut.focus();
    await user.keyboard("{Enter}");
    expect(signOut).toHaveFocus();
    expect(signOut).toHaveAttribute("aria-busy", "true");
    await user.tab();
    const pageAction = screen.getByRole("button", { name: "页面操作" });
    expect(pageAction).toHaveFocus();

    await act(async () => rejectLogout(Error("SIGN_OUT_UNCONFIRMED")));
    expect(screen.getByRole("button", { name: "退出未确认" })).toBeVisible();
    expect(pageAction).toHaveFocus();
  });

  it("does not offer signout when its public configuration is unavailable", () => {
    useAuth.mockReturnValue({
      logout,
      retry,
      user: null,
      authUnavailable: true,
      canSignOut: false,
    });
    render(<UserMenu />);
    expect(screen.getByRole("alert")).toHaveTextContent("认证配置暂时不可用");
    expect(screen.queryByRole("button", { name: "退出当前平台" })).not.toBeInTheDocument();
  });
});
