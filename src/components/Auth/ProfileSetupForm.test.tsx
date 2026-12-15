import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { ProfileSetupForm } from "@/components/Auth/ProfileSetupForm";
import { AUTH_REQUEST_TIMEOUT_MS } from "@/lib/auth/sdk/client-feedback";

const original = { email: "old@example.test", emailDigest: "a".repeat(64) };
const updated = { email: "new@example.test", emailDigest: "b".repeat(64) };
const accountBinding = "c".repeat(64);
const savedProfile = { username: "Reader", contactEmail: original.email };
const failed = (status: number, code: string, headers?: HeadersInit) =>
  new Response(null, { status, headers: { "X-Auth-Code": code, ...headers } });
const snapshot = (data: object) => Response.json({ data });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole("textbox", { name: "博客昵称" }), "Reader");
  await user.click(screen.getByRole("checkbox"));
  await user.tab();
  expect(screen.getByRole("button", { name: "完成博客资料" })).toHaveFocus();
  await user.keyboard("{Enter}");
}

function submitWithFakeTimers() {
  fireEvent.change(screen.getByRole("textbox", { name: "博客昵称" }), {
    target: { value: "Reader" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  const save = screen.getByRole("button", { name: "完成博客资料" });
  const form = save.closest("form")!;
  save.focus();
  fireEvent.submit(form);
  return { save, form };
}

it("keeps a closed email confirmation recoverable until a successful read restores focus", async () => {
  const originalEmail = { email: "old@example.test", emailDigest: "a".repeat(64) };
  const updatedEmail = { email: "new@example.test", emailDigest: "b".repeat(64) };
  const failedRead = Promise.withResolvers<typeof originalEmail>();
  const successfulRead = Promise.withResolvers<typeof updatedEmail>();
  const read = vi
    .fn()
    .mockReturnValueOnce(failedRead.promise)
    .mockReturnValueOnce(successfulRead.promise);
  const submit = vi
    .fn()
    .mockResolvedValueOnce({ conflict: true })
    .mockResolvedValueOnce({ returnTo: "/profile" });

  function AccountConfirmation() {
    const [snapshot, setSnapshot] = useState(originalEmail);
    return (
      <ProfileSetupForm
        {...snapshot}
        action="confirm-email"
        emailDisclosure={{ initiallyOpen: true }}
        reloadProfile={async () => setSnapshot(await read())}
        submit={submit}
      />
    );
  }

  const user = userEvent.setup();
  render(<AccountConfirmation />);
  const summary = screen.getByText("重新确认联系邮箱");
  const disclosure = summary.closest("details");
  const checkbox = screen.getByRole("checkbox");
  const save = screen.getByRole("button", { name: "确认当前邮箱" });
  expect(disclosure).toHaveAttribute("open");

  await user.click(checkbox);
  await user.click(save);
  await user.click(summary);
  expect(disclosure).not.toHaveAttribute("open");
  expect(screen.getByRole("alert")).toBeVisible();
  const reload = screen.getByRole("button", { name: "重新读取资料" });
  reload.focus();
  await user.keyboard("{Enter}");
  expect(reload).toBeVisible();
  expect(reload).toHaveFocus();
  expect(reload).toHaveAttribute("aria-disabled", "true");
  await user.keyboard("{Enter}");
  expect(read).toHaveBeenCalledTimes(1);

  await act(async () => failedRead.reject(new Error("read failed")));
  expect(screen.getByRole("alert")).toHaveTextContent("暂时无法重新读取资料，请重试。");
  expect(reload).toHaveFocus();
  expect(reload).not.toHaveAttribute("aria-disabled", "true");
  expect(disclosure).not.toHaveAttribute("open");

  await user.keyboard("{Enter}");
  expect(read).toHaveBeenCalledTimes(2);
  expect(reload).toHaveFocus();
  await act(async () => successfulRead.resolve(updatedEmail));
  await waitFor(() => expect(checkbox).toHaveFocus());
  expect(disclosure).toHaveAttribute("open");
  expect(screen.getByText(updatedEmail.email)).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(checkbox).not.toBeChecked();
  expect(save).toBeDisabled();

  await user.keyboard(" ");
  await user.tab();
  await user.keyboard("{Enter}");
  expect(submit).toHaveBeenLastCalledWith({
    action: "confirm-email",
    emailConfirmed: true,
    emailSnapshotDigest: updatedEmail.emailDigest,
  });
  expect(screen.getByRole("status")).toBeVisible();
  expect(disclosure).not.toHaveAttribute("open");
  expect(summary).toHaveFocus();
  expect(checkbox).not.toBeChecked();
});

it("validates nickname length and requires explicit email confirmation without submitting identity", async () => {
  const submit = vi.fn().mockResolvedValue({ returnTo: "/profile" });
  const user = userEvent.setup();
  render(<ProfileSetupForm {...original} submit={submit} />);
  const nickname = screen.getByRole("textbox", { name: "博客昵称" });
  const save = screen.getByRole("button", { name: "完成博客资料" });
  expect(save).toBeDisabled();
  fireEvent.change(nickname, { target: { value: "a".repeat(65) } });
  expect(nickname).toHaveAttribute("aria-invalid", "true");
  expect(nickname).toHaveAccessibleDescription("博客昵称最多 64 个字符。");
  const username = "🐈".repeat(64);
  fireEvent.change(nickname, { target: { value: username } });
  expect(nickname).not.toHaveAttribute("aria-invalid");
  expect(save).toBeDisabled();
  await user.click(screen.getByRole("checkbox"));
  await user.click(save);
  expect(submit).toHaveBeenCalledWith({
    action: "complete-profile",
    username,
    emailConfirmed: true,
    emailSnapshotDigest: original.emailDigest,
  });
  expect(screen.getByRole("status")).toHaveTextContent("本地演示");
});

it("uses the surrounding email display when requested and submits only the confirmation", async () => {
  const submit = vi.fn().mockResolvedValue({ returnTo: "/profile" });
  const user = userEvent.setup();
  render(
    <ProfileSetupForm {...original} action="confirm-email" showEmail={false} submit={submit} />
  );
  expect(screen.queryByText(original.email)).not.toBeInTheDocument();
  const confirm = screen.getByRole("button", { name: "确认当前邮箱" });
  expect(confirm).toBeDisabled();
  await user.tab();
  expect(screen.getByRole("checkbox")).toHaveFocus();
  await user.keyboard(" ");
  await user.tab();
  await user.keyboard("{Enter}");
  expect(submit).toHaveBeenCalledWith({
    action: "confirm-email",
    emailConfirmed: true,
    emailSnapshotDigest: original.emailDigest,
  });
});

it("applies a verified production confirmation in place and focuses the disclosure summary", async () => {
  const request = vi.fn().mockResolvedValue(
    snapshot({
      returnTo: "/profile",
      user: { username: "Reader", email: original.email },
    })
  );
  vi.stubGlobal("fetch", request);
  const onProfileRead = vi.fn();
  const user = userEvent.setup();
  render(
    <ProfileSetupForm
      {...original}
      action="confirm-email"
      showEmail={false}
      emailDisclosure={{ initiallyOpen: true }}
      onProfileRead={onProfileRead}
    />
  );
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: "确认当前邮箱" }));
  expect(onProfileRead).toHaveBeenCalledWith({ ...original, profile: savedProfile });
  expect(screen.getByRole("status")).toHaveTextContent("博客联系邮箱已确认。");
  const summary = screen.getByText("重新确认联系邮箱");
  expect(summary.closest("details")).not.toHaveAttribute("open");
  expect(summary).toHaveFocus();
  expect(request).toHaveBeenCalledTimes(1);
});

it("keeps the nickname, retry and focus on a failed production reread and uses the verified new digest", async () => {
  const request = vi
    .fn()
    .mockResolvedValueOnce(failed(409, "PROFILE_CONFLICT"))
    .mockResolvedValueOnce(failed(503, "AUTH_UNAVAILABLE"))
    .mockResolvedValueOnce(snapshot({ ...updated, profile: null }))
    .mockResolvedValueOnce(failed(429, "RATE_LIMITED"));
  vi.stubGlobal("fetch", request);
  const user = userEvent.setup();
  render(
    <ProfileSetupForm {...original} accountBinding={accountBinding} returnTo="/blog/drafts" />
  );
  await fillAndSubmit(user);
  const reload = screen.getByRole("button", { name: "重新读取资料" });
  expect(reload).toHaveFocus();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  expect(screen.getByRole("alert")).toHaveTextContent("请重新读取后确认");

  await user.keyboard("{Enter}");
  expect(screen.getByRole("alert")).toHaveTextContent("暂时无法重新读取资料，请重试。");
  expect(reload).toHaveFocus();
  expect(screen.getByText(original.email)).toBeVisible();
  expect(screen.getByRole("textbox")).toHaveValue("Reader");

  await user.keyboard("{Enter}");
  const checkbox = screen.getByRole("checkbox");
  expect(checkbox).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("资料已重新读取。");
  expect(screen.getByText(updated.email)).toBeVisible();
  expect(checkbox).not.toBeChecked();
  expect(request).toHaveBeenNthCalledWith(
    3,
    "/api/account/setup?action=complete-profile",
    expect.objectContaining({
      cache: "no-store",
      signal: expect.any(AbortSignal),
      headers: { "X-Feline-Profile-Binding": accountBinding },
    })
  );
  await user.keyboard(" ");
  await user.tab();
  await user.keyboard("{Enter}");
  expect(request).toHaveBeenLastCalledWith(
    "/api/account/setup",
    expect.objectContaining({
      method: "POST",
      headers: { "X-Feline-Profile-Binding": accountBinding, "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete-profile",
        emailConfirmed: true,
        emailSnapshotDigest: updated.emailDigest,
        username: "Reader",
        returnTo: "/blog/drafts",
      }),
    })
  );
});

it.each([
  [401, "ANONYMOUS", "登录会话已失效", "重新登录", "/login?returnTo=%2Fblog%2Fdrafts"],
  [403, "PROFILE_REQUIRED", "请先完成博客资料", "前往资料确认页", "/auth/setup"],
  [
    409,
    "ACCOUNT_CHANGED",
    "当前登录账号与此页面不一致",
    "重新打开页面",
    "/auth/setup?returnTo=%2Fblog%2Fdrafts",
  ],
  [
    403,
    "ORIGIN_REJECTED",
    "请求未通过验证",
    "重新打开页面",
    "/auth/setup?returnTo=%2Fblog%2Fdrafts",
  ],
  [400, "INVALID_RETURN_TO", "资料确认返回地址无效", "重新打开资料确认页", "/auth/setup"],
] as const)(
  "recovers from %s %s using a validated destination",
  async (status, code, copy, label, href) => {
    const request = vi.fn().mockResolvedValue(failed(status, code));
    vi.stubGlobal("fetch", request);
    const user = userEvent.setup();
    render(<ProfileSetupForm {...original} returnTo="/blog/drafts" />);
    await fillAndSubmit(user);
    expect(screen.getByRole("alert")).toHaveTextContent(copy);
    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href);
    expect(screen.getByRole("link", { name: label })).toHaveFocus();
    expect(screen.getByRole("textbox")).toHaveValue("Reader");
    expect(screen.getByRole("button", { name: "完成博客资料" })).toBeDisabled();
  }
);

it.each([
  [403, "INITIALIZATION_PENDING", "初始化尚未完成"],
  [400, "INVALID_PROFILE", "提交的资料格式无效"],
] as const)("keeps the read action available for %s %s", async (status, code, copy) => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(failed(status, code)));
  const user = userEvent.setup();
  render(<ProfileSetupForm {...original} />);
  await fillAndSubmit(user);
  expect(screen.getByRole("alert")).toHaveTextContent(copy);
  expect(screen.getByRole("button", { name: "重新读取资料" })).toHaveFocus();
  expect(screen.getByRole("textbox")).toHaveValue("Reader");
});

it("offers a fresh account page without applying a snapshot after the identity changes during recovery", async () => {
  const onProfileRead = vi.fn();
  const request = vi
    .fn()
    .mockResolvedValueOnce(failed(409, "PROFILE_CONFLICT"))
    .mockResolvedValueOnce(failed(409, "ACCOUNT_CHANGED"));
  vi.stubGlobal("fetch", request);
  const user = userEvent.setup();
  render(
    <ProfileSetupForm {...original} accountBinding={accountBinding} onProfileRead={onProfileRead} />
  );
  await fillAndSubmit(user);
  await user.keyboard("{Enter}");
  expect(screen.getByRole("alert")).toHaveTextContent("当前登录账号与此页面不一致");
  expect(screen.getByRole("link", { name: "重新打开页面" })).toHaveFocus();
  expect(screen.getByText(original.email)).toBeVisible();
  expect(screen.getByRole("textbox")).toHaveValue("Reader");
  expect(onProfileRead).not.toHaveBeenCalled();
});

it("does not report a new save when completion returned an existing different profile", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      snapshot({
        returnTo: "/blog/drafts",
        user: { username: "Existing", email: original.email },
      })
    )
  );
  const user = userEvent.setup();
  render(
    <ProfileSetupForm {...original} accountBinding={accountBinding} returnTo="/blog/drafts" />
  );
  await fillAndSubmit(user);
  expect(screen.getByRole("status")).toHaveTextContent("当前账号已有其他博客资料");
  expect(screen.getByRole("link", { name: "查看账号资料" })).toHaveAttribute("href", "/profile");
  expect(screen.getByRole("link", { name: "查看账号资料" })).toHaveFocus();
  expect(screen.getByRole("textbox")).toHaveValue("Reader");
  expect(screen.getByRole("button", { name: "完成博客资料" })).toBeDisabled();
});

it("prevents duplicate keyboard submission and preserves focus through the Retry-After cooldown", async () => {
  vi.useFakeTimers();
  const response = Promise.withResolvers<Response>();
  const request = vi.fn().mockReturnValueOnce(response.promise);
  vi.stubGlobal("fetch", request);
  render(<ProfileSetupForm {...original} />);
  const { save, form } = submitWithFakeTimers();
  expect(save).toHaveFocus();
  expect(save).toHaveAttribute("aria-busy", "true");
  fireEvent.submit(form);
  await act(async () => response.resolve(failed(429, "RATE_LIMITED", { "Retry-After": "60" })));
  expect(save).toHaveFocus();
  expect(screen.getByRole("alert")).toHaveTextContent("60 秒");
  expect(save).toHaveAttribute("aria-disabled", "true");
  fireEvent.submit(form);
  expect(request).toHaveBeenCalledTimes(1);
  await act(async () => vi.advanceTimersByTime(60_000));
  expect(save).toHaveFocus();
  expect(save).not.toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("status")).toHaveTextContent("可以重试提交");
});

it.each([true, false])(
  "verifies a timed-out submit before any retry, snapshot already matches: %s",
  async (matches) => {
    vi.useFakeTimers();
    const request = vi
      .fn()
      .mockImplementationOnce(() => new Promise<Response>(() => {}))
      .mockResolvedValueOnce(failed(503, "AUTH_UNAVAILABLE"))
      .mockResolvedValueOnce(snapshot({ ...original, profile: matches ? savedProfile : null }));
    vi.stubGlobal("fetch", request);
    render(<ProfileSetupForm {...original} />);
    await act(async () => submitWithFakeTimers());
    expect(request).toHaveBeenCalledTimes(1);
    await act(async () => vi.advanceTimersByTime(AUTH_REQUEST_TIMEOUT_MS));
    expect(request.mock.calls[0][1].signal.aborted).toBe(true);
    expect(screen.getByRole("alert")).toHaveTextContent("保存结果尚未确认");
    const reload = screen.getByRole("button", { name: "重新读取资料" });
    expect(reload).toHaveFocus();
    await act(async () => fireEvent.click(reload));
    expect(screen.getByRole("alert")).toHaveTextContent("保存结果仍未确认，暂时无法重新读取资料");
    expect(reload).toHaveFocus();
    await act(async () => fireEvent.click(reload));
    expect(request).toHaveBeenCalledTimes(3);
    if (matches) {
      expect(screen.getByRole("status")).toHaveTextContent("当前资料已与刚才提交的内容一致");
      expect(screen.getByRole("link", { name: "继续" })).toHaveFocus();
    } else {
      expect(screen.getByRole("alert")).toHaveTextContent("原提交结果仍未确认");
      expect(screen.getByRole("textbox")).toHaveValue("Reader");
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toHaveFocus();
      expect(checkbox).not.toBeChecked();
      expect(screen.getByRole("button", { name: "完成博客资料" })).toBeDisabled();
    }
  }
);
