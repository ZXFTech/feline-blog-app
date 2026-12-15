import { act, configure, fireEvent, getConfig, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { PublicConfig, SafeSession } from "@user-center/next-better-auth/public";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  AuthActionButton,
  SdkControls,
  SdkSessionCheck,
  SessionActions,
} from "@/components/Auth/SdkAuth";
import { AUTH_SLOW_FEEDBACK_MS, AuthRequestError } from "@/lib/auth/sdk/client-feedback";

const sdk = vi.hoisted(() => ({
  startLogin:
    vi.fn<(signal: AbortSignal, input?: { returnTo?: string }) => Promise<{ url: string }>>(),
  getSession: vi.fn<(signal: AbortSignal) => Promise<SafeSession | null>>(),
  signOut: vi.fn<(signal: AbortSignal) => Promise<void>>(),
}));
vi.mock("@/lib/auth/sdk/client-feedback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/sdk/client-feedback")>()),
  createAuthFeedbackClient: () => sdk,
}));

const publicConfig: PublicConfig = {
  schemaVersion: 1,
  issuer: "https://center.example.test",
  canonicalIssuer: "https://center.example.test",
  platformOrigin: "https://blog.example.test",
  centerOrigin: "https://center.example.test",
  clientId: "test-blog",
  providerId: "test-provider",
  authBasePath: "/api/auth",
  callbackUrl: "https://blog.example.test/api/auth/callback/test-provider",
  discoveryUrl: "https://center.example.test/.well-known/openid-configuration",
  cookiePrefix: "test-blog",
  clientSecretEnv: "TEST_CLIENT_SECRET",
  sessionSecretEnv: "TEST_SESSION_SECRET",
  returnTo: {
    fallback: "/profile",
    allowedPaths: ["/profile", "/blog/drafts"],
    allowedPathPrefixes: [],
    allowedQueryKeys: [],
  },
  errorPath: "/auth/error",
};

const validSession: SafeSession = {
  user: { id: "test-account", name: "Reader", email: "reader@example.test", emailVerified: true },
  expiresAt: "2026-12-09T00:00:00.000Z",
};

beforeEach(() => {
  sdk.startLogin.mockReset();
  sdk.getSession.mockReset();
  sdk.signOut.mockReset();
});

const defaultAsyncWrapper = getConfig().asyncWrapper;

afterEach(() => configure({ asyncWrapper: defaultAsyncWrapper }));

function timedUser() {
  vi.useFakeTimers();
  // Testing Library's default async wrapper only recognizes Jest fake timers.
  configure({ asyncWrapper: async (callback) => act(callback) });
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

it("shows an unconfirmed logout without automatically retrying", async () => {
  const action = vi.fn().mockRejectedValue(new Error("SIGN_OUT_UNCONFIRMED"));
  render(<AuthActionButton label="退出当前平台" onAction={action} />);
  await userEvent.click(screen.getByRole("button", { name: "退出当前平台" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("退出尚未确认");
  expect(action).toHaveBeenCalledTimes(1);
});

it("serializes session actions and keeps an unconfirmed logout visible when checks fail", async () => {
  const user = userEvent.setup();
  const sessionCheck = Promise.withResolvers<SafeSession | null>();
  const signOut = Promise.withResolvers<void>();
  sdk.getSession.mockResolvedValueOnce(validSession).mockReturnValueOnce(sessionCheck.promise);
  sdk.signOut.mockReturnValueOnce(signOut.promise);
  render(<SdkControls config={publicConfig} mode="logout" layout="inline" />);

  const check = screen.getByRole("button", { name: "检查会话状态" });
  const exit = screen.getByRole("button", { name: "退出当前平台" });
  await user.click(check);
  expect(screen.getByRole("status")).toHaveTextContent("当前平台会话仍有效。");
  await user.click(exit);
  expect(screen.getByRole("status")).toHaveTextContent("正在退出当前平台");
  expect(screen.getByRole("status")).toHaveClass("sr-only");
  expect(exit).toHaveAttribute("aria-busy", "true");
  expect(check).not.toHaveAttribute("aria-busy", "true");
  expect(exit).toHaveFocus();
  await user.keyboard("{Enter}");
  await user.tab();
  expect(check).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(sdk.signOut).toHaveBeenCalledTimes(1);
  expect(sdk.getSession).toHaveBeenCalledTimes(1);

  await act(async () => signOut.reject(new Error("SIGN_OUT_UNCONFIRMED")));
  expect(screen.getByRole("alert")).toHaveTextContent("退出尚未确认，请主动检查会话状态。");
  expect(exit).toHaveAttribute("aria-disabled", "true");
  expect(sdk.getSession).toHaveBeenCalledTimes(1);

  await user.keyboard("{Enter}{Enter}");
  expect(sdk.getSession).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("status")).toHaveTextContent("正在检查会话状态");
  expect(screen.getByRole("status")).toHaveClass("sr-only");
  expect(screen.getByRole("alert")).toHaveTextContent("退出尚未确认");
  expect(check).toHaveAttribute("aria-busy", "true");
  expect(exit).toHaveAttribute("aria-disabled", "true");
  expect(check).toHaveFocus();

  await act(async () => sessionCheck.reject(new Error("offline")));
  expect(screen.getByRole("alert")).toHaveTextContent("退出尚未确认");
  expect(screen.getByRole("alert")).toHaveTextContent("暂时无法检查会话，请重新检查。");
  expect(check).toHaveFocus();

  sdk.getSession.mockResolvedValueOnce(validSession);
  await user.keyboard("{Enter}");
  expect(screen.getByRole("status")).toHaveTextContent("当前平台会话仍有效。");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(exit).not.toHaveAttribute("aria-disabled", "true");
  expect(sdk.signOut).toHaveBeenCalledTimes(1);
});

it("offers a read-only recovery and keeps confirmed absence visible on the current screen", async () => {
  const originalUrl = window.location.href;
  sdk.getSession
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(validSession)
    .mockResolvedValueOnce(null);
  render(<SdkSessionCheck config={publicConfig} />);
  expect(sdk.getSession).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "退出当前平台" })).not.toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("退出尚未确认");
  const check = screen.getByRole("button", { name: "检查会话状态" });
  await userEvent.click(check);
  expect(screen.getByRole("alert")).toHaveTextContent("退出尚未确认");
  expect(screen.queryByRole("link", { name: "账号与安全" })).not.toBeInTheDocument();
  await userEvent.click(check);
  expect(screen.getByRole("status")).toHaveTextContent("当前平台会话仍有效。");
  expect(screen.getByRole("link", { name: "账号与安全" })).toHaveAttribute("href", "/profile");
  expect(screen.queryByRole("link", { name: "前往登录" })).not.toBeInTheDocument();
  await userEvent.click(check);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("当前平台已没有有效会话。");
  expect(screen.getByRole("link", { name: "前往登录" })).toHaveAttribute("href", "/login");
  expect(window.location.href).toBe(originalUrl);
  expect(sdk.signOut).not.toHaveBeenCalled();
});

it("shows request progress on the login button and permits an explicit retry after failure", async () => {
  const user = timedUser();
  const login = Promise.withResolvers<{ url: string }>();
  sdk.startLogin.mockReturnValueOnce(login.promise).mockRejectedValueOnce(new Error("offline"));
  try {
    render(
      <SdkControls
        config={publicConfig}
        returnTo="/profile"
        secondaryActions={<a href="/profile">账号与安全</a>}
      />
    );
    const button = screen.getByRole("button", { name: "使用用户中心登录" });
    const account = screen.getByRole("link", { name: "账号与安全" });
    expect(button.parentElement).toBe(account.parentElement);
    expect(button).toHaveTextContent("使用用户中心登录");
    expect(button.querySelector("[data-slot='button-loading-icon'], svg")).toBeNull();
    await user.click(button);
    expect(button).toHaveAccessibleName("正在获取登录地址…");
    expect(button).toHaveTextContent("正在获取登录地址…");
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector("svg[aria-hidden='true']")).toHaveClass("animate-spin");
    expect(button).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(sdk.startLogin).toHaveBeenCalledExactlyOnceWith(expect.any(AbortSignal), {
      returnTo: "/profile",
    });

    await act(async () => vi.advanceTimersByTimeAsync(AUTH_SLOW_FEEDBACK_MS + 1_000));
    expect(button).toHaveAccessibleName("正在获取登录地址…");
    expect(button).toHaveTextContent("正在获取登录地址…");
    await user.click(button);
    expect(sdk.startLogin).toHaveBeenCalledTimes(1);

    account.focus();
    await act(async () => login.reject(new Error("LOGIN_UNAVAILABLE")));
    expect(screen.getByRole("alert")).toHaveTextContent("暂时无法打开用户中心登录");
    expect(account).toHaveFocus();
    expect(button).toHaveAccessibleName("使用用户中心登录");
    expect(button).not.toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("aria-busy", "true");
    expect(button.querySelector("[data-slot='button-loading-icon'], svg")).toBeNull();
    expect(sdk.startLogin).toHaveBeenCalledTimes(1);
    await user.click(button);
    expect(sdk.startLogin).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});

it("shows the login cooldown on the button and restores it without resending the request", async () => {
  const user = timedUser();
  sdk.startLogin.mockRejectedValueOnce(new AuthRequestError(429, Date.now() + 5_000));
  try {
    render(<SdkControls config={publicConfig} />);
    const button = screen.getByRole("button", { name: "使用用户中心登录" });
    await user.click(button);
    expect(button).toHaveAccessibleName("等待重试");
    expect(button).toHaveTextContent("等待重试");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("请等待 5 秒后重试。");
    await user.keyboard("{Enter}");
    expect(sdk.startLogin).toHaveBeenCalledTimes(1);

    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    expect(button).toHaveAccessibleName("使用用户中心登录");
    expect(button).not.toHaveAttribute("aria-disabled", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(sdk.startLogin).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("honors logout Retry-After while leaving session reads available", async () => {
  vi.useFakeTimers();
  sdk.signOut.mockRejectedValueOnce(new AuthRequestError(429, Date.now() + 5_000));
  sdk.getSession.mockResolvedValueOnce(validSession);
  try {
    render(<SdkControls config={publicConfig} mode="logout" />);
    const exit = screen.getByRole("button", { name: "退出当前平台" });
    const check = screen.getByRole("button", { name: "检查会话状态" });
    await act(async () => fireEvent.click(exit));
    expect(screen.getByRole("alert")).toHaveTextContent("退出请求过于频繁。请等待 5 秒后重试。");
    expect(exit).toHaveAttribute("aria-disabled", "true");
    expect(check).not.toHaveAttribute("aria-disabled", "true");
    await act(async () => fireEvent.click(check));
    expect(screen.getByRole("status")).toHaveTextContent("当前平台会话仍有效。");
    expect(screen.getByRole("alert")).toHaveTextContent("退出请求过于频繁。请等待 5 秒后重试。");
    expect(exit).toHaveAttribute("aria-disabled", "true");
    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    expect(exit).not.toHaveAttribute("aria-disabled", "true");
    expect(sdk.signOut).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("aborts a replaced login and shows browser handoff progress until history restores the page", async () => {
  const user = timedUser();
  const originalUrl = window.location.href;
  const oldLogin = Promise.withResolvers<{ url: string }>();
  const currentLogin = Promise.withResolvers<{ url: string }>();
  sdk.startLogin.mockReturnValueOnce(oldLogin.promise).mockReturnValueOnce(currentLogin.promise);
  try {
    const { rerender } = render(<SdkControls config={publicConfig} returnTo="/profile" />);
    await user.click(screen.getByRole("button", { name: "使用用户中心登录" }));

    rerender(<SdkControls config={publicConfig} returnTo="/blog/drafts" />);
    expect(sdk.startLogin.mock.calls[0][0].aborted).toBe(true);
    const currentButton = screen.getByRole("button", { name: "使用用户中心登录" });
    await user.click(currentButton);
    await act(async () => oldLogin.resolve({ url: "#expired-login" }));
    expect(window.location.href).toBe(originalUrl);
    expect(currentButton).toHaveAccessibleName("正在获取登录地址…");
    expect(sdk.startLogin).toHaveBeenLastCalledWith(expect.any(AbortSignal), {
      returnTo: "/blog/drafts",
    });

    await act(async () => currentLogin.resolve({ url: "#active-login" }));
    expect(window.location.hash).toBe("#active-login");
    expect(currentButton).toHaveAccessibleName("正在前往用户中心…");
    expect(currentButton).toHaveTextContent("正在前往用户中心…");
    expect(currentButton).toHaveAttribute("aria-busy", "true");
    await user.click(currentButton);

    await act(async () => vi.advanceTimersByTimeAsync(9_999));
    expect(currentButton).toHaveAccessibleName("正在前往用户中心…");
    expect(screen.queryByRole("button", { name: "重新打开登录页" })).not.toBeInTheDocument();
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(currentButton).toHaveAccessibleName("用户中心尚未打开");
    expect(currentButton).toHaveTextContent("用户中心尚未打开");
    expect(screen.getByRole("button", { name: "重新打开登录页" })).toBeEnabled();
    await user.click(currentButton);
    expect(sdk.startLogin).toHaveBeenCalledTimes(2);

    act(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    expect(currentButton).toHaveAccessibleName("使用用户中心登录");
    expect(currentButton).not.toHaveAttribute("aria-disabled", "true");
    expect(currentButton).not.toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("button", { name: "重新打开登录页" })).not.toBeInTheDocument();
  } finally {
    window.history.replaceState(null, "", originalUrl);
    vi.useRealTimers();
  }
});

it("offers a fresh navigation when a confirmed logout handoff stalls without repeating the write", async () => {
  vi.useFakeTimers();
  const originalUrl = window.location.href;
  const signOut = vi.fn().mockResolvedValue({ session: "absent", redirectTo: "#pending-logout" });
  const checkSession = vi.fn();
  try {
    render(<SessionActions signOut={signOut} checkSession={checkSession} />);
    const exit = screen.getByRole("button", { name: "退出当前平台" });
    const check = screen.getByRole("button", { name: "检查会话状态" });
    await act(async () => fireEvent.click(exit));
    expect(screen.getByRole("status")).toHaveTextContent("已退出当前平台，正在打开登录页");
    expect(screen.getByRole("status")).toHaveClass("sr-only");
    expect(screen.queryByRole("link", { name: "前往登录" })).not.toBeInTheDocument();
    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.getByRole("status")).toHaveTextContent("登录页尚未打开");
    expect(screen.getByRole("status")).not.toHaveClass("sr-only");
    expect(screen.getByRole("link", { name: "前往登录" })).toHaveAttribute("href", "/login");
    fireEvent.click(exit);
    fireEvent.click(check);
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(checkSession).not.toHaveBeenCalled();
  } finally {
    window.history.replaceState(null, "", originalUrl);
    vi.useRealTimers();
  }
});

it("marks a logout interrupted by history navigation as unconfirmed on restore", async () => {
  const pending = Promise.withResolvers<void>();
  sdk.signOut.mockReturnValueOnce(pending.promise);
  render(<SdkControls config={publicConfig} mode="logout" />);
  const exit = screen.getByRole("button", { name: "退出当前平台" });
  const check = screen.getByRole("button", { name: "检查会话状态" });
  await userEvent.click(exit);
  act(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  expect(sdk.signOut.mock.calls[0][0].aborted).toBe(true);
  expect(exit).toHaveAttribute("aria-disabled", "true");
  expect(check).not.toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("alert")).toHaveTextContent("退出尚未确认");
  await act(async () => pending.resolve());
  expect(screen.getByRole("alert")).toHaveTextContent("退出尚未确认");
});
